import * as THREE from "three";
import type { MoveVector } from "../input/InputAdapter";
import type { PlayerPosition } from "../../domain/entities/Player";
import { CropGrowthStage } from "../../domain/entities/Crop";
import {
  PEST_COUNT,
  PEST_DEFENSE_CENTER,
  PEST_DEFENSE_RADIUS,
  type PestSnapshot
} from "../../domain/entities/PestRaid";
import {
  BROKEN_BRIDGE_BOX,
  DEFENSE_FACILITY_BOX,
  FARM_PLOT_BOXES,
  RIVER_CENTER,
  SHIPPING_CRATE_BOXES,
  TAX_BOX,
  VILLAGER_NPC_BOX,
  type CollisionBox
} from "../../domain/WorldCollision";
import {
  createCrateSideTexture,
  createCrateTopTexture,
  createGrassTexture,
  createHouseWallTexture,
  createProtagonistFaceTexture,
  createRoadTexture,
  createRoofTileTexture,
  createSeaTexture,
  createSkyTexture,
  createSoilTexture,
  createToonGradient
} from "./textures";

const OUTLINE_COLOR = 0x262936;

interface CropPlotVisual {
  plotId: string;
  stage: CropGrowthStage | null;
}

function createOutlineMesh(
  geometry: THREE.BufferGeometry,
  scale = 1.07
): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide
  });
  const outline = new THREE.Mesh(geometry, material);
  outline.scale.setScalar(scale);
  return outline;
}

