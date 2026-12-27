import * as THREE from "three";
import type { MoveVector } from "../input/InputAdapter";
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
const PLAYER_MOVE_SPEED = 4.2;
const WORLD_BOUND = 10;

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
    const plotPositions = [
      [-4.1, -1.7, 0.04],
      [-6.35, -1.45, -0.03],
      [-4.0, 0.65, -0.02],
      [-6.25, 0.9, 0.05]
    ];
    plotPositions.forEach(([x, z, rot]) => {
      const plot = new THREE.Mesh(plotGeo, plotMaterials);
      plot.position.set(x, 0.07, z);
      plot.rotation.y = rot;
      plot.castShadow = true;
      plot.receiveShadow = true;
      plot.add(createOutlineMesh(plotGeo, 1.035));
      this.scene.add(plot);
    });

    // 樹脂製コンテナ3個（木箱は使わない・天面と側面を描き分け）
    const crateConfigs = [
      {
        x: 3.4,
        y: 0.35,
        z: -1.6,
        base: "#e07b39",
        rib: "#b0561d",
        hi: "#ed975e",
        rot: 0.16
      },
      {
        x: 4.35,
        y: 0.35,
        z: -1.15,
        base: "#4c8cb8",
        rib: "#2e5e80",
        hi: "#6ea8d0",
        rot: -0.22
      },
      {
        x: 3.82,
        y: 1.05,
        z: -1.38,
        base: "#7c9885",
        rib: "#536b5b",
        hi: "#98b1a0",
        rot: 0.09
      }
    ];
    const crateGeo = new THREE.BoxGeometry(0.92, 0.7, 0.66);
    crateConfigs.forEach(({ x, y, z, base, rib, hi, rot }) => {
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
      crate.rotation.y = rot;
      crate.castShadow = true;
      crate.receiveShadow = true;
      crate.add(createOutlineMesh(crateGeo, 1.05));
      this.scene.add(crate);
    });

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
    hatGroup.position.set(0, 1.5, -0.01);
    hatGroup.rotation.z = -0.15;
    hatGroup.rotation.x = -0.06;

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

  public update(deltaSeconds: number, move: MoveVector, isPaused: boolean): void {
    if (this.disposed) return;

    if (!isPaused) {
      const mag = Math.hypot(move.x, move.y);
      if (mag > 0.05) {
        this.playerGroup.position.x = THREE.MathUtils.clamp(
          this.playerGroup.position.x + move.x * PLAYER_MOVE_SPEED * deltaSeconds,
          -WORLD_BOUND,
          WORLD_BOUND
        );
        this.playerGroup.position.z = THREE.MathUtils.clamp(
          this.playerGroup.position.z + move.y * PLAYER_MOVE_SPEED * deltaSeconds,
          -WORLD_BOUND,
          WORLD_BOUND
        );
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
