import * as THREE from "three";

export function createToonGradient(): THREE.DataTexture {
  // 2〜3段階のフラットな明るさ遷移（ギフトピア寄りの柔らかなパステル陰影）
  const data = new Uint8Array([
    168, 168, 168, 255,
    222, 222, 222, 255,
    255, 255, 255, 255
  ]);
  const texture = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function createSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#7ec3e8");
    grad.addColorStop(0.45, "#b3dff5");
    grad.addColorStop(0.75, "#dff1fa");
    grad.addColorStop(1.0, "#f2f6ee");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#a9ce8b";
    ctx.fillRect(0, 0, 256, 256);

    // 淡いパッチで単調さだけ消す（フラット調は維持）
    const patches = [
      { x: 40, y: 50, r: 46, c: "#9fc581" },
      { x: 180, y: 40, r: 52, c: "#b3d696" },
      { x: 120, y: 140, r: 60, c: "#a1c783" },
      { x: 220, y: 210, r: 48, c: "#b5d798" },
      { x: 55, y: 215, r: 42, c: "#b2d494" }
    ];
    patches.forEach((p) => {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // ごく控えめな草の点
    ctx.fillStyle = "#8ab46d";
    const tufts = [
      [24, 34], [88, 22], [148, 66], [212, 92], [38, 128],
      [96, 178], [164, 152], [228, 168], [72, 236], [190, 228]
    ];
    tufts.forEach(([x, y]) => {
      ctx.fillRect(x, y, 4, 8);
      ctx.fillRect(x + 6, y + 2, 3, 6);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}

export function createRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#cdc8bc";
    ctx.fillRect(0, 0, 256, 256);

    // 淡い路面ムラ
    ctx.fillStyle = "#c3bdb1";
    ctx.fillRect(0, 0, 28, 256);
    ctx.fillRect(228, 0, 28, 256);

    // 縁石の境目
    ctx.fillStyle = "#9c988d";
    ctx.fillRect(26, 0, 3, 256);
    ctx.fillRect(227, 0, 3, 256);

    // うっすらとしたタイヤ跡
    ctx.fillStyle = "#c4bfb3";
    ctx.fillRect(72, 0, 26, 256);
    ctx.fillRect(158, 0, 26, 256);

    // 控えめなアスファルト目地
    ctx.fillStyle = "#bcb6a9";
    for (let y = 32; y < 256; y += 64) {
      ctx.fillRect(29, y, 198, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 5);
  return texture;
}

export function createSeaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#5fb0d6";
    ctx.fillRect(0, 0, 256, 256);

    // やさしい帯状のさざ波（パステル調）
    ctx.fillStyle = "#77c2e2";
    for (let y = 16; y < 256; y += 36) {
      const offset = (y * 3) % 70;
      ctx.beginPath();
      ctx.roundRect(offset, y, 92, 6, 3);
      ctx.roundRect((offset + 140) % 210, y + 14, 68, 5, 2.5);
      ctx.fill();
    }

    ctx.fillStyle = "#9ad5ec";
    for (let y = 26; y < 256; y += 72) {
      ctx.beginPath();
      ctx.roundRect((y * 2) % 160, y, 42, 4, 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 2);
  return texture;
}

export function createSoilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#977151";
    ctx.fillRect(0, 0, 128, 128);

    // うね（畝）のストライプ
    for (let x = 10; x < 120; x += 28) {
      ctx.fillStyle = "#a9815f";
      ctx.beginPath();
      ctx.roundRect(x, 8, 18, 112, 8);
      ctx.fill();

      ctx.fillStyle = "#7d5b3e";
      ctx.beginPath();
      ctx.roundRect(x + 20, 12, 6, 104, 3);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCrateSideTexture(
  baseColor: string,
  ribColor: string,
  highlightColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);

    // 上部の縁のリム
    ctx.fillStyle = highlightColor;
    ctx.fillRect(0, 0, 128, 16);

    // 格子模様
    ctx.fillStyle = ribColor;
    for (let x = 14; x < 118; x += 22) {
      ctx.fillRect(x, 18, 6, 98);
    }
    for (let y = 38; y < 118; y += 26) {
      ctx.fillRect(8, y, 112, 6);
    }

    // 外枠
    ctx.strokeStyle = ribColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);

    // 取っ手穴（樹脂コンテナの特徴）
    ctx.fillStyle = "#262936";
    ctx.beginPath();
    ctx.roundRect(40, 20, 48, 15, 6);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createCrateTopTexture(
  baseColor: string,
  ribColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = ribColor;
    ctx.fillRect(0, 0, 128, 128);

    // 内側が少しくぼんだ印象
    ctx.fillStyle = "#3c414d";
    ctx.fillRect(14, 14, 100, 100);

    // 樹脂の厚い縁
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 110, 110);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createHouseWallTexture(
  wallColor: string,
  trimColor: string,
  windowColor: string,
  hasDoor: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = wallColor;
    ctx.fillRect(0, 0, 256, 256);

    // 基礎（腰壁・コンクリート）
    ctx.fillStyle = "#9d9a92";
    ctx.fillRect(0, 224, 256, 32);

    // 軒下の淡い影
    ctx.fillStyle = "rgba(38, 41, 54, 0.12)";
    ctx.fillRect(0, 0, 256, 26);

    // 窓（シンプルな引き違い）
    const drawWindow = (x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = trimColor;
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      ctx.fillStyle = windowColor;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      ctx.fillRect(x + 4, y + 4, w * 0.25, h - 8);
      ctx.fillStyle = trimColor;
      ctx.fillRect(x + w / 2 - 2, y, 4, h);
    };

    drawWindow(36, 54, 62, 48);
    drawWindow(156, 54, 62, 48);

    if (hasDoor) {
      // 引き戸の玄関
      ctx.fillStyle = trimColor;
      ctx.fillRect(42, 146, 72, 78);
      ctx.fillStyle = "#8f7a62";
      ctx.fillRect(48, 152, 60, 72);
      ctx.fillStyle = "#b8cad2";
      ctx.fillRect(54, 160, 20, 34);
      ctx.fillRect(82, 160, 20, 34);
      drawWindow(148, 150, 70, 44);
    } else {
      drawWindow(44, 150, 66, 44);
      drawWindow(148, 150, 66, 44);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createRoofTileTexture(
  baseColor: string,
  lineColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 3;
    for (let x = 0; x < 128; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    for (let y = 0; y < 128; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.45, 0.45);
  return texture;
}

export function createProtagonistFaceTexture(): THREE.CanvasTexture {
  // visual-direction.md 準拠:
  // 半目、丸い鼻、小さい口、太い輪郭、平たい色、シワなし
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // 平たい肌色
    ctx.fillStyle = "#f2cfb0";
    ctx.fillRect(0, 0, 256, 256);

    // SphereGeometry の正面（+Z）は UV の u=0.25 付近にくるので、
    // 顔パーツはその周辺に描画し、メッシュ側で向きを合わせる
    const cx = 128;
    const cy = 136;

    // ほんのり頬（ごく薄く平たい丸）
    ctx.fillStyle = "#eab99b";
    ctx.beginPath();
    ctx.ellipse(cx - 46, cy + 16, 12, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 46, cy + 16, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 半目（上のまぶたの太い線＋黒い瞳）
    const drawHalfEye = (ex: number, ey: number) => {
      ctx.fillStyle = "#262936";
      ctx.beginPath();
      ctx.ellipse(ex, ey + 5, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#262936";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - 15, ey - 1);
      ctx.lineTo(ex + 15, ey - 1);
      ctx.stroke();
    };
    drawHalfEye(cx - 32, cy - 8);
    drawHalfEye(cx + 32, cy - 8);

    // 丸い鼻（平たい色＋輪郭）
    ctx.fillStyle = "#e7b995";
    ctx.strokeStyle = "#262936";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy + 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 小さい口
    ctx.strokeStyle = "#262936";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 38);
    ctx.lineTo(cx + 10, cy + 36);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