function buildCurvedRoadGeometry(): THREE.BufferGeometry {
  const curvePoints = [
    new THREE.Vector3(-0.8, 0, 14),
    new THREE.Vector3(-0.3, 0, 6),
    new THREE.Vector3(0.4, 0, -1),
    new THREE.Vector3(-0.2, 0, -8),
    new THREE.Vector3(-1.4, 0, -15)
  ];
  const curve = new THREE.CatmullRomCurve3(curvePoints);
  const segments = 32;
  const halfWidth = 1.85;
  const y = 0.04;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const leftP = p.clone().addScaledVector(right, -halfWidth);
    const rightP = p.clone().addScaledVector(right, halfWidth);

    positions.push(leftP.x, y, leftP.z, rightP.x, y, rightP.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t, 1, t);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export class ThreeSceneRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;
  private playerGroup: THREE.Group;
  private defenseKeyGroup: THREE.Group | null = null;
  private defenseRingMaterial: THREE.MeshBasicMaterial | null = null;
  private pestGroups: Map<string, THREE.Group> = new Map();
  private cropStageGroups = new Map<
    string,
    Partial<Record<CropGrowthStage, THREE.Group>>
  >();
  private activeCropStages = new Map<string, CropGrowthStage | null>();
  private harvestBobPhases = new Map<string, number>();
  private bridgeRepairGroup: THREE.Group | null = null;
  private bridgeOpened = false;
  private ownedTextures: THREE.Texture[] = [];
  private cameraOffset = new THREE.Vector3(0, 14.5, 18.0);
  private cameraTarget = new THREE.Vector3(0, 0.7, 0);
  private walkPhase = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    const skyTex = this.trackTexture(createSkyTexture());
    this.scene = new THREE.Scene();
    this.scene.background = skyTex;
    this.scene.fog = new THREE.Fog(0xd8eef9, 34, 72);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    container.appendChild(this.renderer.domElement);

    const gradientMap = this.trackTexture(createToonGradient());

    this.setupLights();
    this.setupWorld(gradientMap);
    this.playerGroup = this.createProtagonist(gradientMap);
    this.scene.add(this.playerGroup);
    this.setupPests(gradientMap);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private trackTexture<T extends THREE.Texture>(tex: T): T {
    this.ownedTextures.push(tex);
    return tex;
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xf6fbff, 0xa8be9b, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4d6, 1.3);
    sun.position.set(14, 20, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0008;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 52;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;
    this.scene.add(sun);
  }

  private setupWorld(gradientMap: THREE.DataTexture): void {
    // 地面（淡い色ムラ付き草地）
    const grassTex = this.trackTexture(createGrassTexture());
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 36),
      new THREE.MeshToonMaterial({ map: grassTex, gradientMap })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 緩く曲がった通り
    const roadTex = this.trackTexture(createRoadTexture());
    const road = new THREE.Mesh(
      buildCurvedRoadGeometry(),
      new THREE.MeshToonMaterial({ map: roadTex, gradientMap })
    );
    road.receiveShadow = true;
    this.scene.add(road);

    // 遠景の湾（さざ波模様のパステル海）
    const seaTex = this.trackTexture(createSeaTexture());
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 44),
      new THREE.MeshToonMaterial({ map: seaTex, gradientMap })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -0.32, -34);
    this.scene.add(sea);

    this.setupRiverAndBridge(gradientMap);
    this.setupVillager(gradientMap);

    // 畑4区画（うねの入った土盛り）
    const soilTex = this.trackTexture(createSoilTexture());
    const soilSideMat = new THREE.MeshToonMaterial({
      color: 0x7d5b3e,
      gradientMap
    });
    const soilTopMat = new THREE.MeshToonMaterial({
      map: soilTex,
      gradientMap
    });
    const plotMaterials = [
      soilSideMat,
      soilSideMat,
      soilTopMat,
      soilSideMat,
      soilSideMat,
      soilSideMat
    ];
    const plotGeo = new THREE.BoxGeometry(1.9, 0.14, 1.9);
    FARM_PLOT_BOXES.forEach(({ id, x, z, rotation }) => {
      const plot = new THREE.Mesh(plotGeo, plotMaterials);
      plot.position.set(x, 0.07, z);
      plot.rotation.y = rotation;
      plot.castShadow = true;
      plot.receiveShadow = true;
      plot.add(createOutlineMesh(plotGeo, 1.035));
      this.scene.add(plot);

      this.setupPlotCrops(id, x, z, rotation, gradientMap);
    });

    // 樹脂製コンテナ3個（木箱は使わない・天面と側面を描き分け）
    const crateStyles = [
      { y: 0.35, base: "#e07b39", rib: "#b0561d", hi: "#ed975e" },
      { y: 0.35, base: "#4c8cb8", rib: "#2e5e80", hi: "#6ea8d0" },
      { y: 1.05, base: "#7c9885", rib: "#536b5b", hi: "#98b1a0" }
    ];
    const crateGeo = new THREE.BoxGeometry(0.92, 0.7, 0.66);
    SHIPPING_CRATE_BOXES.forEach(({ x, z, rotation }, index) => {
      const { y, base, rib, hi } = crateStyles[index];
      const sideMat = new THREE.MeshToonMaterial({
        map: this.trackTexture(createCrateSideTexture(base, rib, hi)),
        gradientMap
      });
      const topMat = new THREE.MeshToonMaterial({
        map: this.trackTexture(createCrateTopTexture(base, rib)),
        gradientMap
      });
      const crate = new THREE.Mesh(crateGeo, [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat
      ]);
      crate.position.set(x, y, z);
      crate.rotation.y = rotation;
      crate.castShadow = true;
      crate.receiveShadow = true;
      crate.add(createOutlineMesh(crateGeo, 1.05));
      this.scene.add(crate);
    });

    this.setupTaxBox(TAX_BOX, gradientMap);

    // 防衛設備（シンプルなぜんまい塔・落ち着いた配色）
    this.setupDefenseFacility(DEFENSE_FACILITY_BOX, gradientMap);
    // 畑の防衛範囲リング（最小限の地面表示）
    this.setupDefenseRing();

    // 住宅2軒（切り妻屋根＋軒の出＋窓・玄関＋落ち着いた彩度）
    this.addHouse({
      x: 5.7,
      z: -6.5,
      w: 3.8,
      h: 3.3,
      d: 3.2,
      wallColor: "#eae5db",
      trimColor: "#78736b",
      roofColor: "#585c66",
      roofLine: "#43464f",
      rot: -0.1,
      hasDoor: true,
      gradientMap
    });
    this.addHouse({
      x: -5.9,
      z: -6.8,
      w: 3.3,
      h: 2.95,
      d: 3.0,
      wallColor: "#d6d1c6",
      trimColor: "#6d645c",
      roofColor: "#615650",
      roofLine: "#49403b",
      rot: 0.13,
      hasDoor: false,
      gradientMap
    });
  }

  private addHouse(cfg: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    wallColor: string;
    trimColor: string;
    roofColor: string;
    roofLine: string;
    rot: number;
    hasDoor: boolean;
    gradientMap: THREE.DataTexture;
  }): void {
    const group = new THREE.Group();
    group.position.set(cfg.x, 0, cfg.z);
    group.rotation.y = cfg.rot;

    const frontWallMat = new THREE.MeshToonMaterial({
      map: this.trackTexture(
        createHouseWallTexture(cfg.wallColor, cfg.trimColor, "#7ea2b8", cfg.hasDoor)
      ),
      gradientMap: cfg.gradientMap
    });
    const sideWallMat = new THREE.MeshToonMaterial({
      map: this.trackTexture(
        createHouseWallTexture(cfg.wallColor, cfg.trimColor, "#7ea2b8", false)
      ),
      gradientMap: cfg.gradientMap
    });
    const bodyGeo = new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d);
    const body = new THREE.Mesh(bodyGeo, [
      sideWallMat,
      sideWallMat,
      sideWallMat,
      sideWallMat,
      frontWallMat,
      sideWallMat
    ]);
    body.position.y = cfg.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    body.add(createOutlineMesh(bodyGeo, 1.028));
    group.add(body);

    // 軒の出のある切り妻屋根（三角柱を押し出し）
    const overhangX = 0.34;
    const overhangZ = 0.32;
    const roofHeight = 1.35;
    const halfD = cfg.d / 2 + overhangZ;

    const shape = new THREE.Shape();
    shape.moveTo(-halfD, 0);
    shape.lineTo(0, roofHeight);
    shape.lineTo(halfD, 0);
    shape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(shape, {
      depth: cfg.w + overhangX * 2,
      bevelEnabled: false
    });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-(cfg.w + overhangX * 2) / 2, cfg.h - 0.08, 0);

    const roofMat = new THREE.MeshToonMaterial({
      map: this.trackTexture(createRoofTileTexture(cfg.roofColor, cfg.roofLine)),
      gradientMap: cfg.gradientMap
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    // 棟（屋根の一番上のライン）
    const ridgeGeo = new THREE.BoxGeometry(cfg.w + overhangX * 2 + 0.06, 0.14, 0.18);
    const ridgeMat = new THREE.MeshToonMaterial({
      color: cfg.roofLine,
      gradientMap: cfg.gradientMap
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.y = cfg.h + roofHeight - 0.06;
    group.add(ridge);

    this.scene.add(group);
  }

  private createProtagonist(gradientMap: THREE.DataTexture): THREE.Group {
    // visual-direction.md 準拠:
    // ほつれのない麦わら帽子を少し傾けてかぶり、濃いティールの髪、
    // マスタードのシャツ、藍のオーバーオール、半目・丸い鼻・小さい口、
    // 太い輪郭、平たい色、シワ・関節・スカーフなし。
    const group = new THREE.Group();

    // 靴（シンプルな丸塊）
    const shoeGeo = new THREE.BoxGeometry(0.18, 0.12, 0.28);
    const shoeMat = new THREE.MeshToonMaterial({
      color: 0x5c4636,
      gradientMap
    });
    [-0.14, 0.14].forEach((x) => {
      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(x, 0.06, 0.04);
      shoe.castShadow = true;
      shoe.add(createOutlineMesh(shoeGeo, 1.14));
      group.add(shoe);
    });

    // 藍のオーバーオール（胴体）
    const bodyGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.62, 16);
    const overallMat = new THREE.MeshToonMaterial({
      color: 0x2c4b7c,
      gradientMap
    });
    const body = new THREE.Mesh(bodyGeo, overallMat);
    body.position.y = 0.42;
    body.castShadow = true;
    body.add(createOutlineMesh(bodyGeo, 1.1));
    group.add(body);

    // マスタードのシャツ（肩・腕）
    const shirtMat = new THREE.MeshToonMaterial({
      color: 0xdfa237,
      gradientMap
    });
    const shirtGeo = new THREE.CylinderGeometry(0.27, 0.29, 0.28, 16);
    const shirt = new THREE.Mesh(shirtGeo, shirtMat);
    shirt.position.y = 0.8;
    shirt.castShadow = true;
    shirt.add(createOutlineMesh(shirtGeo, 1.1));
    group.add(shirt);

    const armGeo = new THREE.CapsuleGeometry(0.085, 0.22, 4, 8);
    [-0.33, 0.33].forEach((x, idx) => {
      const arm = new THREE.Mesh(armGeo, shirtMat);
      arm.position.set(x, 0.68, 0);
      arm.rotation.z = idx === 0 ? 0.24 : -0.24;
      arm.castShadow = true;
      arm.add(createOutlineMesh(armGeo, 1.15));
      group.add(arm);
    });

    // オーバーオールの胸当て（前側に平たく配置）
    const bibGeo = new THREE.BoxGeometry(0.32, 0.26, 0.08);
    const bib = new THREE.Mesh(bibGeo, overallMat);
    bib.position.set(0, 0.72, 0.24);
    group.add(bib);

    // 肩紐2本
    const strapGeo = new THREE.BoxGeometry(0.07, 0.28, 0.06);
    [-0.12, 0.12].forEach((x) => {
      const strap = new THREE.Mesh(strapGeo, overallMat);
      strap.position.set(x, 0.85, 0.22);
      group.add(strap);
    });

    // 頭（顔テクスチャ付き）
    const headGeo = new THREE.SphereGeometry(0.35, 20, 16);
    const faceTex = this.trackTexture(createProtagonistFaceTexture());
    const headMat = new THREE.MeshToonMaterial({
      map: faceTex,
      gradientMap
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.24;
    // SphereGeometry の中央(u=0.5)を +Z 正面へ向ける
    head.rotation.y = -Math.PI / 2;
    head.castShadow = true;
    head.add(createOutlineMesh(headGeo, 1.09));
    group.add(head);

    // 濃いティールの髪（後ろ側とシンプルな前髪塊）
    const hairMat = new THREE.MeshToonMaterial({
      color: 0x1d4d55,
      gradientMap
    });
    const backHairGeo = new THREE.SphereGeometry(0.36, 16, 12);
    const backHair = new THREE.Mesh(backHairGeo, hairMat);
    backHair.position.set(0, 1.29, -0.08);
    backHair.scale.set(1.02, 0.9, 0.95);
    backHair.add(createOutlineMesh(backHairGeo, 1.06));
    group.add(backHair);

    const bangsGeo = new THREE.SphereGeometry(0.3, 14, 10);
    const bangs = new THREE.Mesh(bangsGeo, hairMat);
    bangs.position.set(0, 1.44, 0.1);
    bangs.scale.set(1.12, 0.42, 0.85);
    group.add(bangs);

    // ほつれのない麦わら帽子（少し傾けてかぶる）
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 1.58, -0.09);
    hatGroup.rotation.z = -0.15;
    hatGroup.rotation.x = -0.38;

    const hatMat = new THREE.MeshToonMaterial({
      color: 0xe9cb78,
      gradientMap
    });
    const brimGeo = new THREE.CylinderGeometry(0.6, 0.64, 0.055, 22);
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.castShadow = true;
    brim.add(createOutlineMesh(brimGeo, 1.07));
    hatGroup.add(brim);

    const crownGeo = new THREE.CylinderGeometry(0.3, 0.36, 0.28, 18);
    const crown = new THREE.Mesh(crownGeo, hatMat);
    crown.position.y = 0.14;
    crown.castShadow = true;
    crown.add(createOutlineMesh(crownGeo, 1.08));
    hatGroup.add(crown);

    const ribbonGeo = new THREE.CylinderGeometry(0.355, 0.365, 0.06, 18);
    const ribbonMat = new THREE.MeshToonMaterial({
      color: 0x3b6380,
      gradientMap
    });
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.position.y = 0.06;
    hatGroup.add(ribbon);

    group.add(hatGroup);

    // 家の高さ約1/3（約1.85m 対 家屋根込み約4.6m）になるよう少しスケール調整
    group.scale.setScalar(0.96);
    group.position.set(0, 0, 2.2);
    return group;
  }

  private setupPlotCrops(
    plotId: string,
    plotX: number,
    plotZ: number,
    plotRotation: number,
    gradientMap: THREE.DataTexture
  ): void {
    const cropStageGroups: Partial<Record<CropGrowthStage, THREE.Group>> = {};
    const plotRoot = new THREE.Group();
    plotRoot.position.set(plotX, 0.14, plotZ);
    plotRoot.rotation.y = plotRotation;
    this.scene.add(plotRoot);

    const spots: Array<{ x: number; z: number; rot: number; scale: number }> = [
      { x: -0.44, z: -0.38, rot: 0.35, scale: 1.0 },
      { x: 0.4, z: -0.42, rot: -0.6, scale: 0.94 },
      { x: -0.36, z: 0.42, rot: 1.15, scale: 0.97 },
      { x: 0.44, z: 0.36, rot: -1.45, scale: 1.04 }
    ];

    const moundMat = new THREE.MeshToonMaterial({ color: 0x5c3f29, gradientMap });
    const seedMat = new THREE.MeshToonMaterial({ color: 0xead8a4, gradientMap });
    const sproutLeafMat = new THREE.MeshToonMaterial({ color: 0x7ac45b, gradientMap });
    const growingLeafMat = new THREE.MeshToonMaterial({ color: 0x5ba84b, gradientMap });
    const matureLeafMat = new THREE.MeshToonMaterial({ color: 0x4f9f44, gradientMap });
    const turnipBulbMat = new THREE.MeshToonMaterial({ color: 0xf4f0e5, gradientMap });
    const turnipCrownMat = new THREE.MeshToonMaterial({ color: 0xc996be, gradientMap });

    // SEED: まいた直後の種と小さな土盛り
    const seedGroup = new THREE.Group();
    const moundGeo = new THREE.SphereGeometry(0.18, 10, 8);
    const seedGeo = new THREE.SphereGeometry(0.055, 8, 6);
    spots.forEach(({ x, z, rot }) => {
      const mound = new THREE.Mesh(moundGeo, moundMat);
      mound.position.set(x, 0.015, z);
      mound.scale.set(1.1, 0.35, 1.05);
      mound.receiveShadow = true;
      seedGroup.add(mound);

      [
        [-0.07, -0.04],
        [0.06, -0.02],
        [0.0, 0.07]
      ].forEach(([sx, sz]) => {
        const seed = new THREE.Mesh(seedGeo, seedMat);
        seed.position.set(
          x + sx * Math.cos(rot) - sz * Math.sin(rot),
          0.07,
          z + sx * Math.sin(rot) + sz * Math.cos(rot)
        );
        seed.scale.set(1.15, 0.7, 0.9);
        seed.castShadow = true;
        seed.add(createOutlineMesh(seedGeo, 1.18));
        seedGroup.add(seed);
      });
    });
    seedGroup.visible = false;
    plotRoot.add(seedGroup);
    cropStageGroups[CropGrowthStage.SEED] = seedGroup;

    // SPROUT: 明るい双葉の芽
    const sproutGroup = new THREE.Group();
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.032, 0.16, 6);
    const sproutLeafGeo = new THREE.SphereGeometry(0.095, 8, 6);
    spots.forEach(({ x, z, rot, scale }) => {
      const plant = new THREE.Group();
      plant.position.set(x, 0, z);
      plant.rotation.y = rot;
      plant.scale.setScalar(scale);

      const stem = new THREE.Mesh(stemGeo, sproutLeafMat);
      stem.position.y = 0.08;
      stem.castShadow = true;
      plant.add(stem);

      [-1, 1].forEach((dir) => {
        const leaf = new THREE.Mesh(sproutLeafGeo, sproutLeafMat);
        leaf.position.set(dir * 0.09, 0.18, 0);
        leaf.rotation.z = dir * 0.3;
        leaf.scale.set(1.3, 0.42, 0.78);
        leaf.castShadow = true;
        leaf.add(createOutlineMesh(sproutLeafGeo, 1.16));
        plant.add(leaf);
      });

      sproutGroup.add(plant);
    });
    sproutGroup.visible = false;
    plotRoot.add(sproutGroup);
    cropStageGroups[CropGrowthStage.SPROUT] = sproutGroup;

    // GROWING: 育ち途中の葉と少し覗くカブの頭
    const growingGroup = new THREE.Group();
    const midBulbGeo = new THREE.SphereGeometry(0.145, 12, 10);
    const midLeafGeo = new THREE.SphereGeometry(0.13, 8, 6);
    spots.forEach(({ x, z, rot, scale }) => {
      const plant = new THREE.Group();
      plant.position.set(x, 0, z);
      plant.rotation.y = rot;
      plant.scale.setScalar(scale);

      const bulb = new THREE.Mesh(midBulbGeo, turnipBulbMat);
      bulb.position.y = 0.04;
      bulb.scale.set(1.06, 0.82, 1.06);
      bulb.castShadow = true;
      bulb.add(createOutlineMesh(midBulbGeo, 1.12));
      plant.add(bulb);

      [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].forEach((angle) => {
        const leaf = new THREE.Mesh(midLeafGeo, growingLeafMat);
        leaf.position.set(Math.cos(angle) * 0.11, 0.22, Math.sin(angle) * 0.11);
        leaf.rotation.y = -angle;
        leaf.rotation.z = 0.62;
        leaf.scale.set(1.45, 0.36, 0.75);
        leaf.castShadow = true;
        leaf.add(createOutlineMesh(midLeafGeo, 1.14));
        plant.add(leaf);
      });

      growingGroup.add(plant);
    });
    growingGroup.visible = false;
    plotRoot.add(growingGroup);
    cropStageGroups[CropGrowthStage.GROWING] = growingGroup;

    // HARVESTABLE: ふっくら白いカブと元気な葉っぱ
    const harvestGroup = new THREE.Group();
    const matureBulbGeo = new THREE.SphereGeometry(0.22, 14, 12);
    const collarGeo = new THREE.CylinderGeometry(0.11, 0.18, 0.075, 12);
    const matureLeafGeo = new THREE.SphereGeometry(0.16, 9, 7);
    spots.forEach(({ x, z, rot, scale }) => {
      const plant = new THREE.Group();
      plant.position.set(x, 0, z);
      plant.rotation.y = rot;
      plant.scale.setScalar(scale);

      const bulb = new THREE.Mesh(matureBulbGeo, turnipBulbMat);
      bulb.position.y = 0.12;
      bulb.scale.set(1.1, 0.9, 1.1);
      bulb.castShadow = true;
      bulb.add(createOutlineMesh(matureBulbGeo, 1.1));
      plant.add(bulb);

      const collar = new THREE.Mesh(collarGeo, turnipCrownMat);
      collar.position.y = 0.265;
      collar.castShadow = true;
      plant.add(collar);

      [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].forEach((angle, idx) => {
        const leaf = new THREE.Mesh(matureLeafGeo, matureLeafMat);
        leaf.position.set(
          Math.cos(angle) * 0.11,
          0.37 + (idx % 2) * 0.025,
          Math.sin(angle) * 0.11
        );
        leaf.rotation.y = -angle;
        leaf.rotation.z = 0.78;
        leaf.scale.set(1.65, 0.36, 0.72);
        leaf.castShadow = true;
        leaf.add(createOutlineMesh(matureLeafGeo, 1.12));
        plant.add(leaf);
      });

      harvestGroup.add(plant);
    });
    harvestGroup.visible = false;
    plotRoot.add(harvestGroup);
    cropStageGroups[CropGrowthStage.HARVESTABLE] = harvestGroup;
    this.cropStageGroups.set(plotId, cropStageGroups);
    this.activeCropStages.set(plotId, null);
    this.harvestBobPhases.set(plotId, 0);
  }

  private setupTaxBox(box: CollisionBox, gradientMap: THREE.DataTexture): void {
    const group = new THREE.Group();
    group.position.set(box.x, 0, box.z);
    group.rotation.y = box.rotation;

    const woodMat = new THREE.MeshToonMaterial({
      color: 0x837867,
      gradientMap
    });
    const bodyGeo = new THREE.BoxGeometry(0.84, 0.68, 0.72);
    const body = new THREE.Mesh(bodyGeo, woodMat);
    body.position.y = 0.34;
    body.castShadow = true;
    body.receiveShadow = true;
    body.add(createOutlineMesh(bodyGeo, 1.05));
    group.add(body);

    const lidGeo = new THREE.BoxGeometry(0.9, 0.1, 0.78);
    const lid = new THREE.Mesh(lidGeo, woodMat);
    lid.position.y = 0.73;
    lid.castShadow = true;
    lid.add(createOutlineMesh(lidGeo, 1.04));
    group.add(lid);

    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.025),
      new THREE.MeshBasicMaterial({ color: 0x302e2a })
    );
    slot.position.set(0, 0.57, 0.37);
    group.add(slot);
    this.scene.add(group);
  }

  private setupRiverAndBridge(gradientMap: THREE.DataTexture): void {
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 2.2),
      new THREE.MeshToonMaterial({ color: 0x7eb4c3, gradientMap })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(RIVER_CENTER.x, 0.025, RIVER_CENTER.z);
    this.scene.add(water);

    const oppositeBank = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 4),
      new THREE.MeshToonMaterial({
        color: 0x9ab184,
        map: this.trackTexture(createGrassTexture()),
        gradientMap
      })
    );
    oppositeBank.rotation.x = -Math.PI / 2;
    oppositeBank.position.set(RIVER_CENTER.x, 0.015, -14);
    this.scene.add(oppositeBank);

    const bridge = new THREE.Group();
    bridge.position.set(BROKEN_BRIDGE_BOX.x, 0, BROKEN_BRIDGE_BOX.z);
    const supportGeo = new THREE.BoxGeometry(0.22, 0.38, 4.1);
    const woodMat = new THREE.MeshToonMaterial({
      color: 0x75624f,
      gradientMap
    });
    [-1.05, 1.05].forEach((x) => {
      const support = new THREE.Mesh(supportGeo, woodMat);
      support.position.set(x, 0.1, 0);
      support.castShadow = true;
      bridge.add(support);
    });

    const plankGeo = new THREE.BoxGeometry(2.45, 0.14, 0.48);
    const plankMat = new THREE.MeshToonMaterial({
      color: 0x9a8062,
      gradientMap
    });
    const plankOffsets = [-1.7, -1, -0.3, 0.4, 1.1, 1.8];
    const repairedPlanks = new THREE.Group();
    plankOffsets.forEach((z, index) => {
      const plank = new THREE.Mesh(plankGeo, plankMat);
      plank.position.set(0, 0.35, z);
      plank.castShadow = true;
      plank.receiveShadow = true;
      (index === 1 || index === 4 ? repairedPlanks : bridge).add(plank);
    });
    repairedPlanks.visible = false;
    bridge.add(repairedPlanks);
    this.bridgeRepairGroup = repairedPlanks;
    this.scene.add(bridge);
  }

  private setupVillager(gradientMap: THREE.DataTexture): void {
    const group = new THREE.Group();
    group.position.set(VILLAGER_NPC_BOX.x, 0, VILLAGER_NPC_BOX.z);

    const workwear = new THREE.MeshToonMaterial({ color: 0x777b68, gradientMap });
    const trousers = new THREE.MeshToonMaterial({ color: 0x5e625e, gradientMap });
    const skin = new THREE.MeshToonMaterial({ color: 0xe0b88f, gradientMap });
    const hair = new THREE.MeshToonMaterial({ color: 0xaaa99c, gradientMap });
    const glasses = new THREE.MeshToonMaterial({ color: 0x393a37, gradientMap });

    const torsoGeo = new THREE.BoxGeometry(0.42, 0.46, 0.27);
    const torso = new THREE.Mesh(torsoGeo, workwear);
    torso.position.y = 0.55;
    torso.castShadow = true;
    torso.add(createOutlineMesh(torsoGeo, 1.06));
    group.add(torso);

    const legGeo = new THREE.BoxGeometry(0.16, 0.34, 0.19);
    [-0.11, 0.11].forEach((x) => {
      const leg = new THREE.Mesh(legGeo, trousers);
      leg.position.set(x, 0.17, 0);
      leg.castShadow = true;
      leg.add(createOutlineMesh(legGeo, 1.05));
      group.add(leg);
    });

    const headGeo = new THREE.SphereGeometry(0.22, 12, 10);
    const head = new THREE.Mesh(headGeo, skin);
    head.position.set(0, 1.0, 0.015);
    head.scale.set(0.9, 1.0, 0.86);
    head.castShadow = true;
    head.add(createOutlineMesh(headGeo, 1.05));
    group.add(head);

    const hairGeo = new THREE.SphereGeometry(0.2, 12, 8);
    const hairCap = new THREE.Mesh(hairGeo, hair);
    hairCap.position.set(0, 1.14, -0.01);
    hairCap.scale.set(1.08, 0.62, 0.92);
    hairCap.castShadow = true;
    hairCap.add(createOutlineMesh(hairGeo, 1.05));
    group.add(hairCap);

    const lensGeo = new THREE.TorusGeometry(0.082, 0.014, 6, 12);
    [-0.09, 0.09].forEach((x) => {
      const lens = new THREE.Mesh(lensGeo, glasses);
      lens.position.set(x, 1.02, 0.19);
      group.add(lens);
    });
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.018, 0.018),
      glasses
    );
    bridge.position.set(0, 1.02, 0.19);
    group.add(bridge);

    this.scene.add(group);
  }

  private setupDefenseFacility(
    box: CollisionBox,
    gradientMap: THREE.DataTexture
  ): void {
    const group = new THREE.Group();
    group.position.set(box.x, 0, box.z);
    group.rotation.y = box.rotation;

    // 台座（コンクリート調）
    const baseHeight = 0.24;
    const baseGeo = new THREE.BoxGeometry(
      box.halfWidth * 2,
      baseHeight,
      box.halfDepth * 2
    );
    const baseMat = new THREE.MeshToonMaterial({
      color: 0xa39f95,
      gradientMap
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = baseHeight / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    base.add(createOutlineMesh(baseGeo, 1.05));
    group.add(base);

    // 塔本体（落ち着いた灰緑）
    const bodyHeight = 1.1;
    const bodyGeo = new THREE.CylinderGeometry(0.27, 0.34, bodyHeight, 8);
    const bodyMat = new THREE.MeshToonMaterial({
      color: 0x72827c,
      gradientMap
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = baseHeight + bodyHeight / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    body.add(createOutlineMesh(bodyGeo, 1.06));
    group.add(body);

    // 屋根キャップ（住宅と揃えた濃い瓦色）
    const roofHeight = 0.3;
    const roofGeo = new THREE.ConeGeometry(0.38, roofHeight, 8);
    const roofMat = new THREE.MeshToonMaterial({
      color: 0x585c66,
      gradientMap
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = baseHeight + bodyHeight + roofHeight / 2 - 0.04;
    roof.castShadow = true;
    roof.receiveShadow = true;
    roof.add(createOutlineMesh(roofGeo, 1.06));
    group.add(roof);

    // ぜんまいキー（落ち着いた真鍮色）
    const keyGroup = new THREE.Group();
    keyGroup.position.y = baseHeight + bodyHeight + roofHeight - 0.02;
    const keyMat = new THREE.MeshToonMaterial({
      color: 0xc29b57,
      gradientMap
    });

    const shaftGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8);
    const shaft = new THREE.Mesh(shaftGeo, keyMat);
    shaft.position.y = 0.14;
    shaft.castShadow = true;
    shaft.add(createOutlineMesh(shaftGeo, 1.14));
    keyGroup.add(shaft);

    const loopGeo = new THREE.TorusGeometry(0.14, 0.042, 8, 16);
    [-0.15, 0.15].forEach((offsetX) => {
      const loop = new THREE.Mesh(loopGeo, keyMat);
      loop.position.set(offsetX, 0.36, 0);
      loop.castShadow = true;
      loop.add(createOutlineMesh(loopGeo, 1.14));
      keyGroup.add(loop);
    });

    group.add(keyGroup);
    this.defenseKeyGroup = keyGroup;
    this.scene.add(group);
  }

  private setupDefenseRing(): void {
    const ringGeo = new THREE.RingGeometry(
      PEST_DEFENSE_RADIUS - 0.1,
      PEST_DEFENSE_RADIUS + 0.1,
      64
    );
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x6bbfa3,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(PEST_DEFENSE_CENTER.x, 0.05, PEST_DEFENSE_CENTER.z);
    this.defenseRingMaterial = ringMat;
    this.scene.add(ring);
  }

  private setupPests(gradientMap: THREE.DataTexture): void {
    const shellMat = new THREE.MeshToonMaterial({ color: 0x6f4e6b, gradientMap });
    const headMat = new THREE.MeshToonMaterial({ color: 0x463948, gradientMap });
    const spotMat = new THREE.MeshToonMaterial({ color: 0xc8a26d, gradientMap });
    const limbMat = new THREE.MeshToonMaterial({ color: 0x3b3240, gradientMap });
    const eyeMat = new THREE.MeshToonMaterial({ color: 0xf0ece1, gradientMap });

    const bodyGeo = new THREE.SphereGeometry(0.18, 12, 10);
    const headGeo = new THREE.SphereGeometry(0.105, 10, 8);
    const spotGeo = new THREE.SphereGeometry(0.042, 8, 6);
    const eyeGeo = new THREE.SphereGeometry(0.028, 8, 6);
    const antennaGeo = new THREE.CylinderGeometry(0.011, 0.017, 0.17, 6);
    const legGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.16, 6);

    for (let i = 0; i < PEST_COUNT; i++) {
      const pest = new THREE.Group();

      // 丸い体（落ち着いたプラム色・輪郭付き）
      const body = new THREE.Mesh(bodyGeo, shellMat);
      body.position.set(0, 0.14, -0.02);
      body.scale.set(1.06, 0.78, 1.32);
      body.castShadow = true;
      body.add(createOutlineMesh(bodyGeo, 1.12));
      pest.add(body);

      // 背中の小さな斑点（上から見ても視認しやすく）
      [-0.068, 0.068].forEach((offsetX) => {
        const spot = new THREE.Mesh(spotGeo, spotMat);
        spot.position.set(offsetX, 0.255, -0.05);
        spot.scale.set(1.1, 0.45, 1.25);
        pest.add(spot);
      });

      // 頭（+Z 正面）
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.set(0, 0.13, 0.2);
      head.scale.set(1.0, 0.88, 0.95);
      head.castShadow = true;
      head.add(createOutlineMesh(headGeo, 1.14));
      pest.add(head);

      // 小さな目
      [-0.048, 0.048].forEach((offsetX) => {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(offsetX, 0.165, 0.275);
        pest.add(eye);
      });

      // 触角2本
      [-0.042, 0.042].forEach((offsetX, idx) => {
        const antenna = new THREE.Mesh(antennaGeo, limbMat);
        antenna.position.set(offsetX, 0.245, 0.285);
        antenna.rotation.x = 0.72;
        antenna.rotation.z = idx === 0 ? 0.34 : -0.34;
        antenna.castShadow = true;
        pest.add(antenna);
      });

      // 脚6本（左右3本ずつ）
      [-0.12, -0.01, 0.1].forEach((offsetZ) => {
        [-1, 1].forEach((side) => {
          const leg = new THREE.Mesh(legGeo, limbMat);
          leg.position.set(side * 0.17, 0.08, offsetZ);
          leg.rotation.z = side * 0.95;
          leg.castShadow = true;
          pest.add(leg);
        });
      });

      pest.visible = false;
      this.scene.add(pest);
      this.pestGroups.set(`pest-${i + 1}`, pest);
    }
  }

  public update(
    deltaSeconds: number,
    move: MoveVector,
    isPaused: boolean,
    playerPosition: PlayerPosition,
    cropPlots: readonly CropPlotVisual[] = [],
    isTimerExpired = false,
    pests: readonly PestSnapshot[] = [],
    isBridgeOpened = false
  ): void {
    if (this.disposed) return;

    if (this.defenseKeyGroup && !isPaused && !isTimerExpired) {
      this.defenseKeyGroup.rotation.y += deltaSeconds * 0.9;
    }

    if (this.defenseRingMaterial) {
      this.defenseRingMaterial.color.setHex(isTimerExpired ? 0xc97b63 : 0x6bbfa3);
      this.defenseRingMaterial.opacity = isTimerExpired ? 0.22 : 0.36;
    }

    if (this.bridgeOpened !== isBridgeOpened) {
      this.bridgeOpened = isBridgeOpened;
      if (this.bridgeRepairGroup) {
        this.bridgeRepairGroup.visible = isBridgeOpened;
      }
    }

    const cropStages = new Map(cropPlots.map(({ plotId, stage }) => [plotId, stage]));
    for (const [plotId, groups] of this.cropStageGroups) {
      const cropStage = cropStages.get(plotId) ?? null;
      if (this.activeCropStages.get(plotId) !== cropStage) {
        this.activeCropStages.set(plotId, cropStage);
        const stages: CropGrowthStage[] = [
          CropGrowthStage.SEED,
          CropGrowthStage.SPROUT,
          CropGrowthStage.GROWING,
          CropGrowthStage.HARVESTABLE
        ];
        stages.forEach((stage) => {
          const group = groups[stage];
          if (group) {
            group.visible = stage === cropStage;
          }
        });
      }

      const harvestGroup = groups[CropGrowthStage.HARVESTABLE];
      if (harvestGroup && harvestGroup.visible && !isPaused) {
        const phase = (this.harvestBobPhases.get(plotId) ?? 0) + deltaSeconds * 4;
        this.harvestBobPhases.set(plotId, phase);
        harvestGroup.position.y = Math.max(0, Math.sin(phase)) * 0.035;
      } else if (harvestGroup) {
        harvestGroup.position.y = 0;
      }
    }

    this.playerGroup.position.x = playerPosition.x;
    this.playerGroup.position.z = playerPosition.z;

    const visiblePestIds = new Set<string>();
    for (const pest of pests) {
      const group = this.pestGroups.get(pest.id);
      if (!group) continue;

      visiblePestIds.add(pest.id);
      group.visible = true;
      group.position.x = pest.x;
      group.position.z = pest.z;
      group.rotation.y = pest.facing;

      if (pest.isEating) {
        group.position.y = 0.14 + Math.abs(Math.sin(pest.eatPhase * 9)) * 0.045;
        group.rotation.x = Math.sin(pest.eatPhase * 14) * 0.18;
        group.rotation.z = 0;
      } else if (pest.isRetreating) {
        group.position.y = 0.03 + Math.abs(Math.sin(pest.eatPhase * 15)) * 0.06;
        group.rotation.x = -0.08;
        group.rotation.z = Math.sin(pest.eatPhase * 16) * 0.12;
      } else {
        group.position.y = 0.02 + Math.abs(Math.sin(pest.eatPhase * 11)) * 0.045;
        group.rotation.x = 0;
        group.rotation.z = Math.sin(pest.eatPhase * 11) * 0.06;
      }
    }

    for (const [id, group] of this.pestGroups) {
      if (!visiblePestIds.has(id)) {
        group.visible = false;
      }
    }

    if (!isPaused) {
      const mag = Math.hypot(move.x, move.y);
      if (mag > 0.05) {
        this.playerGroup.rotation.y = Math.atan2(move.x, move.y);

        this.walkPhase += deltaSeconds * 11 * mag;
        this.playerGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.08;
      } else {
        this.walkPhase = 0;
        this.playerGroup.position.y = THREE.MathUtils.lerp(
          this.playerGroup.position.y,
          0,
          Math.min(deltaSeconds * 12, 1)
        );
      }
    }

    // 斜め見下ろし追従カメラ
    const desiredTarget = new THREE.Vector3(
      this.playerGroup.position.x,
      0.7,
      this.playerGroup.position.z
    );
    const desiredPos = desiredTarget.clone().add(this.cameraOffset);
    const damp = Math.min(deltaSeconds * 6, 1);

    this.cameraTarget.lerp(desiredTarget, damp);
    this.camera.position.lerp(desiredPos, damp);
    this.camera.lookAt(this.cameraTarget);

    this.renderer.render(this.scene, this.camera);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.ownedTextures.forEach((tex) => tex.dispose());
    this.ownedTextures = [];
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        materials.forEach((m) => m.dispose());
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
