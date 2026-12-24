import * as THREE from 'three';
import { AnimState, AvatarConfig } from '../types';
import { createAvatarFaceTexture, createContactShadowTexture } from './ProceduralTextures';
import { LoadedExternalAvatar } from './AvatarLoader';

interface AvatarRig {
  hips: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  hairDynamic: THREE.Group | null;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createContactShadowTexture();
  }
  return sharedShadowTex;
}

export class StylizedAvatar {
  public readonly root = new THREE.Group();
  private bodyContainer = new THREE.Group();
  private shadowDisc: THREE.Mesh;
  private rig: AvatarRig | null = null;
  private externalAvatar: LoadedExternalAvatar | null = null;
  private currentConfig: AvatarConfig;
  private animTime = Math.random() * 10;
  private currentAnim: AnimState = 'idle';
  private faceTex: THREE.CanvasTexture | null = null;

  constructor(config: AvatarConfig) {
    this.currentConfig = { ...config };

    // Soft grounded contact shadow (super cheap & looks crisp on mobile!)
    this.shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({
        map: getShadowTex(),
        transparent: true,
        depthWrite: false
      })
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.015;
    this.root.add(this.shadowDisc);
    this.root.add(this.bodyContainer);

    this.rebuildProcedural(config);
  }

  public getConfig(): AvatarConfig {
    return this.currentConfig;
  }

  public setAnimState(state: AnimState): void {
    this.currentAnim = state;
  }

  public getAnimState(): AnimState {
    return this.currentAnim;
  }

  public setExternalAvatar(loaded: LoadedExternalAvatar | null): void {
    this.clearBodyContainer();
    this.externalAvatar = loaded;
    this.rig = null;
    if (loaded) {
      this.bodyContainer.add(loaded.scene);
    } else {
      this.rebuildProcedural(this.currentConfig);
    }
  }

  public hasExternalAvatar(): boolean {
    return this.externalAvatar !== null;
  }

  public applyConfig(config: AvatarConfig): void {
    this.currentConfig = { ...config };
    if (!this.externalAvatar) {
      this.rebuildProcedural(config);
    }
  }

  private clearBodyContainer(): void {
    while (this.bodyContainer.children.length > 0) {
      const child = this.bodyContainer.children[0];
      this.bodyContainer.remove(child);
    }
    if (this.faceTex) {
      this.faceTex.dispose();
      this.faceTex = null;
    }
  }

