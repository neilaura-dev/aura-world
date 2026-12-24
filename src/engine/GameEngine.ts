import * as THREE from 'three';
import {
  AnimState,
  AvatarConfig,
  QualityPreset,
  RemotePlayerData,
  RoomCity,
  SeatDef,
  TimeOverride
} from '../types';
import { SkySystem, SkyStateInfo } from './SkySystem';
import { WorldBuilder } from './WorldBuilder';
import { StylizedAvatar } from './AvatarBuilder';
import { LoadedExternalAvatar, sharedAvatarLoader } from './AvatarLoader';
import { PlayerOverheadUI } from './NameplateSystem';
import { CameraController } from './CameraController';
import { LocalSyncState } from '../network/NetworkManager';

interface RemoteEntity {
  data: RemotePlayerData;
  avatar: StylizedAvatar;
  overhead: PlayerOverheadUI;
  targetPos: THREE.Vector3;
  targetRotY: number;
  avatarHash: string;
}

export interface EngineCallbacks {
  onNearbySeatChange: (seat: SeatDef | null, isSitting: boolean) => void;
  onPlayersChange: (players: { id: string; name: string; isLocal: boolean; anim: AnimState }[]) => void;
  onSkyInfoChange: (info: SkyStateInfo, override: TimeOverride) => void;
  onLocalStateTick: (state: LocalSyncState) => void;
  onFpsUpdate: (fps: number) => void;
  onAvatarLoadingChange?: (loading: boolean, label: string, pct: number) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sky: SkySystem;
  private world: WorldBuilder;
  private cameraCtrl: CameraController;
  private callbacks: EngineCallbacks;

  private localAvatar: StylizedAvatar;
  private localOverhead: PlayerOverheadUI;
  private avatarFillLight: THREE.PointLight;
  private localPos = new THREE.Vector3(0, 0, 7.5);
  private localRotY = 0;
  private localVelY = 0;
  private isGrounded = true;
  private activeSeat: SeatDef | null = null;
  private nearbySeat: SeatDef | null = null;
  private activeEmote: AnimState | null = null;
  private emoteExpireAt = 0;
  private sprintForced = false;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private isPlaying = false;

  private remotePlayers = new Map<string, RemoteEntity>();
  private clock = new THREE.Clock();
  private animFrameId = 0;
  private lastSkySync = 0;
  private fpsFrames = 0;
  private fpsLastCheck = performance.now();
  private quality: QualityPreset = 'standar';

  constructor(
    canvas: HTMLCanvasElement,
    initialAvatar: AvatarConfig,
    initialCity: RoomCity,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    // Detect mobile to default to ultra-smooth settings
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    this.quality = isMobile ? 'ringan' : 'standar';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      powerPreference: 'high-performance'
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      220
    );

    this.applyQuality(this.quality);

    this.sky = new SkySystem(this.scene, this.quality === 'standar');
    this.sky.setTimezoneOffset(initialCity.utcOffsetHours);

    this.world = new WorldBuilder(initialCity);
    this.scene.add(this.world.group);

    this.cameraCtrl = new CameraController(this.camera, canvas);

    // Local Player Avatar + Overhead UI
    this.localAvatar = new StylizedAvatar(initialAvatar, (loading, label, pct) => {
      this.callbacks.onAvatarLoadingChange?.(loading, label, pct);
    });
    this.localAvatar.root.position.copy(this.localPos);
    this.localAvatar.root.rotation.y = this.localRotY;
    this.scene.add(this.localAvatar.root);

    this.localOverhead = new PlayerOverheadUI(initialAvatar.name || 'Kamu', true);
    this.localOverhead.group.visible = false; // Hidden during login preview
    this.localAvatar.root.add(this.localOverhead.group);

    // Soft studio key-light so avatar face & outfit always stay bright and vivid (especially at night!)
    this.avatarFillLight = new THREE.PointLight(0xfff5e8, 2.4, 7.5, 1.5);
    this.avatarFillLight.position.set(0.6, 1.65, 1.45);
    this.localAvatar.root.add(this.avatarFillLight);

