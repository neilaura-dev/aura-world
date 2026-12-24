import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { AnimState, AvatarConfig } from '../types';

export interface LoadedExternalAvatar {
  scene: THREE.Object3D;
  isVrm: boolean;
  label: string;
  applyTint: (cfg: AvatarConfig) => void;
  update: (dt: number, anim: AnimState, time: number) => void;
  dispose: () => void;
}

interface MaterialBackup {
  mat: THREE.Material & { color?: THREE.Color; shadeColorFactor?: THREE.Color };
  origColor: THREE.Color;
  origShade?: THREE.Color;
  slot: 'hair' | 'top' | 'bottom' | 'shoe' | 'eye';
}

const bufferCache = new Map<string, Promise<ArrayBuffer>>();

function fetchCachedBuffer(url: string, onProgress?: (pct: number) => void): Promise<ArrayBuffer> {
  const existing = bufferCache.get(url);
  if (existing) {
    onProgress?.(100);
    return existing;
  }

  const promise = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body || !total) {
      const buf = await res.arrayBuffer();
      onProgress?.(100);
      return buf;
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.length;
        onProgress?.(Math.min(99, Math.round((loaded / total) * 100)));
      }
    }
    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    onProgress?.(100);
    return merged.buffer;
  })();

  promise.catch(() => bufferCache.delete(url));
  bufferCache.set(url, promise);
  return promise;
}

/**
 * Arsitektur loader `.vrm` / `.glb` / `.gltf` produksi.
 * Mendukung VRoid Studio (.vrm) lengkap dengan animasi humanoid mulus,
 * kedipan mata otomatis, ekspresi wajah, SpringBone fisika rambut, & pewarnaan material.
 */
export class AvatarLoader {
  private loader: GLTFLoader;

  constructor() {
    this.loader = new GLTFLoader();
    this.loader.register((parser) => new VRMLoaderPlugin(parser));
  }

  public async loadFromUrl(
    url: string,
    label = 'Anime VRM',
    onProgress?: (pct: number) => void
  ): Promise<LoadedExternalAvatar> {
    const buf = await fetchCachedBuffer(url, onProgress);
    // Clone ArrayBuffer because GLTFLoader transfers/reads it
    const gltf = await this.loader.parseAsync(buf.slice(0), '');
    return this.finalizeGltf(gltf, label);
  }

  public async loadFromFile(file: File): Promise<LoadedExternalAvatar> {
    const buf = await file.arrayBuffer();
    const gltf = await this.loader.parseAsync(buf, '');
    return this.finalizeGltf(gltf, file.name);
  }

