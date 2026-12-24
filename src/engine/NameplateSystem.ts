import * as THREE from 'three';

export class PlayerOverheadUI {
  public readonly group = new THREE.Group();
  private nameSprite: THREE.Sprite;
  private bubbleSprite: THREE.Sprite;
  private bubbleExpireAt = 0;

  constructor(name: string, isLocal = false) {
    this.group.position.y = 1.98;

    this.nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.renderNameTag(name, isLocal),
        transparent: true,
        depthTest: true
      })
    );
    this.nameSprite.scale.set(1.45, 0.34, 1);
    this.group.add(this.nameSprite);

    this.bubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        transparent: true,
        depthTest: false
      })
    );
    this.bubbleSprite.position.y = 0.54;
    this.bubbleSprite.visible = false;
    this.group.add(this.bubbleSprite);
  }

  public setName(name: string, isLocal = false): void {
    const mat = this.nameSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = this.renderNameTag(name, isLocal);
    mat.needsUpdate = true;
  }

  public showChatBubble(text: string, durationMs = 6500): void {
    const clean = text.trim().slice(0, 96);
    if (!clean) return;
    const mat = this.bubbleSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    const { texture, aspect } = this.renderChatBubble(clean);
    mat.map = texture;
    mat.opacity = 1;
    mat.needsUpdate = true;

    const h = 0.52;
    this.bubbleSprite.scale.set(Math.min(2.6, h * aspect), h, 1);
    this.bubbleSprite.visible = true;
    this.bubbleExpireAt = performance.now() + durationMs;
  }

  public update(): void {
    if (!this.bubbleSprite.visible) return;
    const rem = this.bubbleExpireAt - performance.now();
    if (rem <= 0) {
      this.bubbleSprite.visible = false;
      return;
    }
    if (rem < 900) {
      (this.bubbleSprite.material as THREE.SpriteMaterial).opacity = rem / 900;
    }
  }

  public dispose(): void {
    (this.nameSprite.material as THREE.SpriteMaterial).map?.dispose();
    (this.nameSprite.material as THREE.SpriteMaterial).dispose();
    (this.bubbleSprite.material as THREE.SpriteMaterial).map?.dispose();
    (this.bubbleSprite.material as THREE.SpriteMaterial).dispose();
  }

  private renderNameTag(name: string, isLocal: boolean): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 120;
    const ctx = canvas.getContext('2d')!;

    const label = name.trim().slice(0, 18) || 'Tamu';
    ctx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
    const textW = Math.min(440, ctx.measureText(label).width + 62);
    const x = (512 - textW) / 2;

    // Pill background
    ctx.fillStyle = isLocal ? 'rgba(14, 165, 233, 0.88)' : 'rgba(15, 23, 42, 0.78)';
    this.roundRect(ctx, x, 20, textW, 74, 37);
    ctx.fill();

    ctx.strokeStyle = isLocal ? 'rgba(224, 242, 254, 0.85)' : 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 58);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private renderChatBubble(text: string): { texture: THREE.CanvasTexture; aspect: number } {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 180;
    const ctx = canvas.getContext('2d')!;

    ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
    // Simple 2-line wrap
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > 540 && current) {
        lines.push(current);
        current = w;
        if (lines.length === 1) break;
      } else {
        current = test;
      }
    }
    if (current) {
      lines.push(current.length > 36 ? current.slice(0, 35) + '…' : current);
    }

    const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
    const boxW = Math.min(600, maxW + 64);
    const boxH = lines.length === 1 ? 86 : 128;
    const bx = (640 - boxW) / 2;
    const by = 148 - boxH;

    // Bubble shadow + white glass card
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    this.roundRect(ctx, bx, by, boxW, boxH, 28);
    ctx.fill();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(304, 147);
    ctx.lineTo(320, 170);
    ctx.lineTo(336, 147);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 4;
    this.roundRect(ctx, bx, by, boxW, boxH, 28);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      ctx.fillText(lines[0], 320, by + boxH / 2);
    } else {
      ctx.fillText(lines[0], 320, by + 42);
      ctx.fillText(lines[1], 320, by + 86);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { texture: tex, aspect: 640 / 180 };
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