    this.bindEvents();
    this.onResize();
  }

  public start(): void {
    this.callbacks.onSkyInfoChange(this.sky.currentInfo, this.sky.getTimeOverride());
    this.clock.start();
    const loop = () => {
      this.animFrameId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;
      this.tick(dt, elapsed);
    };
    loop();
  }

  public applyQuality(preset: QualityPreset): void {
    this.quality = preset;
    const maxDpr = preset === 'ringan' ? 1.25 : 1.75;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    const shadows = preset === 'standar';
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.sky) {
      this.sky.setShadowsEnabled(shadows);
    }
    this.onResize();
  }

  public getQuality(): QualityPreset {
    return this.quality;
  }

  public enterWorld(spawnRandomOffset = true): void {
    this.isPlaying = true;
    this.cameraCtrl.setPreviewMode(false);
    this.localOverhead.group.visible = true;
    this.avatarFillLight.intensity = 0.85;
    if (spawnRandomOffset) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 5.6 + Math.random() * 2.5;
      this.localPos.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      this.localRotY = Math.atan2(-this.localPos.x, -this.localPos.z);
      this.cameraCtrl.yaw = this.localRotY + Math.PI;
    }
    this.emitPlayersList();
  }

  public setWardrobePreview(enabled: boolean): void {
    this.cameraCtrl.setPreviewMode(enabled);
    this.localOverhead.group.visible = !enabled;
    this.avatarFillLight.intensity = enabled ? 2.4 : 0.85;
    if (enabled) {
      this.standUp();
      this.activeEmote = null;
      this.localAvatar.setAnimState('idle');
    }
  }

  public setCity(city: RoomCity): void {
    this.world.setCity(city);
    this.sky.setTimezoneOffset(city.utcOffsetHours);
    this.callbacks.onSkyInfoChange(this.sky.update(), this.sky.getTimeOverride());

    // Clear remote players from previous city
    this.clearRemotePlayers();
    this.standUp();

    // Respawn gently in the plaza facing the city monument (only when already in world)
    if (this.isPlaying) {
      const jitterX = (Math.random() - 0.5) * 3.5;
      this.localPos.set(jitterX, 0, 7.2 + Math.random() * 1.6);
      this.localVelY = 0;
      this.isGrounded = true;
      this.localRotY = Math.PI;
      this.cameraCtrl.yaw = 0;
    }
    this.emitPlayersList();
  }

  public setTimeOverride(mode: TimeOverride): void {
    this.sky.setTimeOverride(mode);
    this.callbacks.onSkyInfoChange(this.sky.update(), this.sky.getTimeOverride());
  }

  public getTimeOverride(): TimeOverride {
    return this.sky.getTimeOverride();
  }

  public updateLocalAvatar(cfg: AvatarConfig): void {
    this.localAvatar.applyConfig(cfg);
    this.localOverhead.setName(cfg.name || 'Kamu', true);
    this.emitPlayersList();
  }

  public async loadCustomAvatarFile(file: File): Promise<LoadedExternalAvatar> {
    const loaded = await sharedAvatarLoader.loadFromFile(file);
    this.localAvatar.setExternalAvatar(loaded, true);
    return loaded;
  }

  public resetToBuiltInAvatar(): void {
    this.localAvatar.setExternalAvatar(null, false);
  }

  public setJoystickInput(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setSprintToggle(enabled: boolean): void {
    this.sprintForced = enabled;
  }

  public triggerJump(): void {
    if (!this.isPlaying) return;
    if (this.activeSeat || this.activeEmote === 'sit-chill') {
      this.standUp();
      return;
    }
    if (this.isGrounded) {
      this.localVelY = 6.2;
      this.isGrounded = false;
      this.activeEmote = null;
    }
  }

  public triggerSitToggle(): void {
    if (!this.isPlaying) return;

    if (this.activeSeat || this.activeEmote === 'sit-chill') {
      this.standUp();
      return;
    }

    if (this.nearbySeat) {
      this.activeSeat = this.nearbySeat;
      this.activeEmote = null;
      this.localPos.set(this.activeSeat.x, 0, this.activeSeat.z);
      this.localRotY = this.activeSeat.rotY;
      this.localVelY = 0;
      this.isGrounded = true;
      this.callbacks.onNearbySeatChange(this.activeSeat, true);
    } else {
      // Sit chill anywhere on plaza/grass
      this.activeEmote = 'sit-chill';
      this.emoteExpireAt = Infinity;
      this.callbacks.onNearbySeatChange(null, true);
    }
  }

  public triggerEmote(emote: 'wave' | 'dance' | 'sit-chill' | 'clap'): void {
    if (!this.isPlaying) return;
    if (emote === 'sit-chill') {
      this.triggerSitToggle();
      return;
    }
    if (this.activeSeat) this.standUp();
    this.activeEmote = emote;
    this.emoteExpireAt = performance.now() + (emote === 'dance' ? 9000 : 3800);
  }

  public showLocalBubble(text: string): void {
    this.localOverhead.showChatBubble(text);
  }

  public showRemoteBubble(playerId: string, text: string): void {
    const ent = this.remotePlayers.get(playerId);
    if (ent) ent.overhead.showChatBubble(text);
  }

  public getLocalSyncState(): LocalSyncState {
    return {
      x: this.localPos.x,
      y: this.localPos.y,
      z: this.localPos.z,
      rotY: this.localRotY,
      anim: this.localAvatar.getAnimState(),
      seatId: this.activeSeat?.id ?? null,
      avatar: this.localAvatar.getConfig()
    };
  }

  public upsertRemotePlayer(data: RemotePlayerData): void {
    const hash = JSON.stringify(data.avatar);
    let ent = this.remotePlayers.get(data.id);

    if (!ent) {
      const avatar = new StylizedAvatar(data.avatar);
      avatar.root.position.set(data.x, data.y, data.z);
      avatar.root.rotation.y = data.rotY;
      avatar.setAnimState(data.anim);
      this.scene.add(avatar.root);

      const overhead = new PlayerOverheadUI(data.name, false);
      avatar.root.add(overhead.group);

      ent = {
        data,
        avatar,
        overhead,
        targetPos: new THREE.Vector3(data.x, data.y, data.z),
        targetRotY: data.rotY,
        avatarHash: hash
      };
      this.remotePlayers.set(data.id, ent);
      this.emitPlayersList();
    } else {
      ent.data = data;
      ent.targetPos.set(data.x, data.y, data.z);
      ent.targetRotY = data.rotY;
      ent.avatar.setAnimState(data.anim);

      if (ent.avatarHash !== hash) {
        ent.avatar.applyConfig(data.avatar);
        ent.overhead.setName(data.name, false);
        ent.avatarHash = hash;
        this.emitPlayersList();
      }
    }
  }

  public removeRemotePlayer(playerId: string): void {
    const ent = this.remotePlayers.get(playerId);
    if (!ent) return;
    this.scene.remove(ent.avatar.root);
    ent.overhead.dispose();
    this.remotePlayers.delete(playerId);
    this.emitPlayersList();
  }

  public clearRemotePlayers(): void {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  private standUp(): void {
    if (this.activeSeat) {
      // Step slightly forward off the seat so player doesn't clip into furniture
      this.localPos.x += Math.sin(this.activeSeat.rotY) * 0.52;
      this.localPos.z += Math.cos(this.activeSeat.rotY) * 0.52;
      this.activeSeat = null;
    }
    if (this.activeEmote === 'sit-chill') {
      this.activeEmote = null;
    }
    this.callbacks.onNearbySeatChange(this.nearbySeat, false);
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.onResize());

    window.addEventListener('keydown', (e) => {
      // Ignore keys when typing in an input or textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const code = e.code;
      this.keys.add(code);

      if (!this.isPlaying) return;
      if (code === 'Space') {
        e.preventDefault();
        this.triggerJump();
      } else if (code === 'KeyE') {
        this.triggerSitToggle();
      } else if (code === 'Digit1') {
        this.triggerEmote('wave');
      } else if (code === 'Digit2') {
        this.triggerEmote('dance');
      } else if (code === 'Digit3') {
        this.triggerEmote('clap');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(w, h, false);
  }

  private tick(dt: number, elapsed: number): void {
    // Periodic sky update (~every 4 seconds)
    if (elapsed - this.lastSkySync > 4) {
      this.lastSkySync = elapsed;
      this.callbacks.onSkyInfoChange(this.sky.update(), this.sky.getTimeOverride());
    }

    this.world.update(elapsed, this.sky.currentInfo.nightFactor);

    if (this.isPlaying) {
      this.updateLocalPlayer(dt);
      this.callbacks.onLocalStateTick(this.getLocalSyncState());
    }

    this.localAvatar.update(dt);
    this.localOverhead.update();

    // Update & interpolate remote players + prune timed-out players
    const now = Date.now();
    for (const [id, ent] of this.remotePlayers) {
      if (now - ent.data.lastSeen > 14000) {
        this.removeRemotePlayer(id);
        continue;
      }
      const smooth = Math.min(1, dt * 11);
      ent.avatar.root.position.lerp(ent.targetPos, smooth);
      ent.avatar.root.rotation.y = lerpAngle(ent.avatar.root.rotation.y, ent.targetRotY, smooth);
      ent.avatar.update(dt);
      ent.overhead.update();
    }

    this.cameraCtrl.update(this.localAvatar.root.position, this.localRotY, dt);
    this.renderer.render(this.scene, this.camera);

    // FPS meter
    this.fpsFrames++;
    const perfNow = performance.now();
    if (perfNow - this.fpsLastCheck >= 1000) {
      const fps = Math.round((this.fpsFrames * 1000) / (perfNow - this.fpsLastCheck));
      this.callbacks.onFpsUpdate(fps);
      this.fpsFrames = 0;
      this.fpsLastCheck = perfNow;
    }
  }

  private updateLocalPlayer(dt: number): void {
    // Combine keyboard + touch joystick
    let moveX = this.joyX;
    let moveZ = this.joyY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const mag = Math.hypot(moveX, moveZ);
    const isMoving = mag > 0.12;

    if (isMoving) {
      if (this.activeSeat || this.activeEmote === 'sit-chill') {
        this.standUp();
      }
      this.activeEmote = null;

      const clampedMag = Math.min(1, mag);
      const nx = moveX / mag;
      const nz = moveZ / mag;

      // Movement relative to camera yaw
      const sin = Math.sin(this.cameraCtrl.yaw);
      const cos = Math.cos(this.cameraCtrl.yaw);
      const worldDirX = nx * cos + nz * sin;
      const worldDirZ = -nx * sin + nz * cos;

      const isRunning =
        this.sprintForced ||
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        clampedMag > 0.78;
      const speed = isRunning ? 5.8 : 3.1;

      const nextX = this.localPos.x + worldDirX * speed * clampedMag * dt;
      const nextZ = this.localPos.z + worldDirZ * speed * clampedMag * dt;

      const resolved = this.resolveCollisions(nextX, nextZ);
      this.localPos.x = resolved.x;
      this.localPos.z = resolved.z;

      const targetRot = Math.atan2(worldDirX, worldDirZ);
      this.localRotY = lerpAngle(this.localRotY, targetRot, Math.min(1, dt * 13));

      if (this.isGrounded) {
        this.localAvatar.setAnimState(isRunning ? 'run' : 'walk');
      }
    } else if (this.activeSeat) {
      this.localAvatar.setAnimState('sit');
    } else if (this.activeEmote) {
      if (performance.now() > this.emoteExpireAt) {
        this.activeEmote = null;
        this.localAvatar.setAnimState('idle');
      } else {
        this.localAvatar.setAnimState(this.activeEmote);
      }
    } else if (this.isGrounded) {
      this.localAvatar.setAnimState('idle');
    }

    // Gravity & Jump physics
    if (!this.isGrounded) {
      this.localVelY -= 17.5 * dt;
      this.localPos.y += this.localVelY * dt;
      if (this.localPos.y <= 0) {
        this.localPos.y = 0;
        this.localVelY = 0;
        this.isGrounded = true;
      } else {
        this.localAvatar.setAnimState('jump');
      }
    }

    // Subtle elevation when walking on Kafe Aura wooden deck
    let groundOffset = 0;
    if (this.localPos.x > 9.7 && this.localPos.x < 21.3 && Math.abs(this.localPos.z) < 7.8) {
      groundOffset = 0.12;
    }

    this.localAvatar.root.position.set(
      this.localPos.x,
      this.localPos.y + (this.activeSeat ? 0 : groundOffset),
      this.localPos.z
    );
    this.localAvatar.root.rotation.y = this.localRotY;

    // Detect closest interactive seat within 2.1m
    if (!this.activeSeat) {
      let closest: SeatDef | null = null;
      let bestDist = 2.15;
      for (const s of this.world.seats) {
        const d = Math.hypot(this.localPos.x - s.x, this.localPos.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          closest = s;
        }
      }
      if (closest?.id !== this.nearbySeat?.id) {
        this.nearbySeat = closest;
        this.callbacks.onNearbySeatChange(closest, this.activeEmote === 'sit-chill');
      }
    }
  }

  private resolveCollisions(x: number, z: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const playerR = 0.42;

    // Keep inside world park perimeter
    const dist = Math.hypot(rx, rz);
    const maxR = this.world.worldRadius - 0.6;
    if (dist > maxR) {
      rx = (rx / dist) * maxR;
      rz = (rz / dist) * maxR;
    }

    // Push out of AABB obstacles (fountain, café walls, trees, monument)
    for (const c of this.world.colliders) {
      const minX = c.minX - playerR;
      const maxX = c.maxX + playerR;
      const minZ = c.minZ - playerR;
      const maxZ = c.maxZ + playerR;
      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        const dLeft = Math.abs(rx - minX);
        const dRight = Math.abs(maxX - rx);
        const dTop = Math.abs(rz - minZ);
        const dBot = Math.abs(maxZ - rz);
        const m = Math.min(dLeft, dRight, dTop, dBot);
        if (m === dLeft) rx = minX;
        else if (m === dRight) rx = maxX;
        else if (m === dTop) rz = minZ;
        else rz = maxZ;
      }
    }

    return { x: rx, z: rz };
  }

  private emitPlayersList(): void {
    const list: { id: string; name: string; isLocal: boolean; anim: AnimState }[] = [
      {
        id: 'local',
        name: this.localAvatar.getConfig().name || 'Kamu',
        isLocal: true,
        anim: this.localAvatar.getAnimState()
      }
    ];
    for (const [id, ent] of this.remotePlayers) {
      list.push({
        id,
        name: ent.data.name,
        isLocal: false,
        anim: ent.data.anim
      });
    }
    this.callbacks.onPlayersChange(list);
  }

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    this.renderer.dispose();
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
