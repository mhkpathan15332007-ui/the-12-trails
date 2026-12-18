import * as THREE from 'three';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface CityTexturePack {
  roadTex: THREE.CanvasTexture;
  grassTex: THREE.CanvasTexture;
  sidewalkTex: THREE.CanvasTexture;
  skyscraperTex: THREE.CanvasTexture;
  skyscraperEmissiveTex: THREE.CanvasTexture;
  residentialTex: THREE.CanvasTexture;
  industrialTex: THREE.CanvasTexture;
  waterTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createCityTextures(maxAnisotropy: number): CityTexturePack {
  // 1. Photorealistic Urban Asphalt with Aggregate Grain & Tire Wear Lanes
  const [rc, rctx] = makeCanvas(512, 512);
  rctx.fillStyle = '#262b33';
  rctx.fillRect(0, 0, 512, 512);
  // Subtle wheel track darkening along two lanes
  const laneGradL = rctx.createLinearGradient(80, 0, 210, 0);
  laneGradL.addColorStop(0, 'rgba(18,22,28,0)');
  laneGradL.addColorStop(0.5, 'rgba(14,18,23,0.34)');
  laneGradL.addColorStop(1, 'rgba(18,22,28,0)');
  rctx.fillStyle = laneGradL;
  rctx.fillRect(80, 0, 130, 512);
  rctx.fillRect(300, 0, 130, 512);
  // Asphalt aggregate speckle
  for (let i = 0; i < 9500; i++) {
    const x = (i * 197 + (i % 13) * 29) % 512;
    const y = (i * 313 + (i % 19) * 17) % 512;
    const shade = 30 + ((i * 7) % 28);
    rctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    rctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }
  const roadTex = new THREE.CanvasTexture(rc);
  roadTex.colorSpace = THREE.SRGBColorSpace;
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.repeat.set(2, 16);
  roadTex.anisotropy = maxAnisotropy;

  // 2. Realistic Multi-Tone Park Grass Turf
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#335c3b';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const x = (i * 79) % 256;
    const y = (i * 139) % 256;
    const mod = i % 4;
    gctx.fillStyle =
      mod === 0 ? '#3e6e46' : mod === 1 ? '#294d30' : mod === 2 ? '#4b7d52' : '#35603e';
    gctx.fillRect(x, y, 2, 3);
  }
  const grassTex = new THREE.CanvasTexture(gc);
  grassTex.colorSpace = THREE.SRGBColorSpace;
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(40, 40);
  grassTex.anisotropy = maxAnisotropy;

  // 3. Interlocking Architectural Paver Sidewalk Texture
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#9aa1aa';
  sctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const shade = 148 + ((row * 17 + col * 31) % 16) - 8;
      sctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      sctx.fillRect(col * 32 + 1, row * 32 + 1, 30, 30);
    }
  }
  sctx.strokeStyle = 'rgba(55,65,81,0.45)';
  sctx.lineWidth = 1.5;
  for (let p = 0; p <= 256; p += 32) {
    sctx.beginPath();
    sctx.moveTo(p, 0);
    sctx.lineTo(p, 256);
    sctx.stroke();
    sctx.beginPath();
    sctx.moveTo(0, p);
    sctx.lineTo(256, p);
    sctx.stroke();
  }
  const sidewalkTex = new THREE.CanvasTexture(sc);
  sidewalkTex.colorSpace = THREE.SRGBColorSpace;
  sidewalkTex.wrapS = sidewalkTex.wrapT = THREE.RepeatWrapping;
  sidewalkTex.anisotropy = maxAnisotropy;

  // 4. Modern Glass Curtain-Wall Skyscraper Texture (Albedo + Night Window Emissive Map)
  const [kc, kctx] = makeCanvas(512, 512);
  const [ke, ketx] = makeCanvas(512, 512);
  kctx.fillStyle = '#1f2937'; // aluminum mullions
  kctx.fillRect(0, 0, 512, 512);
  ketx.fillStyle = '#000000';
  ketx.fillRect(0, 0, 512, 512);

  for (let floor = 0; floor < 8; floor++) {
    // Structural spandrel concrete/metal floor slab band
    kctx.fillStyle = '#334155';
    kctx.fillRect(0, floor * 64, 512, 12);
    kctx.fillStyle = '#475569';
    kctx.fillRect(0, floor * 64 + 10, 512, 2);

    for (let bay = 0; bay < 8; bay++) {
      const wx = bay * 64 + 5;
      const wy = floor * 64 + 14;
      const ww = 54;
      const wh = 46;

      // Subtle sky/horizon reflection gradient inside glass pane
      const glassGrad = kctx.createLinearGradient(wx, wy, wx, wy + wh);
      const isLit = (floor * 11 + bay * 7) % 5 !== 0;
      if (isLit) {
        glassGrad.addColorStop(0, '#5a8ab0');
        glassGrad.addColorStop(0.55, '#3b6486');
        glassGrad.addColorStop(1, '#263f57');
      } else {
        glassGrad.addColorStop(0, '#2a3d52');
        glassGrad.addColorStop(1, '#162230');
      }
      kctx.fillStyle = glassGrad;
      kctx.fillRect(wx, wy, ww, wh);

      // Subtle interior blinds / depth shadow near top of glass
      kctx.fillStyle = 'rgba(15,23,42,0.28)';
      kctx.fillRect(wx, wy, ww, 9);
      // Specular sky highlight streak
      kctx.fillStyle = 'rgba(224,242,254,0.18)';
      kctx.fillRect(wx + 3, wy + 12, 10, wh - 15);

      // Emissive window map (warm amber & cool office whites)
      if (isLit) {
        ketx.fillStyle = (floor + bay) % 3 === 0 ? '#ffd89b' : '#dbeafe';
        ketx.fillRect(wx + 2, wy + 8, ww - 4, wh - 10);
      }
    }
  }
  const skyscraperTex = new THREE.CanvasTexture(kc);
  skyscraperTex.colorSpace = THREE.SRGBColorSpace;
  skyscraperTex.wrapS = skyscraperTex.wrapT = THREE.RepeatWrapping;
  skyscraperTex.anisotropy = maxAnisotropy;

  const skyscraperEmissiveTex = new THREE.CanvasTexture(ke);
  skyscraperEmissiveTex.colorSpace = THREE.SRGBColorSpace;
  skyscraperEmissiveTex.wrapS = skyscraperEmissiveTex.wrapT = THREE.RepeatWrapping;
  skyscraperEmissiveTex.anisotropy = maxAnisotropy;

  // 5. Realistic Modern Apartment & Limestone Facade Texture
  const [hc, hctx] = makeCanvas(512, 512);
  hctx.fillStyle = '#ddd4c3';
  hctx.fillRect(0, 0, 512, 512);
  // Subtle stucco/masonry horizontal courses & speckle
  for (let y = 0; y < 512; y += 24) {
    hctx.fillStyle = 'rgba(130,115,96,0.22)';
    hctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 3500; i++) {
    const x = (i * 113) % 512;
    const y = (i * 179) % 512;
    hctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(60,50,38,0.07)';
    hctx.fillRect(x, y, 2, 2);
  }
  // 2 stories x 3 detailed recessed windows with mullions & sills
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const wx = 34 + c * 162;
      const wy = 46 + r * 238;
      // Outer window frame shadow
      hctx.fillStyle = '#334155';
      hctx.fillRect(wx, wy, 118, 152);
      // Reflective glass
      const wg = hctx.createLinearGradient(wx, wy, wx, wy + 152);
      wg.addColorStop(0, '#628cb0');
      wg.addColorStop(1, '#263a4f');
      hctx.fillStyle = wg;
      hctx.fillRect(wx + 8, wy + 8, 102, 136);
      // Center vertical & horizontal mullion bars
      hctx.fillStyle = '#475569';
      hctx.fillRect(wx + 57, wy + 8, 4, 136);
      hctx.fillRect(wx + 8, wy + 72, 102, 4);
      // Stone window sill
      hctx.fillStyle = '#e7e0d2';
      hctx.fillRect(wx - 8, wy + 152, 134, 10);
    }
  }
  const residentialTex = new THREE.CanvasTexture(hc);
  residentialTex.colorSpace = THREE.SRGBColorSpace;
  residentialTex.wrapS = residentialTex.wrapT = THREE.RepeatWrapping;
  residentialTex.anisotropy = maxAnisotropy;

  // 6. Industrial Corrugated Cladding Texture
  const [ic, ictx] = makeCanvas(256, 256);
  ictx.fillStyle = '#475569';
  ictx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    ictx.fillStyle = x % 16 === 0 ? '#3b4859' : '#56667b';
    ictx.fillRect(x, 0, 4, 256);
  }
  ictx.fillStyle = '#d97706';
  ictx.fillRect(0, 232, 256, 24);
  ictx.fillStyle = '#1e293b';
  for (let x = 0; x < 256; x += 32) {
    ictx.beginPath();
    ictx.moveTo(x, 232);
    ictx.lineTo(x + 14, 232);
    ictx.lineTo(x + 6, 256);
    ictx.lineTo(x - 8, 256);
    ictx.closePath();
    ictx.fill();
  }
  const industrialTex = new THREE.CanvasTexture(ic);
  industrialTex.colorSpace = THREE.SRGBColorSpace;
  industrialTex.wrapS = industrialTex.wrapT = THREE.RepeatWrapping;
  industrialTex.anisotropy = maxAnisotropy;

  // 7. Realistic Harbor Water Ripples Texture
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#0c5573';
  wctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = (i * 61) % 256;
    const y = (i * 89) % 256;
    wctx.fillStyle = i % 2 === 0 ? 'rgba(186,230,253,0.22)' : 'rgba(7,40,58,0.26)';
    wctx.fillRect(x, y, 22, 2);
  }
  const waterTex = new THREE.CanvasTexture(wc);
  waterTex.colorSpace = THREE.SRGBColorSpace;
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.repeat.set(18, 18);

  return {
    roadTex,
    grassTex,
    sidewalkTex,
    skyscraperTex,
    skyscraperEmissiveTex,
    residentialTex,
    industrialTex,
    waterTex,
    dispose: () => {
      roadTex.dispose();
      grassTex.dispose();
      sidewalkTex.dispose();
      skyscraperTex.dispose();
      skyscraperEmissiveTex.dispose();
      residentialTex.dispose();
      industrialTex.dispose();
      waterTex.dispose();
    },
  };
}