  private finalizeGltf(
    gltf: { scene: THREE.Group; animations: THREE.AnimationClip[]; userData: Record<string, unknown> },
    label: string
  ): LoadedExternalAvatar {
    const vrm = gltf.userData?.vrm as VRM | undefined;
    const container = new THREE.Group();

    let modelRoot: THREE.Object3D;
    let mixer: THREE.AnimationMixer | null = null;
    const tintableMats: MaterialBackup[] = [];

    if (vrm) {
      // Rotate VRM 0.x models to face +Z (fast & zero main-thread stall on mobile!)
      VRMUtils.rotateVRM0(vrm);
      modelRoot = vrm.scene;

      // Disable frustum culling on skinned meshes so limbs never pop out when camera orbits close
      vrm.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.frustumCulled = false;
          obj.castShadow = true;
          obj.receiveShadow = false;
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const mat = m as THREE.Material & { color?: THREE.Color; shadeColorFactor?: THREE.Color };
            if (!mat || !mat.color) continue;
            const n = (mat.name || '').toLowerCase();
            let slot: MaterialBackup['slot'] | null = null;
            if (n.includes('hair')) slot = 'hair';
            else if (n.includes('tops')) slot = 'top';
            else if (n.includes('bottoms')) slot = 'bottom';
            else if (n.includes('shoes')) slot = 'shoe';
            else if (n.includes('eyeiris')) slot = 'eye';

            if (slot && !tintableMats.some((b) => b.mat === mat)) {
              tintableMats.push({
                mat,
                origColor: mat.color.clone(),
                origShade: mat.shadeColorFactor ? mat.shadeColorFactor.clone() : undefined,
                slot
              });
            }
          }
        }
      });
    } else {
      modelRoot = gltf.scene;
      modelRoot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = false;
        }
      });
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(modelRoot);
        mixer.clipAction(gltf.animations[0]).play();
      }
    }

    // Fast height normalization (VRM uses bone positions in <0.1ms; avoids slow CPU SkinnedMesh Box3 scans!)
    modelRoot.updateMatrixWorld(true);
    const targetHeight = 1.62;
    if (vrm && vrm.humanoid) {
      const headNode = vrm.humanoid.getRawBoneNode('head');
      if (headNode) {
        const headPos = new THREE.Vector3();
        headNode.getWorldPosition(headPos);
        const estHeight = headPos.y + 0.18;
        if (estHeight > 0.4 && estHeight < 3.5) {
          modelRoot.scale.setScalar(targetHeight / estHeight);
        }
      }
      modelRoot.position.y = 0;
    } else {
      const box = new THREE.Box3().setFromObject(modelRoot);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.05) {
        modelRoot.scale.multiplyScalar(targetHeight / size.y);
      }
      modelRoot.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(modelRoot);
      modelRoot.position.y -= scaledBox.min.y;
    }
    const baseRootY = modelRoot.position.y;

    container.add(modelRoot);

    // Smooth bone state & blink timer
    const blinkState = { nextBlink: 2.5 + Math.random() * 2.5, progress: 0 };

    const applyTint = (cfg: AvatarConfig) => {
      if (!vrm) return;
      for (const b of tintableMats) {
        if (!cfg.vrmTintCustom) {
          b.mat.color?.copy(b.origColor);
          if (b.mat.shadeColorFactor && b.origShade) {
            b.mat.shadeColorFactor.copy(b.origShade);
          }
          continue;
        }
        const hex =
          b.slot === 'hair'
            ? cfg.hairColor
            : b.slot === 'top'
              ? cfg.topColor
              : b.slot === 'bottom'
                ? cfg.bottomColor
                : b.slot === 'shoe'
                  ? cfg.shoeColor
                  : cfg.eyeColor;
        const target = new THREE.Color(hex);
        b.mat.color?.copy(b.origColor).lerp(target, 0.72);
        if (b.mat.shadeColorFactor && b.origShade) {
          const darker = target.clone().multiplyScalar(0.72);
          b.mat.shadeColorFactor.copy(b.origShade).lerp(darker, 0.72);
        }
      }
    };

    const update = (dt: number, anim: AnimState, time: number) => {
      if (vrm) {
        this.updateVrmAnimation(vrm, modelRoot, baseRootY, anim, time, dt, blinkState);
        vrm.update(dt);
      } else if (mixer) {
        mixer.update(dt);
      } else {
        if (anim === 'walk' || anim === 'run') {
          const speed = anim === 'run' ? 12 : 7.5;
          modelRoot.position.y = baseRootY + Math.abs(Math.sin(time * speed)) * 0.05;
        } else if (anim === 'dance') {
          modelRoot.position.y = baseRootY + Math.abs(Math.sin(time * 7)) * 0.07;
          modelRoot.rotation.z = Math.sin(time * 3.5) * 0.07;
        } else {
          modelRoot.position.y = baseRootY + Math.sin(time * 2) * 0.01;
          modelRoot.rotation.z = 0;
        }
      }
    };

    const dispose = () => {
      container.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
    };

    return {
      scene: container,
      isVrm: Boolean(vrm),
      label,
      applyTint,
      update,
      dispose
    };
  }

  private updateVrmAnimation(
    vrm: VRM,
    modelRoot: THREE.Object3D,
    baseRootY: number,
    anim: AnimState,
    t: number,
    dt: number,
    blinkState: { nextBlink: number; progress: number }
  ): void {
    const h = vrm.humanoid;
    if (!h) return;

    const smooth = Math.min(1, dt * 11);
    const lerpBone = (
      bone: Parameters<typeof h.getNormalizedBoneNode>[0],
      tx: number,
      ty: number,
      tz: number
    ) => {
      const node = h.getNormalizedBoneNode(bone);
      if (!node) return;
      node.rotation.x = THREE.MathUtils.lerp(node.rotation.x, tx, smooth);
      node.rotation.y = THREE.MathUtils.lerp(node.rotation.y, ty, smooth);
      node.rotation.z = THREE.MathUtils.lerp(node.rotation.z, tz, smooth);
    };

    let rootOffsetY = 0;
    let spineX = 0, spineY = 0, spineZ = 0;
    let headX = 0, headY = 0, headZ = 0;
    // Note: In VRM normalized rig (facing +Z), left arm is +X, right arm is -X.
    // Lowering arms down from T-pose: leftUpperArm.z = -1.24, rightUpperArm.z = +1.24.
    let lArmX = 0, lArmY = 0, lArmZ = -1.24;
    let lForeX = 0, lForeY = -0.15, lForeZ = 0;
    let rArmX = 0, rArmY = 0, rArmZ = 1.24;
    let rForeX = 0, rForeY = 0.15, rForeZ = 0;
    let lLegX = 0, lLegZ = 0;
    let lKneeX = 0;
    let rLegX = 0, rLegZ = 0;
    let rKneeX = 0;

    switch (anim) {
      case 'idle': {
        rootOffsetY = Math.sin(t * 2.1) * 0.008;
        spineZ = Math.sin(t * 1.05) * 0.02;
        headY = Math.sin(t * 0.65) * 0.08;
        headX = Math.sin(t * 1.3) * 0.025;
        lArmZ = -1.22 + Math.sin(t * 2.1) * 0.02;
        rArmZ = 1.22 - Math.sin(t * 2.1) * 0.02;
        lForeY = -0.18;
        rForeY = 0.18;
        break;
      }
      case 'walk': {
        const w = t * 7.6;
        rootOffsetY = Math.abs(Math.sin(w)) * 0.032;
        spineX = 0.05;
        spineY = Math.sin(w) * 0.06;
        lLegX = Math.sin(w) * 0.48;
        rLegX = -Math.sin(w) * 0.48;
        lKneeX = Math.max(0, -Math.cos(w)) * 0.52;
        rKneeX = Math.max(0, Math.cos(w)) * 0.52;
        lArmX = -Math.sin(w) * 0.36;
        rArmX = Math.sin(w) * 0.36;
        lArmZ = -1.25;
        rArmZ = 1.25;
        lForeY = -0.25;
        rForeY = 0.25;
        break;
      }
      case 'run': {
        const w = t * 12.0;
        rootOffsetY = Math.abs(Math.sin(w)) * 0.062;
        spineX = 0.18;
        spineY = Math.sin(w) * 0.1;
        lLegX = Math.sin(w) * 0.82;
        rLegX = -Math.sin(w) * 0.82;
        lKneeX = Math.max(0.08, -Math.cos(w)) * 0.98;
        rKneeX = Math.max(0.08, Math.cos(w)) * 0.98;
        lArmX = -Math.sin(w) * 0.72;
        rArmX = Math.sin(w) * 0.72;
        lArmZ = -1.18;
        rArmZ = 1.18;
        lForeY = -0.95;
        rForeY = 0.95;
        break;
      }
      case 'jump': {
        spineX = 0.08;
        lArmZ = -0.55;
        rArmZ = 0.55;
        lArmX = -0.35;
        rArmX = -0.35;
        lLegX = -0.38;
        lKneeX = 0.62;
        rLegX = 0.15;
        rKneeX = 0.38;
        break;
      }
      case 'sit': {
        rootOffsetY = -0.34;
        spineX = -0.05;
        headY = Math.sin(t * 0.75) * 0.12;
        lLegX = -1.42;
        rLegX = -1.42;
        lKneeX = 1.42;
        rKneeX = 1.42;
        lArmZ = -1.18;
        rArmZ = 1.18;
        lArmX = -0.28;
        rArmX = -0.28;
        lForeY = -0.45;
        rForeY = 0.45;
        break;
      }
      case 'sit-chill': {
        rootOffsetY = -0.62;
        spineX = -0.1;
        headY = Math.sin(t * 0.85) * 0.14;
        lLegX = -1.48;
        rLegX = -1.35;
        lLegZ = 0.18;
        rLegZ = -0.18;
        lKneeX = 1.15;
        rKneeX = 0.85;
        lArmZ = -1.02;
        rArmZ = 1.02;
        lArmX = 0.28;
        rArmX = 0.28;
        break;
      }
      case 'wave': {
        rootOffsetY = Math.sin(t * 2.8) * 0.012;
        spineZ = -0.05;
        headZ = 0.09;
        lArmZ = -1.2;
        // Raise right arm up and wave cheerfully
        rArmZ = -0.65 + Math.sin(t * 9.0) * 0.22;
        rArmX = -0.25;
        rForeZ = -0.65 + Math.sin(t * 9.0) * 0.28;
        rForeY = 0.25;
        break;
      }
      case 'dance': {
        const b = t * 6.5;
        rootOffsetY = Math.abs(Math.sin(b)) * 0.07;
        spineY = Math.sin(b * 0.5) * 0.22;
        spineZ = Math.sin(b * 0.5) * 0.12;
        headZ = -Math.sin(b * 0.5) * 0.1;
        lArmZ = -0.45 + Math.cos(b) * 0.35;
        rArmZ = 0.45 - Math.cos(b) * 0.35;
        lArmX = -0.5 + Math.sin(b) * 0.45;
        rArmX = -0.5 - Math.sin(b) * 0.45;
        lForeY = -0.6;
        rForeY = 0.6;
        lLegX = Math.sin(b) * 0.32;
        rLegX = -Math.sin(b) * 0.32;
        lKneeX = Math.max(0, -Math.sin(b)) * 0.45;
        rKneeX = Math.max(0, Math.sin(b)) * 0.45;
        break;
      }
      case 'clap': {
        const c = t * 9.5;
        rootOffsetY = Math.abs(Math.sin(c * 0.5)) * 0.02;
        lArmX = -0.75;
        rArmX = -0.75;
        lArmZ = -0.82;
        rArmZ = 0.82;
        lForeY = -1.05 - Math.abs(Math.sin(c)) * 0.3;
        rForeY = 1.05 + Math.abs(Math.sin(c)) * 0.3;
        break;
      }
    }

    modelRoot.position.y = THREE.MathUtils.lerp(modelRoot.position.y, baseRootY + rootOffsetY, smooth);
    lerpBone('spine', spineX, spineY, spineZ);
    lerpBone('head', headX, headY, headZ);
    lerpBone('leftUpperArm', lArmX, lArmY, lArmZ);
    lerpBone('leftLowerArm', lForeX, lForeY, lForeZ);
    lerpBone('rightUpperArm', rArmX, rArmY, rArmZ);
    lerpBone('rightLowerArm', rForeX, rForeY, rForeZ);
    lerpBone('leftUpperLeg', lLegX, 0, lLegZ);
    lerpBone('leftLowerLeg', lKneeX, 0, 0);
    lerpBone('rightUpperLeg', rLegX, 0, rLegZ);
    lerpBone('rightLowerLeg', rKneeX, 0, 0);

    // Natural Auto-Blink + Happy Anime Smile during Emotes!
    const em = vrm.expressionManager;
    if (em) {
      blinkState.nextBlink -= dt;
      if (blinkState.nextBlink <= 0) {
        blinkState.progress += dt * 7.5;
        const val = Math.sin(Math.min(1, blinkState.progress) * Math.PI);
        em.setValue('blink', val);
        if (blinkState.progress >= 1) {
          em.setValue('blink', 0);
          blinkState.progress = 0;
          blinkState.nextBlink = 2.6 + Math.random() * 3.4;
        }
      }
      const isHappy = anim === 'wave' || anim === 'dance' || anim === 'clap';
      em.setValue('happy', isHappy ? 0.72 : 0.14);
    }
  }
}

export const sharedAvatarLoader = new AvatarLoader();
