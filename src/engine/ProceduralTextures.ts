import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createPlazaTileTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#ddd6cc';
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 4;
  const size = 256 / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const shade = ((x + y) % 2 === 0 ? 228 : 216) + Math.floor(Math.random() * 8 - 4);
      ctx.fillStyle = `rgb(${shade}, ${shade - 5}, ${shade - 12})`;
      ctx.fillRect(x * size + 2, y * size + 2, size - 4, size - 4);

      // Subtle stone grain speckles
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(
          x * size + 4 + Math.random() * (size - 8),
          y * size + 4 + Math.random() * (size - 8),
          2,
          2
        );
      }
    }
  }

  // Soft grout lines
  ctx.strokeStyle = 'rgba(130, 120, 110, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * size, 0);
    ctx.lineTo(i * size, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * size);
    ctx.lineTo(256, i * size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#5a9b54');
  grad.addColorStop(0.5, '#4f8e4a');
  grad.addColorStop(1, '#589652');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(134, 200, 108, 0.28)' : 'rgba(54, 104, 52, 0.25)';
    ctx.fillRect(x, y, 2, 5 + Math.random() * 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodDeckTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#9c6b43';
  ctx.fillRect(0, 0, 256, 256);

  const planks = 8;
  const h = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const tone = 148 + (i % 3) * 10;
    ctx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.68)}, ${Math.floor(tone * 0.43)})`;
    ctx.fillRect(0, i * h + 1, 256, h - 2);

    ctx.strokeStyle = 'rgba(72, 42, 20, 0.22)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      const gy = i * h + 4 + Math.random() * (h - 8);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(256, gy + (Math.random() - 0.5) * 3);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAwningStripeTexture(
  colorA = '#f8fafc',
  colorB = '#38bdf8'
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * w, 0, w, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMarbleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#f4f2ef';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(180, 175, 170, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * 128, 0);
    ctx.bezierCurveTo(
      Math.random() * 128,
      42,
      Math.random() * 128,
      86,
      Math.random() * 128,
      128
    );
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCitySignTexture(
  cityName: string,
  subtitle: string,
  accentColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 320);

  // Dark sleek board with gradient border
  const bg = ctx.createLinearGradient(0, 0, 1024, 320);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.5, '#1e293b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 320);

  // Subtle glowing accent bar
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 988, 284);

  // Top label
  ctx.fillStyle = accentColor;
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦  AURA WORLD • ALUN-ALUN KOTA  ✦', 512, 82);

  // Main city title
  ctx.fillStyle = '#ffffff';
  const fontSize = cityName.length > 14 ? 72 : 92;
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 22;
  ctx.fillText(cityName.toUpperCase(), 512, 190);
  ctx.shadowBlur = 0;

  // Subtitle
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, 512, 255);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCafeSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = '#fde68a';
  ctx.font = '800 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 16;
  ctx.fillText('☕ KAFE AURA', 256, 86);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#e7e5e4';
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KOPI • SANTAI • TEMAN BARU', 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Soft 4-step Anime Toon ramp texture (bright skin, crisp cel-shadow, smooth midtone).
 */
let cachedToonGradient: THREE.DataTexture | null = null;
export function getAnimeToonGradient(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  // 4 soft anime cel-shading bands (bright highlight, lit base, soft mid-shadow, cool shadow)
  const data = new Uint8Array([
    168, 168, 178, 255,
    210, 210, 218, 255,
    240, 240, 244, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

function adjustHexBrightness(hex: string, factor: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

/**
 * Generates a high-resolution (1024x512) luminous Anime / IMVU-inspired face texture.
 * Note: On an equirectangular 2:1 sphere UV, 1px horizontally spans half the world width
 * of 1px vertically at the equator, so eye widths are aspect-compensated (~1.65x wider in px).
 */
export function createAvatarFaceTexture(
  skinColor: string,
  eyeColor: string,
  gender: 'cewek' | 'cowok',
  hairColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 512);
  const isFemale = gender === 'cewek';

  // Base luminous skin
  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft anime chin & under-forehead blush gradient
  const topShade = ctx.createLinearGradient(0, 110, 0, 225);
  topShade.addColorStop(0, 'rgba(120, 70, 55, 0.14)');
  topShade.addColorStop(1, 'rgba(120, 70, 55, 0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 110, 1024, 115);

  const cx = 512;
  const eyeY = 264;
  const eyeSpacing = isFemale ? 64 : 62;

  // Soft rosy anime cheeks + tiny specular highlight dots
  for (const dir of [-1, 1]) {
    const bx = cx + dir * (eyeSpacing + 22);
    const by = eyeY + 42;
    const blush = ctx.createRadialGradient(bx, by, 4, bx, by, 44);
    blush.addColorStop(
      0,
      isFemale ? 'rgba(255, 118, 152, 0.42)' : 'rgba(235, 128, 120, 0.20)'
    );
    blush.addColorStop(0.6, isFemale ? 'rgba(255, 130, 165, 0.16)' : 'rgba(235, 128, 120, 0.06)');
    blush.addColorStop(1, 'rgba(255, 130, 165, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(bx, by, 44, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isFemale) {
      // Subtle anime cheek highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(bx + dir * 8, by - 4, 7, 3.2, -dir * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rich Multi-Layered Anime Eyes
  const eyeRx = isFemale ? 38 : 34;
  const eyeRy = isFemale ? 34 : 23;
  const irisDark = adjustHexBrightness(eyeColor, 0.45);
  const irisBright = adjustHexBrightness(eyeColor, 1.55);

  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeSpacing;

    ctx.save();

    // Eye clipping path (almond / large anime eye shape)
    ctx.beginPath();
    ctx.moveTo(ex - dir * eyeRx, eyeY + 4);
    ctx.bezierCurveTo(
      ex - dir * eyeRx * 0.65,
      eyeY - eyeRy * 1.15,
      ex + dir * eyeRx * 0.55,
      eyeY - eyeRy * 1.15,
      ex + dir * eyeRx,
      eyeY - 1
    );
    ctx.bezierCurveTo(
      ex + dir * eyeRx * 0.65,
      eyeY + eyeRy * 0.92,
      ex - dir * eyeRx * 0.65,
      eyeY + eyeRy * 0.92,
      ex - dir * eyeRx,
      eyeY + 4
    );
    ctx.closePath();

    // Sclera with soft top shadow
    const scleraGrad = ctx.createLinearGradient(ex, eyeY - eyeRy, ex, eyeY + eyeRy);
    scleraGrad.addColorStop(0, '#dbe4f0');
    scleraGrad.addColorStop(0.28, '#ffffff');
    scleraGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = scleraGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Jewel-like Anime Iris
    const irisRx = eyeRx * 0.68;
    const irisRy = eyeRy * 0.9;
    const irisCx = ex - dir * 2;
    const irisCy = eyeY + 2;

    const irisGrad = ctx.createLinearGradient(irisCx, irisCy - irisRy, irisCx, irisCy + irisRy);
    irisGrad.addColorStop(0, '#111827');
    irisGrad.addColorStop(0.26, irisDark);
    irisGrad.addColorStop(0.62, eyeColor);
    irisGrad.addColorStop(0.92, irisBright);
    irisGrad.addColorStop(1, '#ffffff');

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy, irisRx, irisRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark iris outer ring
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Soft glowing lower crescent inside iris
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy + irisRy * 0.45, irisRx * 0.62, irisRy * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep glossy pupil
    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    ctx.ellipse(irisCx, irisCy - 1, irisRx * 0.42, irisRy * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dual Anime Sparkle Catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(irisCx - 10, irisCy - 11, 8.5, 6.8, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(irisCx + 10, irisCy + 10, 4.2, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore(); // end clip

    // Thick Sculpted Upper Eyelash Line (signature anime look)
    ctx.strokeStyle = '#18131a';
    ctx.lineWidth = isFemale ? 9.5 : 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * (eyeRx - 2), eyeY + 2);
    ctx.bezierCurveTo(
      ex - dir * eyeRx * 0.62,
      eyeY - eyeRy * 1.15,
      ex + dir * eyeRx * 0.52,
      eyeY - eyeRy * 1.15,
      ex + dir * (eyeRx + (isFemale ? 7 : 2)),
      eyeY - (isFemale ? 6 : 2)
    );
    ctx.stroke();

    // Delicate wing eyelashes for cewek
    if (isFemale) {
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(ex + dir * (eyeRx + 1), eyeY - 4);
      ctx.lineTo(ex + dir * (eyeRx + 13), eyeY - 13);
      ctx.stroke();

      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex + dir * (eyeRx - 2), eyeY + 3);
      ctx.lineTo(ex + dir * (eyeRx + 9), eyeY - 1);
      ctx.stroke();
    }

    // Subtle lower lash line
    ctx.strokeStyle = 'rgba(40, 28, 36, 0.45)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - dir * eyeRx * 0.55, eyeY + eyeRy * 0.78);
    ctx.quadraticCurveTo(ex, eyeY + eyeRy * 0.96, ex + dir * eyeRx * 0.62, eyeY + eyeRy * 0.68);
    ctx.stroke();

    // Double eyelid crease above eye
    ctx.strokeStyle = 'rgba(110, 62, 48, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ex - dir * eyeRx * 0.7, eyeY - eyeRy * 0.95);
    ctx.quadraticCurveTo(ex, eyeY - eyeRy * 1.48, ex + dir * eyeRx * 0.75, eyeY - eyeRy * 0.92);
    ctx.stroke();

    // Expressive Eyebrows
    ctx.strokeStyle = hairColor === '#1a1b26' ? '#27232c' : adjustHexBrightness(hairColor, 0.8);
    ctx.lineWidth = isFemale ? 4.8 : 7.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * (eyeRx * 0.85), eyeY - eyeRy - 15);
    ctx.quadraticCurveTo(
      ex + dir * 4,
      eyeY - eyeRy - (isFemale ? 25 : 21),
      ex + dir * (eyeRx * 0.92),
      eyeY - eyeRy - (isFemale ? 13 : 16)
    );
    ctx.stroke();

    ctx.restore();
  }

  // Delicate Anime Nose (subtle shadow + tiny highlight)
  ctx.fillStyle = 'rgba(128, 72, 54, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx + 3, eyeY + 42, 4.5, 2.6, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Cute Anime Mouth / Soft Glossy Lips
  const mouthY = eyeY + 72;
  if (isFemale) {
    // Soft rosy lip tint
    const lipGrad = ctx.createRadialGradient(cx, mouthY + 2, 2, cx, mouthY + 2, 26);
    lipGrad.addColorStop(0, 'rgba(244, 114, 146, 0.78)');
    lipGrad.addColorStop(0.65, 'rgba(232, 108, 138, 0.35)');
    lipGrad.addColorStop(1, 'rgba(232, 108, 138, 0)');
    ctx.fillStyle = lipGrad;
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + 3, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anime smile line
    ctx.strokeStyle = '#9d4358';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 20, mouthY - 2);
    ctx.quadraticCurveTo(cx, mouthY + 10, cx + 20, mouthY - 2);
    ctx.stroke();

    // Glossy lower lip highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, mouthY + 7, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Confident gentle anime smile
    ctx.strokeStyle = '#8a5244';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 22, mouthY);
    ctx.quadraticCurveTo(cx, mouthY + 9, cx + 22, mouthY - 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