  private rebuildProcedural(cfg: AvatarConfig): void {
    this.clearBodyContainer();

    const isFemale = cfg.gender === 'cewek';
    const skinMat = new THREE.MeshStandardMaterial({
      color: cfg.skinColor,
      roughness: 0.62,
      metalness: 0.02
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: cfg.hairColor,
      roughness: 0.48,
      metalness: 0.08
    });
    const topMat = new THREE.MeshStandardMaterial({
      color: cfg.topColor,
      roughness: 0.68,
      metalness: 0.04
    });
    const innerShirtMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72
    });
    const bottomMat = new THREE.MeshStandardMaterial({
      color: cfg.bottomColor,
      roughness: 0.72,
      metalness: 0.04
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: cfg.shoeColor,
      roughness: 0.52,
      metalness: 0.08
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.6
    });

    // Proportions (smooth & stylish humanoid)
    const hipY = 0.88;
    const shoulderHalf = isFemale ? 0.175 : 0.215;
    const hipHalf = isFemale ? 0.095 : 0.092;
    const waistR = isFemale ? 0.095 : 0.118;
    const chestR = isFemale ? 0.125 : 0.145;
    const pelvisR = isFemale ? 0.128 : 0.122;

    // Root Hips Group
    const hips = new THREE.Group();
    hips.position.y = hipY;
    this.bodyContainer.add(hips);

    // Pelvis / Lower waist
    const pelvisMat = cfg.topStyle === 'dress' ? topMat : bottomMat;
    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(waistR * 1.02, pelvisR, 0.15, 16),
      pelvisMat
    );
    pelvis.position.y = 0.01;
    pelvis.scale.set(1.12, 1, 0.82);
    pelvis.castShadow = true;
    hips.add(pelvis);

    const hipBottom = new THREE.Mesh(new THREE.SphereGeometry(pelvisR, 14, 10), pelvisMat);
    hipBottom.position.y = -0.05;
    hipBottom.scale.set(1.12, 0.68, 0.82);
    hips.add(hipBottom);

    // Skirt or Dress flare attached cleanly at hips
    if (cfg.topStyle === 'dress') {
      const dressSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(waistR * 1.08, 0.27, 0.44, 22, 1, false),
        topMat
      );
      dressSkirt.position.y = -0.17;
      dressSkirt.scale.set(1.06, 1, 0.92);
      dressSkirt.castShadow = true;
      hips.add(dressSkirt);
    } else if (cfg.bottomStyle === 'rok') {
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(waistR * 1.06, 0.24, 0.34, 22),
        bottomMat
      );
      skirt.position.y = -0.13;
      skirt.scale.set(1.08, 1, 0.9);
      skirt.castShadow = true;
      hips.add(skirt);
    }

    // Spine / Upper Torso
    const spine = new THREE.Group();
    spine.position.y = 0.07;
    hips.add(spine);

    const torsoCoreMat = cfg.topStyle === 'jaket' ? innerShirtMat : topMat;
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(chestR, waistR, 0.38, 18),
      torsoCoreMat
    );
    torso.position.y = 0.2;
    torso.scale.set(1.16, 1, 0.78);
    torso.castShadow = true;
    spine.add(torso);

    // Smooth shoulders cap
    const shoulderBridge = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, shoulderHalf * 1.65, 8, 12),
      topMat
    );
    shoulderBridge.rotation.z = Math.PI / 2;
    shoulderBridge.position.y = 0.365;
    shoulderBridge.scale.set(1, 1, 0.85);
    shoulderBridge.castShadow = true;
    spine.add(shoulderBridge);

    // Subtle feminine upper silhouette contour
    if (isFemale) {
      const bust = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 14, 12),
        cfg.topStyle === 'jaket' ? innerShirtMat : topMat
      );
      bust.scale.set(1.25, 0.72, 0.58);
      bust.position.set(0, 0.27, 0.045);
      spine.add(bust);
    }

    // Layered Clothing Details for Top Styles
    if (cfg.topStyle === 'jaket') {
      // Open streetwear jacket panels on left & right + back
      const backPanel = new THREE.Mesh(
        new THREE.CylinderGeometry(chestR * 1.08, waistR * 1.15, 0.41, 16, 1, false, Math.PI * 0.28, Math.PI * 1.44),
        topMat
      );
      backPanel.position.y = 0.195;
      backPanel.scale.set(1.18, 1, 0.84);
      backPanel.rotation.y = Math.PI;
      backPanel.castShadow = true;
      spine.add(backPanel);

      // Jacket collar
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.022, 8, 16),
        topMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.405, -0.005);
      spine.add(collar);
    } else if (cfg.topStyle === 'hoodie') {
      // Cozy hood resting on back of neck + front pocket
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), topMat);
      hood.scale.set(1.15, 0.72, 1.05);
      hood.position.set(0, 0.40, -0.065);
      spine.add(hood);

      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.095, 0.04), topMat);
      pocket.position.set(0, 0.11, 0.088);
      spine.add(pocket);
    } else if (cfg.topStyle === 'kemeja') {
      // Crisp shirt collar & button placket
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 8, 16), topMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.40;
      spine.add(collar);

      const placket = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.34, 0.02),
        innerShirtMat
      );
      placket.position.set(0, 0.22, 0.092);
      spine.add(placket);
    }

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.11, 12), skinMat);
    neck.position.y = 0.44;
    spine.add(neck);

    // Head + Expressive Stylized Face
    const head = new THREE.Group();
    head.position.y = 0.59;
    spine.add(head);

    this.faceTex = createAvatarFaceTexture(cfg.skinColor, cfg.eyeColor, cfg.gender, cfg.hairColor);
    const faceMat = new THREE.MeshStandardMaterial({
      map: this.faceTex,
      roughness: 0.55,
      metalness: 0.02
    });

    // Smooth sculpted ovoid head (SphereGeometry rotated so UV center u=0.5 faces +Z!)
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 20), faceMat);
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.scale.set(0.94, 1.04, 0.96);
    headMesh.castShadow = true;
    head.add(headMesh);

    // Ears
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), skinMat);
      ear.scale.set(0.55, 1.15, 0.75);
      ear.position.set(dir * 0.136, -0.008, -0.005);
      head.add(ear);
    }

    // Sculpted Hair
    const hairDynamic = this.buildHair(head, cfg.hairStyle, hairMat);

    // Arms (with upper arm + elbow/forearm + smooth hand)
    const isLongSleeve = cfg.topStyle === 'jaket' || cfg.topStyle === 'hoodie' || cfg.topStyle === 'kemeja';
    const buildArm = (dir: -1 | 1): [THREE.Group, THREE.Group] => {
      const upper = new THREE.Group();
      upper.position.set(dir * (shoulderHalf + 0.03), 0.355, 0);
      spine.add(upper);

      const upperR = isFemale ? 0.036 : 0.044;
      const sleeveLen = isLongSleeve ? 0.23 : 0.11;

      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(upperR * 1.16, sleeveLen, 6, 10),
        topMat
      );
      sleeve.position.y = -sleeveLen * 0.5 - 0.015;
      sleeve.castShadow = true;
      upper.add(sleeve);

      if (!isLongSleeve) {
        const bareUpper = new THREE.Mesh(
          new THREE.CapsuleGeometry(upperR, 0.14, 6, 10),
          skinMat
        );
        bareUpper.position.y = -0.17;
        upper.add(bareUpper);
      }

      const forearm = new THREE.Group();
      forearm.position.y = -0.26;
      upper.add(forearm);

      const lowerArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(upperR * (isLongSleeve ? 1.02 : 0.86), 0.2, 6, 10),
        isLongSleeve ? topMat : skinMat
      );
      lowerArm.position.y = -0.115;
      lowerArm.castShadow = true;
      forearm.add(lowerArm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(upperR * 0.92, 10, 8), skinMat);
      hand.scale.set(0.85, 1.15, 0.72);
      hand.position.y = -0.245;
      forearm.add(hand);

      return [upper, forearm];
    };

    const [leftArm, leftForearm] = buildArm(-1);
    const [rightArm, rightForearm] = buildArm(1);

    // Legs (with hip -> thigh -> knee/shin -> shoe)
    const isLongPants = cfg.topStyle !== 'dress' && cfg.bottomStyle === 'celana-panjang';
    const isShorts = cfg.topStyle !== 'dress' && cfg.bottomStyle === 'celana-pendek';

    const buildLeg = (dir: -1 | 1): [THREE.Group, THREE.Group] => {
      const leg = new THREE.Group();
      leg.position.set(dir * hipHalf, -0.05, 0);
      hips.add(leg);

      const thighTopR = isFemale ? 0.062 : 0.068;
      const kneeR = isFemale ? 0.044 : 0.05;

      if (isLongPants) {
        const thigh = new THREE.Mesh(
          new THREE.CylinderGeometry(thighTopR * 1.06, kneeR * 1.12, 0.4, 14),
          bottomMat
        );
        thigh.position.y = -0.2;
        thigh.castShadow = true;
        leg.add(thigh);
      } else if (isShorts) {
        const shortPart = new THREE.Mesh(
          new THREE.CylinderGeometry(thighTopR * 1.08, thighTopR * 0.98, 0.19, 14),
          bottomMat
        );
        shortPart.position.y = -0.095;
        shortPart.castShadow = true;
        leg.add(shortPart);

        const bareThigh = new THREE.Mesh(
          new THREE.CylinderGeometry(thighTopR * 0.92, kneeR, 0.24, 14),
          skinMat
        );
        bareThigh.position.y = -0.28;
        leg.add(bareThigh);
      } else {
        const bareThigh = new THREE.Mesh(
          new THREE.CylinderGeometry(thighTopR, kneeR, 0.4, 14),
          skinMat
        );
        bareThigh.position.y = -0.2;
        bareThigh.castShadow = true;
        leg.add(bareThigh);
      }

      const shin = new THREE.Group();
      shin.position.y = -0.4;
      leg.add(shin);

      const calfMat = isLongPants ? bottomMat : cfg.shoeStyle === 'boots' ? shoeMat : skinMat;
      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(
          kneeR * (isLongPants ? 1.12 : 0.98),
          kneeR * (isLongPants ? 0.98 : 0.72),
          0.38,
          14
        ),
        calfMat
      );
      calf.position.y = -0.19;
      calf.castShadow = true;
      shin.add(calf);

      // Stylish Footwear
      const footGroup = new THREE.Group();
      footGroup.position.set(0, -0.39, 0.032);
      shin.add(footGroup);

      if (cfg.shoeStyle === 'sneakers') {
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.032, 0.19), soleMat);
        sole.position.y = -0.025;
        footGroup.add(sole);
        const upperShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.09, 6, 10), shoeMat);
        upperShoe.rotation.x = Math.PI / 2;
        upperShoe.position.set(0, 0.008, 0.005);
        upperShoe.castShadow = true;
        footGroup.add(upperShoe);
      } else if (cfg.shoeStyle === 'boots') {
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.038, 0.195), shoeMat);
        sole.position.y = -0.022;
        footGroup.add(sole);
        const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.18, 12), shoeMat);
        bootShaft.position.set(0, 0.08, -0.032);
        footGroup.add(bootShaft);
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), shoeMat);
        toe.scale.set(0.95, 0.8, 1.45);
        toe.position.set(0, 0.005, 0.025);
        footGroup.add(toe);
      } else {
        const loafer = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.105, 6, 10), shoeMat);
        loafer.rotation.x = Math.PI / 2;
        loafer.scale.set(1.0, 0.78, 1.0);
        loafer.position.set(0, -0.01, 0.01);
        footGroup.add(loafer);
      }

      return [leg, shin];
    };

    const [leftLeg, leftShin] = buildLeg(-1);
    const [rightLeg, rightShin] = buildLeg(1);

    this.rig = {
      hips,
      spine,
      head,
      hairDynamic,
      leftArm,
      leftForearm,
      rightArm,
      rightForearm,
      leftLeg,
      leftShin,
      rightLeg,
      rightShin
    };
  }

  private buildHair(
    head: THREE.Group,
    style: AvatarConfig['hairStyle'],
    hairMat: THREE.Material
  ): THREE.Group | null {
    const hairGroup = new THREE.Group();
    head.add(hairGroup);

    // Smooth fitted crown dome tilted slightly backward so forehead & eyes are clearly visible!
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.153, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.50),
      hairMat
    );
    cap.position.set(0, 0.024, -0.022);
    cap.rotation.x = -0.36;
    cap.scale.set(0.98, 1.02, 1.0);
    cap.castShadow = true;
    hairGroup.add(cap);

    // Back occipital coverage (strictly behind head, never covering face)
    const backCap = new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 12), hairMat);
    backCap.position.set(0, -0.012, -0.052);
    backCap.scale.set(0.95, 0.92, 0.78);
    hairGroup.add(backCap);

    let dynamicGroup: THREE.Group | null = null;

    if (style === 'pendek') {
      // Side-swept stylish short fringe + sideburns
      for (let i = -2; i <= 2; i++) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 8), hairMat);
        tuft.position.set(i * 0.042, 0.095, 0.115 - Math.abs(i) * 0.014);
        tuft.rotation.x = Math.PI + 0.25;
        tuft.rotation.z = -0.28 + i * 0.06;
        hairGroup.add(tuft);
      }
    } else if (style === 'kpop') {
      // Iconic K-Pop parted curtain bangs + fluffy crown
      for (const dir of [-1, 1]) {
        const curtain = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.115, 6, 10), hairMat);
        curtain.position.set(dir * 0.072, 0.068, 0.108);
        curtain.rotation.z = dir * 0.42;
        curtain.rotation.x = -0.25;
        hairGroup.add(curtain);

        const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.1, 6, 8), hairMat);
        sideLock.position.set(dir * 0.132, -0.01, 0.035);
        sideLock.rotation.z = dir * 0.08;
        hairGroup.add(sideLock);
      }
      const volume = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), hairMat);
      volume.position.set(0, 0.055, -0.015);
      volume.scale.set(1.06, 0.82, 1.05);
      hairGroup.add(volume);
    } else if (style === 'panjang') {
      // Soft wispy bangs + silky long flowing back hair
      for (const dir of [-1, 1]) {
        const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.085, 6, 8), hairMat);
        bang.position.set(dir * 0.062, 0.088, 0.095);
        bang.rotation.z = dir * 0.42;
        bang.rotation.x = -0.25;
        bang.scale.set(1.2, 1.0, 0.55);
        hairGroup.add(bang);

        const cheekStrand = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.2, 6, 8), hairMat);
        cheekStrand.position.set(dir * 0.128, -0.075, 0.025);
        cheekStrand.scale.set(0.85, 1.0, 0.7);
        hairGroup.add(cheekStrand);
      }
      dynamicGroup = new THREE.Group();
      dynamicGroup.position.set(0, -0.02, -0.105);
      head.add(dynamicGroup);

      const longBack = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.46, 16), hairMat);
      longBack.position.y = -0.22;
      longBack.scale.set(1.08, 1, 0.56);
      longBack.castShadow = true;
      dynamicGroup.add(longBack);
    } else if (style === 'kuncir') {
      // Sleek front + soft bangs + high swaying ponytail
      for (const dir of [-1, 1]) {
        const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.085, 6, 8), hairMat);
        bang.position.set(dir * 0.06, 0.088, 0.096);
        bang.rotation.z = dir * 0.42;
        bang.rotation.x = -0.25;
        bang.scale.set(1.2, 1.0, 0.55);
        hairGroup.add(bang);
      }
      const tie = new THREE.Mesh(
        new THREE.TorusGeometry(0.042, 0.016, 8, 14),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 })
      );
      tie.position.set(0, 0.09, -0.155);
      tie.rotation.x = Math.PI * 0.35;
      hairGroup.add(tie);

      dynamicGroup = new THREE.Group();
      dynamicGroup.position.set(0, 0.09, -0.165);
      head.add(dynamicGroup);

      const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 8, 12), hairMat);
      pony.position.set(0, -0.14, -0.055);
      pony.rotation.x = 0.28;
      pony.castShadow = true;
      dynamicGroup.add(pony);
    } else if (style === 'bob') {
      // Chic chin-length rounded bob with soft layered bangs
      for (const dir of [-1, 1]) {
        const sideBob = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.16, 8, 10), hairMat);
        sideBob.position.set(dir * 0.128, -0.045, 0.01);
        sideBob.rotation.z = -dir * 0.12;
        sideBob.castShadow = true;
        hairGroup.add(sideBob);

        const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.085, 6, 8), hairMat);
        bang.position.set(dir * 0.052, 0.088, 0.112);
        bang.rotation.z = dir * 0.25;
        bang.rotation.x = -0.18;
        hairGroup.add(bang);
      }
      const centerBang = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.06, 6, 8), hairMat);
      centerBang.position.set(0, 0.095, 0.12);
      centerBang.rotation.x = -0.22;
      hairGroup.add(centerBang);

      const backBob = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.152, 0.22, 16), hairMat);
      backBob.position.set(0, -0.08, -0.075);
      backBob.scale.set(1.04, 1, 0.68);
      hairGroup.add(backBob);
    } else if (style === 'cepol') {
      // Cute twin buns + soft bangs
      for (const dir of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), hairMat);
        bun.position.set(dir * 0.125, 0.145, -0.04);
        bun.castShadow = true;
        hairGroup.add(bun);

        const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.12, 6, 8), hairMat);
        strand.position.set(dir * 0.11, 0.01, 0.085);
        hairGroup.add(strand);
      }
    }

    return dynamicGroup;
  }

  public update(dt: number): void {
    this.animTime += dt;

    // Update external VRM / GLB avatar if loaded
    if (this.externalAvatar) {
      this.externalAvatar.update(dt, this.currentAnim, this.animTime);
      return;
    }

    if (!this.rig) return;
    const r = this.rig;
    const t = this.animTime;
    const smooth = Math.min(1, dt * 12);
    const lerp = THREE.MathUtils.lerp;

    // Target pose values
    let hipY = 0.88;
    let hipRotX = 0;
    let hipRotY = 0;
    let spineRotX = 0;
    let spineRotZ = 0;
    let headRotX = 0;
    let headRotY = 0;
    let headRotZ = 0;

    let lArmX = 0;
    let lArmZ = 0.1;
    let lForeX = -0.12;
    let rArmX = 0;
    let rArmZ = -0.1;
    let rForeX = -0.12;

    let lLegX = 0;
    let lShinX = 0;
    let rLegX = 0;
    let rShinX = 0;

    switch (this.currentAnim) {
      case 'idle': {
        hipY = 0.88 + Math.sin(t * 2.2) * 0.012;
        spineRotZ = Math.sin(t * 1.1) * 0.022;
        headRotY = Math.sin(t * 0.7) * 0.08;
        headRotX = Math.sin(t * 1.4) * 0.03;
        lArmZ = 0.12 + Math.sin(t * 2.2) * 0.02;
        rArmZ = -0.12 - Math.sin(t * 2.2) * 0.02;
        break;
      }
      case 'walk': {
        const w = t * 7.8;
        hipY = 0.88 + Math.abs(Math.sin(w)) * 0.038;
        hipRotY = Math.sin(w) * 0.07;
        spineRotX = 0.06;
        lLegX = Math.sin(w) * 0.56;
        rLegX = -Math.sin(w) * 0.56;
        lShinX = Math.max(0, -Math.cos(w)) * 0.58;
        rShinX = Math.max(0, Math.cos(w)) * 0.58;
        lArmX = -Math.sin(w) * 0.45;
        rArmX = Math.sin(w) * 0.45;
        lForeX = -0.25;
        rForeX = -0.25;
        break;
      }
      case 'run': {
        const w = t * 12.2;
        hipY = 0.87 + Math.abs(Math.sin(w)) * 0.07;
        hipRotY = Math.sin(w) * 0.11;
        spineRotX = 0.18;
        lLegX = Math.sin(w) * 0.88;
        rLegX = -Math.sin(w) * 0.88;
        lShinX = Math.max(0.05, -Math.cos(w)) * 1.05;
        rShinX = Math.max(0.05, Math.cos(w)) * 1.05;
        lArmX = -Math.sin(w) * 0.85;
        rArmX = Math.sin(w) * 0.85;
        lForeX = -0.82;
        rForeX = -0.82;
        break;
      }
      case 'jump': {
        hipY = 0.9;
        spineRotX = 0.08;
        lArmX = -0.4;
        rArmX = -0.4;
        lArmZ = 0.45;
        rArmZ = -0.45;
        lLegX = -0.35;
        lShinX = 0.55;
        rLegX = 0.15;
        rShinX = 0.35;
        break;
      }
      case 'sit': {
        hipY = 0.56;
        spineRotX = -0.05;
        headRotY = Math.sin(t * 0.8) * 0.12;
        lLegX = -1.42;
        rLegX = -1.42;
        lShinX = 1.42;
        rShinX = 1.42;
        lArmX = -0.35;
        rArmX = -0.35;
        lForeX = -0.35;
        rForeX = -0.35;
        break;
      }
      case 'sit-chill': {
        // Duduk santai di tanah / rumput
        hipY = 0.24;
        spineRotX = -0.1;
        headRotY = Math.sin(t * 0.9) * 0.14;
        lLegX = -1.48;
        rLegX = -1.35;
        lShinX = 1.2;
        rShinX = 0.85;
        lArmX = 0.25;
        rArmX = 0.25;
        lArmZ = 0.28;
        rArmZ = -0.28;
        break;
      }
      case 'wave': {
        hipY = 0.88 + Math.sin(t * 3.0) * 0.016;
        spineRotZ = -0.06;
        headRotZ = 0.08;
        rArmX = -0.25;
        rArmZ = -2.55 + Math.sin(t * 9.5) * 0.25;
        rForeX = -0.45 + Math.sin(t * 9.5) * 0.22;
        lArmZ = 0.15;
        break;
      }
      case 'dance': {
        const b = t * 6.8;
        hipY = 0.86 + Math.abs(Math.sin(b)) * 0.08;
        hipRotY = Math.sin(b * 0.5) * 0.26;
        spineRotZ = Math.sin(b * 0.5) * 0.14;
        headRotZ = -Math.sin(b * 0.5) * 0.12;
        lArmX = -0.8 + Math.sin(b) * 0.55;
        rArmX = -0.8 - Math.sin(b) * 0.55;
        lArmZ = 0.75 + Math.cos(b) * 0.3;
        rArmZ = -0.75 - Math.cos(b) * 0.3;
        lForeX = -0.65;
        rForeX = -0.65;
        lLegX = Math.sin(b) * 0.35;
        rLegX = -Math.sin(b) * 0.35;
        lShinX = Math.max(0, -Math.sin(b)) * 0.45;
        rShinX = Math.max(0, Math.sin(b)) * 0.45;
        break;
      }
      case 'clap': {
        const c = t * 10.0;
        hipY = 0.88 + Math.abs(Math.sin(c * 0.5)) * 0.025;
        lArmX = -1.05;
        rArmX = -1.05;
        lArmZ = -0.32 + Math.abs(Math.sin(c)) * 0.26;
        rArmZ = 0.32 - Math.abs(Math.sin(c)) * 0.26;
        lForeX = -0.7;
        rForeX = -0.7;
        headRotX = Math.sin(c) * 0.05;
        break;
      }
    }

    r.hips.position.y = lerp(r.hips.position.y, hipY, smooth);
    r.hips.rotation.x = lerp(r.hips.rotation.x, hipRotX, smooth);
    r.hips.rotation.y = lerp(r.hips.rotation.y, hipRotY, smooth);
    r.spine.rotation.x = lerp(r.spine.rotation.x, spineRotX, smooth);
    r.spine.rotation.z = lerp(r.spine.rotation.z, spineRotZ, smooth);
    r.head.rotation.x = lerp(r.head.rotation.x, headRotX, smooth);
    r.head.rotation.y = lerp(r.head.rotation.y, headRotY, smooth);
    r.head.rotation.z = lerp(r.head.rotation.z, headRotZ, smooth);

    r.leftArm.rotation.x = lerp(r.leftArm.rotation.x, lArmX, smooth);
    r.leftArm.rotation.z = lerp(r.leftArm.rotation.z, lArmZ, smooth);
    r.leftForearm.rotation.x = lerp(r.leftForearm.rotation.x, lForeX, smooth);

    r.rightArm.rotation.x = lerp(r.rightArm.rotation.x, rArmX, smooth);
    r.rightArm.rotation.z = lerp(r.rightArm.rotation.z, rArmZ, smooth);
    r.rightForearm.rotation.x = lerp(r.rightForearm.rotation.x, rForeX, smooth);

    r.leftLeg.rotation.x = lerp(r.leftLeg.rotation.x, lLegX, smooth);
    r.leftShin.rotation.x = lerp(r.leftShin.rotation.x, lShinX, smooth);
    r.rightLeg.rotation.x = lerp(r.rightLeg.rotation.x, rLegX, smooth);
    r.rightShin.rotation.x = lerp(r.rightShin.rotation.x, rShinX, smooth);

    // Secondary dynamic hair sway (gives lively IMVU/anime feel!)
    if (r.hairDynamic) {
      const swayAmp =
        this.currentAnim === 'run' || this.currentAnim === 'dance'
          ? 0.24
          : this.currentAnim === 'walk'
            ? 0.12
            : 0.035;
      r.hairDynamic.rotation.x = lerp(
        r.hairDynamic.rotation.x,
        swayAmp * 0.8 + Math.sin(t * 5.2) * swayAmp * 0.4,
        smooth
      );
      r.hairDynamic.rotation.z = lerp(
        r.hairDynamic.rotation.z,
        Math.cos(t * 4.0) * swayAmp * 0.5,
        smooth
      );
    }
  }
}
