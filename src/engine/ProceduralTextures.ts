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
 * Generates a stylized anime/IMVU-inspired facial texture mapped onto the avatar head sphere.
 * UV center (u=0.5, v=0.5) faces +Z on Three.js SphereGeometry with rotation.y = -Math.PI/2.
 */
export function createAvatarFaceTexture(
  skinColor: string,
  eyeColor: string,
  gender: 'cewek' | 'cowok',
  hairColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);

  // Base skin
  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle warm shading under chin & forehead
  const chinGrad = ctx.createLinearGradient(0, 180, 0, 256);
  chinGrad.addColorStop(0, 'rgba(0,0,0,0)');
  chinGrad.addColorStop(1, 'rgba(90,40,20,0.12)');
  ctx.fillStyle = chinGrad;
  ctx.fillRect(0, 180, 512, 76);

  // Face center at x = 256, y = 128
  const cx = 256;
  const eyeOffsetX = 27;
  const eyeY = 128;

  // Soft cheek blush
  const drawBlush = (x: number) => {
    const blush = ctx.createRadialGradient(x, eyeY + 20, 2, x, eyeY + 20, 18);
    blush.addColorStop(0, gender === 'cewek' ? 'rgba(244, 114, 152, 0.34)' : 'rgba(220, 120, 110, 0.16)');
    blush.addColorStop(1, 'rgba(244, 114, 152, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(x, eyeY + 20, 18, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(cx - 38);
  drawBlush(cx + 38);

  // Stylized Eyes
  const eyeW = gender === 'cewek' ? 14 : 13;
  const eyeH = gender === 'cewek' ? 14.5 : 11;

  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffsetX;

    // Sclera (white of eye)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, eyeW, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 1, eyeW * 0.62, eyeH * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 1.5, eyeW * 0.32, 0, Math.PI * 2);
    ctx.fill();

    // Dual specular highlights (gives IMVU/anime sparkle!)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3.5, eyeY - 3.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 3.5, eyeY + 3.5, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = gender === 'cewek' ? 4.2 : 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 2, eyeW + 1, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Subtle wing lash for cewek
    if (gender === 'cewek') {
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex + dir * (eyeW - 1), eyeY - 4);
      ctx.lineTo(ex + dir * (eyeW + 5), eyeY - 8);
      ctx.stroke();
    }

    // Eyebrows
    ctx.strokeStyle = hairColor;
    ctx.lineWidth = gender === 'cewek' ? 3 : 4.2;
    ctx.beginPath();
    ctx.moveTo(ex - 12, eyeY - 21);
    ctx.quadraticCurveTo(ex, eyeY - 25, ex + 12, eyeY - 20);
    ctx.stroke();
  }

  // Delicate nose shadow
  ctx.strokeStyle = 'rgba(110, 65, 45, 0.35)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 2, eyeY + 17);
  ctx.quadraticCurveTo(cx, eyeY + 20, cx + 2, eyeY + 17);
  ctx.stroke();

  // Friendly smile / lips
  if (gender === 'cewek') {
    ctx.fillStyle = '#e07a8a';
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 34, 9.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9f3d52';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, eyeY + 31, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#8b5545';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, eyeY + 30, 10, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
