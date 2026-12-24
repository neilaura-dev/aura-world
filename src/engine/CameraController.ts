import * as THREE from 'three';

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;

  public yaw = 0; // Radians around Y (0 = looking from +Z toward -Z)
  public pitch = 0.28; // Vertical angle
  public distance = 5.4;
  private minDist = 2.6;
  private maxDist = 11.5;

  private isPreviewMode = true;
  private previewYaw = 0.25;

  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private draggingPointerId: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;

  private currentLookAt = new THREE.Vector3(0, 1.25, 0);

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.bindEvents();
  }

  public setPreviewMode(preview: boolean): void {
    this.isPreviewMode = preview;
    if (!preview) {
      this.pitch = 0.26;
      this.distance = 5.4;
    }
  }

  private bindEvents(): void {
    const el = this.domElement;

    el.addEventListener('pointerdown', (e) => {
      if (e.target !== el) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 1) {
        this.draggingPointerId = e.pointerId;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      } else if (this.activePointers.size === 2) {
        this.lastPinchDist = this.getPinchDistance();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const dist = this.getPinchDistance();
        if (this.lastPinchDist > 0) {
          const delta = (this.lastPinchDist - dist) * 0.02;
          this.distance = THREE.MathUtils.clamp(this.distance + delta, this.minDist, this.maxDist);
        }
        this.lastPinchDist = dist;
        return;
      }

      if (this.draggingPointerId === e.pointerId) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;

        if (this.isPreviewMode) {
          this.previewYaw -= dx * 0.009;
        } else {
          this.yaw -= dx * 0.0068;
          this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0052, 0.06, 1.05);
        }
      }
    });

    const release = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.draggingPointerId === e.pointerId) {
        this.draggingPointerId = null;
      }
      if (this.activePointers.size < 2) {
        this.lastPinchDist = 0;
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);

    el.addEventListener(
      'wheel',
      (e) => {
        if (this.isPreviewMode) return;
        this.distance = THREE.MathUtils.clamp(
          this.distance + e.deltaY * 0.004,
          this.minDist,
          this.maxDist
        );
      },
      { passive: true }
    );
  }

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return Math.hypot(dx, dy);
  }

  public update(targetPos: THREE.Vector3, targetRotY: number, dt: number): void {
    const smooth = Math.min(1, dt * 10);

    if (this.isPreviewMode) {
      // Showcase camera framing anime avatar cleanly on login / wardrobe screen
      const isPortrait = window.innerHeight > window.innerWidth;
      const angle = targetRotY + this.previewYaw;
      const dist = isPortrait ? 2.55 : 2.35;
      const sideOffset = isPortrait ? 0 : 0.56;
      const verticalOffset = isPortrait ? 0.65 : 1.02;

      const camX = targetPos.x + Math.sin(angle) * dist + Math.cos(angle) * sideOffset;
      const camZ = targetPos.z + Math.cos(angle) * dist - Math.sin(angle) * sideOffset;
      const camY = targetPos.y + (isPortrait ? 1.32 : 1.24);

      this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), smooth);
      const lookTarget = new THREE.Vector3(
        targetPos.x + Math.cos(angle) * (isPortrait ? 0 : 0.52),
        targetPos.y + verticalOffset,
        targetPos.z - Math.sin(angle) * (isPortrait ? 0 : 0.52)
      );
      this.currentLookAt.lerp(lookTarget, smooth);
      this.camera.lookAt(this.currentLookAt);
      return;
    }

    // 360° Chase Camera
    const horizDist = Math.cos(this.pitch) * this.distance;
    const vertDist = Math.sin(this.pitch) * this.distance;

    const desiredPos = new THREE.Vector3(
      targetPos.x + Math.sin(this.yaw) * horizDist,
      Math.max(0.55, targetPos.y + 1.35 + vertDist),
      targetPos.z + Math.cos(this.yaw) * horizDist
    );

    this.camera.position.lerp(desiredPos, smooth);
    const lookTarget = new THREE.Vector3(targetPos.x, targetPos.y + 1.28, targetPos.z);
    this.currentLookAt.lerp(lookTarget, smooth);
    this.camera.lookAt(this.currentLookAt);
  }
}
