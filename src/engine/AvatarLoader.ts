import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { AnimState } from '../types';

export interface LoadedExternalAvatar {
  scene: THREE.Object3D;
  isVrm: boolean;
  label: string;
  update: (dt: number, anim: AnimState, time: number) => void;
  dispose: () => void;
}

/**
 * Arsitektur loader `.glb` / `.gltf` / `.vrm` siap pakai untuk Tahap 2+
 * Mendukung model dari VRoid Studio (.vrm), Blender, Sketchfab, & Tripo3D (.glb).
 * Otomatis menormalkan tinggi ke ~1.72m, meletakkan kaki di y = 0, dan memetakan tulang VRM.
 */
export class AvatarLoader {
  private loader: GLTFLoader;

  constructor() {
    this.loader = new GLTFLoader();
    this.loader.register((parser) => new VRMLoaderPlugin(parser));
  }

  public async loadFromUrl(url: string, label = 'Custom Avatar'): Promise<LoadedExternalAvatar> {
    const gltf = await this.loader.loadAsync(url);
    const vrm: VRM | undefined = gltf.userData?.vrm;
    const container = new THREE.Group();

    let modelRoot: THREE.Object3D;
    let mixer: THREE.AnimationMixer | null = null;
    const clips: Record<string, THREE.AnimationAction> = {};

    if (vrm) {
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);
      modelRoot = vrm.scene;
      // VRM 0.x faces -Z by default; VRM 1.0 faces +Z. Normalize to face +Z.
      if (vrm.meta?.metaVersion === '0') {
        modelRoot.rotation.y = Math.PI;
      }
    } else {
      modelRoot = gltf.scene;
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(modelRoot);
        for (const clip of gltf.animations) {
          clips[clip.name.toLowerCase()] = mixer.clipAction(clip);
        }
        const first = Object.values(clips)[0];
        if (first) first.play();
      }
    }

    // Normalize scale & ground alignment
    modelRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelRoot);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetHeight = 1.72;
    if (size.y > 0.01) {
      const scale = targetHeight / size.y;
      modelRoot.scale.multiplyScalar(scale);
    }
    modelRoot.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(modelRoot);
    modelRoot.position.y -= scaledBox.min.y;

    modelRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = false;
      }
    });

    container.add(modelRoot);

    const update = (dt: number, anim: AnimState, time: number) => {
      if (vrm) {
        this.applyProceduralVrmPose(vrm, anim, time);
        vrm.update(dt);
      } else if (mixer) {
        mixer.update(dt);
      } else {
        // Fallback gentle motion for static .glb meshes
        if (anim === 'walk' || anim === 'run') {
          const speed = anim === 'run' ? 12 : 7.5;
          modelRoot.position.y = Math.abs(Math.sin(time * speed)) * 0.06;
        } else if (anim === 'dance') {
          modelRoot.position.y = Math.abs(Math.sin(time * 7)) * 0.08;
          modelRoot.rotation.z = Math.sin(time * 3.5) * 0.08;
        } else {
          modelRoot.position.y = Math.sin(time * 2) * 0.01;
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
      update,
      dispose
    };
  }

  public async loadFromFile(file: File): Promise<LoadedExternalAvatar> {
    const objectUrl = URL.createObjectURL(file);
    try {
      return await this.loadFromUrl(objectUrl, file.name);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  private applyProceduralVrmPose(vrm: VRM, anim: AnimState, t: number): void {
    const h = vrm.humanoid;
    if (!h) return;
    const setRot = (boneName: Parameters<typeof h.getNormalizedBoneNode>[0], x: number, y: number, z: number) => {
      const node = h.getNormalizedBoneNode(boneName);
      if (node) node.rotation.set(x, y, z);
    };

    if (anim === 'walk' || anim === 'run') {
      const w = t * (anim === 'run' ? 11.5 : 7.5);
      const amp = anim === 'run' ? 0.72 : 0.42;
      setRot('leftUpperLeg', Math.sin(w) * amp, 0, 0);
      setRot('rightUpperLeg', -Math.sin(w) * amp, 0, 0);
      setRot('leftUpperArm', -Math.sin(w) * amp * 0.7, 0, 1.15);
      setRot('rightUpperArm', Math.sin(w) * amp * 0.7, 0, -1.15);
      setRot('spine', anim === 'run' ? 0.12 : 0.04, 0, 0);
    } else if (anim === 'sit' || anim === 'sit-chill') {
      setRot('leftUpperLeg', -1.35, 0, 0);
      setRot('rightUpperLeg', -1.35, 0, 0);
      setRot('leftLowerLeg', 1.35, 0, 0);
      setRot('rightLowerLeg', 1.35, 0, 0);
      setRot('leftUpperArm', -0.2, 0, 1.2);
      setRot('rightUpperArm', -0.2, 0, -1.2);
    } else if (anim === 'wave') {
      setRot('leftUpperArm', 0, 0, 1.25);
      setRot('rightUpperArm', -0.2, 0, -2.3 + Math.sin(t * 9) * 0.25);
      setRot('leftUpperLeg', 0, 0, 0);
      setRot('rightUpperLeg', 0, 0, 0);
      setRot('leftLowerLeg', 0, 0, 0);
      setRot('rightLowerLeg', 0, 0, 0);
    } else if (anim === 'dance') {
      const b = t * 6.5;
      setRot('spine', 0, Math.sin(b * 0.5) * 0.2, Math.sin(b * 0.5) * 0.12);
      setRot('leftUpperArm', -0.5 + Math.sin(b) * 0.5, 0, 0.7);
      setRot('rightUpperArm', -0.5 - Math.sin(b) * 0.5, 0, -0.7);
      setRot('leftUpperLeg', Math.sin(b) * 0.25, 0, 0);
      setRot('rightUpperLeg', -Math.sin(b) * 0.25, 0, 0);
    } else {
      // Relaxed idle pose
      setRot('spine', 0, 0, Math.sin(t * 1.2) * 0.02);
      setRot('leftUpperArm', 0, 0, 1.22);
      setRot('rightUpperArm', 0, 0, -1.22);
      setRot('leftUpperLeg', 0, 0, 0);
      setRot('rightUpperLeg', 0, 0, 0);
      setRot('leftLowerLeg', 0, 0, 0);
      setRot('rightLowerLeg', 0, 0, 0);
    }
  }
}
