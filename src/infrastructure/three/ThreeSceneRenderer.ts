import * as THREE from "three";
import type { MoveVector } from "../input/InputAdapter";

const OUTLINE_COLOR = 0x262936;
const PLAYER_MOVE_SPEED = 4.2;
const WORLD_BOUND = 10;

function createToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    150, 150, 150, 255,
    210, 210, 210, 255,
    255, 255, 255, 255
  ]);
  const texture = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function createCrateTexture(baseColor: string, ribColor: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);

    // 外枠のリブ
    ctx.strokeStyle = ribColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);

    // 格子模様
    ctx.lineWidth = 4;
    for (let i = 28; i < 110; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 10);
      ctx.lineTo(i, 118);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(10, i);
      ctx.lineTo(118, i);
      ctx.stroke();
    }

    // 取っ手穴
    ctx.fillStyle = "#2b303a";
    ctx.fillRect(42, 18, 44, 14);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createOutlineMesh(
  geometry: THREE.BufferGeometry,
  scale = 1.09
): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide
  });
  const outline = new THREE.Mesh(geometry, material);
  outline.scale.setScalar(scale);
  return outline;
}

export class ThreeSceneRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;
  private playerGroup: THREE.Group;
  private gradientMap: THREE.DataTexture;
  private cameraOffset = new THREE.Vector3(0, 9.5, 10.5);
  private cameraTarget = new THREE.Vector3(0, 0.7, 0);
  private walkPhase = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbfe4f7);
    this.scene.fog = new THREE.Fog(0xd8eef9, 24, 56);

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

    this.gradientMap = createToonGradient();

    this.setupLights();
    this.setupPlaceholderWorld();
    this.playerGroup = this.createPlaceholderPlayer();
    this.scene.add(this.playerGroup);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xf6fbff, 0xa8be9b, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5dc, 1.35);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    this.scene.add(sun);
  }

  private setupPlaceholderWorld(): void {
    // 地面（明るい昼の草地）
    const groundGeo = new THREE.PlaneGeometry(36, 36);
    const groundMat = new THREE.MeshToonMaterial({
      color: 0xaed28f,
      gradientMap: this.gradientMap
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 仮の通り
    const roadMat = new THREE.MeshToonMaterial({
      color: 0xd8d3c8,
      gradientMap: this.gradientMap
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 26), roadMat);
    road.position.set(0, 0.03, 0);
    road.rotation.y = 0.08;
    road.receiveShadow = true;
    this.scene.add(road);

    // 遠景の湾（海）
    const seaGeo = new THREE.PlaneGeometry(90, 40);
    const seaMat = new THREE.MeshToonMaterial({
      color: 0x62b4d8,
      gradientMap: this.gradientMap
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -0.35, -34);
    this.scene.add(sea);

    // 仮の畑エリア（土色のパッチ）
    const soilMat = new THREE.MeshToonMaterial({
      color: 0x9d7a5a,
      gradientMap: this.gradientMap
    });
    const plotPositions = [
      [-4.2, -1.6],
      [-6.4, -1.4],
      [-4.1, 0.8],
      [-6.3, 1.0]
    ];
    plotPositions.forEach(([x, z]) => {
      const plot = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.8), soilMat);
      plot.position.set(x, 0.04, z);
      plot.receiveShadow = true;
      this.scene.add(plot);
    });

    // 仮の樹脂製コンテナ（木箱は使わない）
    const crateConfigs = [
      { x: 3.4, y: 0.35, z: -1.6, base: "#e07b39", rib: "#b45a21", rot: 0.14 },
      { x: 4.3, y: 0.35, z: -1.2, base: "#4c8cb8", rib: "#316388", rot: -0.2 },
      { x: 3.8, y: 1.05, z: -1.4, base: "#7c9885", rib: "#57705f", rot: 0.08 }
    ];
    const crateGeo = new THREE.BoxGeometry(0.9, 0.7, 0.65);
    crateConfigs.forEach(({ x, y, z, base, rib, rot }) => {
      const mat = new THREE.MeshToonMaterial({
        map: createCrateTexture(base, rib),
        gradientMap: this.gradientMap
      });
      const crate = new THREE.Mesh(crateGeo, mat);
      crate.position.set(x, y, z);
      crate.rotation.y = rot;
      crate.castShadow = true;
      crate.receiveShadow = true;
      crate.add(createOutlineMesh(crateGeo, 1.05));
      this.scene.add(crate);
    });

    // 落ち着いた彩度の仮住宅シルエット（不規則な高さ・向き）
    const houses = [
      { x: 5.5, z: -6.5, w: 3.6, h: 3.4, d: 3.2, wall: 0xebe6dc, roof: 0x5c6068, rot: -0.08 },
      { x: -5.8, z: -6.8, w: 3.2, h: 3.0, d: 3.0, wall: 0xd5d1c8, roof: 0x625852, rot: 0.11 }
    ];
    houses.forEach((h) => {
      const group = new THREE.Group();
      group.position.set(h.x, 0, h.z);
      group.rotation.y = h.rot;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(h.w, h.h, h.d),
        new THREE.MeshToonMaterial({ color: h.wall, gradientMap: this.gradientMap })
      );
      body.position.y = h.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(h.w, h.d) * 0.78, 1.6, 4),
        new THREE.MeshToonMaterial({ color: h.roof, gradientMap: this.gradientMap })
      );
      roof.position.y = h.h + 0.75;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      group.add(roof);

      this.scene.add(group);
    });
  }

  private createPlaceholderPlayer(): THREE.Group {
    const group = new THREE.Group();

    // 藍のオーバーオール
    const bodyGeo = new THREE.CapsuleGeometry(0.32, 0.42, 6, 12);
    const bodyMat = new THREE.MeshToonMaterial({
      color: 0x2e4a7d,
      gradientMap: this.gradientMap
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.56;
    body.castShadow = true;
    body.add(createOutlineMesh(bodyGeo, 1.1));
    group.add(body);

    // マスタードのシャツ（肩・腕まわり）
    const shirtGeo = new THREE.CylinderGeometry(0.34, 0.3, 0.24, 12);
    const shirtMat = new THREE.MeshToonMaterial({
      color: 0xd9a13b,
      gradientMap: this.gradientMap
    });
    const shirt = new THREE.Mesh(shirtGeo, shirtMat);
    shirt.position.y = 0.84;
    shirt.add(createOutlineMesh(shirtGeo, 1.09));
    group.add(shirt);

    // 頭
    const headGeo = new THREE.SphereGeometry(0.34, 16, 14);
    const headMat = new THREE.MeshToonMaterial({
      color: 0xf4d5b6,
      gradientMap: this.gradientMap
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.24;
    head.castShadow = true;
    head.add(createOutlineMesh(headGeo, 1.08));
    group.add(head);

    // 濃いティールの髪（後ろ側）
    const hairGeo = new THREE.SphereGeometry(0.35, 14, 10);
    const hairMat = new THREE.MeshToonMaterial({
      color: 0x1e4d54,
      gradientMap: this.gradientMap
    });
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(0, 1.3, -0.05);
    hair.scale.set(1, 0.86, 0.96);
    group.add(hair);

    // ほつれのない麦わら帽子（少し傾けてかぶる）
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 1.48, 0);
    hatGroup.rotation.z = -0.14;

    const brimGeo = new THREE.CylinderGeometry(0.58, 0.62, 0.06, 18);
    const hatMat = new THREE.MeshToonMaterial({
      color: 0xe6c87a,
      gradientMap: this.gradientMap
    });
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.castShadow = true;
    brim.add(createOutlineMesh(brimGeo, 1.06));
    hatGroup.add(brim);

    const crownGeo = new THREE.CylinderGeometry(0.3, 0.36, 0.28, 16);
    const crown = new THREE.Mesh(crownGeo, hatMat);
    crown.position.y = 0.14;
    crown.add(createOutlineMesh(crownGeo, 1.07));
    hatGroup.add(crown);

    group.add(hatGroup);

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
    this.gradientMap.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        materials.forEach((m) => {
          if (m instanceof THREE.MeshToonMaterial && m.map) {
            m.map.dispose();
          }
          m.dispose();
        });
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
