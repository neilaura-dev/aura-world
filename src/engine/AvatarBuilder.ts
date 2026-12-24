import * as THREE from 'three';
import { AnimState, AvatarConfig, VrmPresetId } from '../types';
import { VRM_PRESETS } from '../config/avatarPresets';
import {
  createAvatarFaceTexture,
  createContactShadowTexture,
  getAnimeToonGradient
} from './ProceduralTextures';
import { LoadedExternalAvatar, sharedAvatarLoader } from './AvatarLoader';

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

/**
 * Helper: Creates a soft luminous Anime Toon material.
 */
function createToonMat(color: THREE.ColorRepresentation, emissiveBoost = 0.08): THREE.MeshToonMaterial {
  const col = new THREE.Color(color);
  return new THREE.MeshToonMaterial({
    color: col,
    gradientMap: getAnimeToonGradient(),
    emissive: col.clone().multiplyScalar(emissiveBoost)
  });
}

/**
 * Sculpted Anime Head Geometry: smooth cranium with soft cheeks and delicate tapered anime chin.
 * Rotated internally so UV center u=0.5 faces +Z directly.
 */
function createAnimeHeadGeometry(isFemale: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.158, 32, 24);
  geo.rotateY(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Gently flatten back & widen cheeks slightly for cute anime proportions
    x *= isFemale ? 0.96 : 0.94;
    z *= 0.95;

    // Taper lower jaw into a smooth anime V-chin
    if (y < 0) {
      const t = Math.min(1, -y / 0.158);
      const jawTaper = 1 - t * t * (isFemale ? 0.34 : 0.28);
      x *= jawTaper;
      z *= 1 - t * t * 0.12;
      // Subtle forward delicate chin tip
      if (z > 0) {
        y -= t * (z / 0.158) * (isFemale ? 0.018 : 0.022);
      }
    }

    // Slightly flatter face front around eyes so anime eye texture stays crisp & unwarped
    if (z > 0.11 && y > -0.06 && y < 0.06) {
      z = 0.11 + (z - 0.11) * 0.78;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth curved, tapered anime hair strand/ribbon along a 3D CatmullRom path.
 * Produces genuine sculpted anime locks with pointed tips (never blocky/sausage tubes!).
 */
function createHairStrandGeometry(
  points: THREE.Vector3[],
  maxWidth: number,
  thickness: number,
  segments = 14
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);

  const positions: number[] = [];
  const indices: number[] = [];
  const ringVerts = 6; // smooth diamond-oval cross-section

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);

    // Smooth anime strand profile: gently widens from root, tapers to crisp pointed tip
    let profile: number;
    if (t < 0.15) {
      profile = THREE.MathUtils.lerp(0.55, 1.0, t / 0.15);
    } else {
      const k = (t - 0.15) / 0.85;
      profile = Math.pow(1 - k, 1.35);
    }
    const w = Math.max(0.001, maxWidth * profile);
    const th = Math.max(0.001, thickness * profile);

    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Orient width tangentially around head center so ribbon hugs the head surface cleanly
    const radial = new THREE.Vector3(pt.x, 0, pt.z);
    let side = new THREE.Vector3();
    let out = new THREE.Vector3();
    if (radial.lengthSq() > 0.0004) {
      out.copy(radial).normalize();
      side.crossVectors(frames.tangents[i], out).normalize();
      if (side.lengthSq() < 0.01) side.copy(N);
      out.crossVectors(side, frames.tangents[i]).normalize();
    } else {
      side.copy(N);
      out.copy(B);
    }

    for (let j = 0; j < ringVerts; j++) {
      const ang = (j / ringVerts) * Math.PI * 2;
      const cx = Math.cos(ang) * w;
      const cy = Math.sin(ang) * th;
      const vx = pt.x + side.x * cx + out.x * cy;
      const vy = pt.y + side.y * cx + out.y * cy;
      const vz = pt.z + side.z * cx + out.z * cy;
      positions.push(vx, vy, vz);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < ringVerts; j++) {
      const nextJ = (j + 1) % ringVerts;
      const a = i * ringVerts + j;
      const b = i * ringVerts + nextJ;
      const c = (i + 1) * ringVerts + nextJ;
      const d = (i + 1) * ringVerts + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth continuous LatheGeometry torso (waist -> chest -> shoulder base)
 * so there are zero detached spheres or harsh cylinder seams.
 */
function createSculptedTorsoGeometry(isFemale: boolean, isLoose: boolean): THREE.BufferGeometry {
  const b = isLoose ? 1.14 : 1.0;
  const pts: THREE.Vector2[] = isFemale
    ? [
        new THREE.Vector2(0.088 * b, 0.0),   // waist base
        new THREE.Vector2(0.084 * b, 0.06),  // slim anime waist
        new THREE.Vector2(0.098 * b, 0.14),  // ribcage
        new THREE.Vector2(0.116 * b, 0.23),  // soft natural chest
        new THREE.Vector2(0.114 * b, 0.30),  // upper chest
        new THREE.Vector2(0.102 * b, 0.355), // clavicle / shoulder slope
        new THREE.Vector2(0.048, 0.38)       // collar opening
      ]
    : [
        new THREE.Vector2(0.102 * b, 0.0),
        new THREE.Vector2(0.104 * b, 0.08),
        new THREE.Vector2(0.118 * b, 0.18),
        new THREE.Vector2(0.132 * b, 0.28),
        new THREE.Vector2(0.134 * b, 0.345),
        new THREE.Vector2(0.115 * b, 0.375),
        new THREE.Vector2(0.056, 0.39)
      ];

  const geo = new THREE.LatheGeometry(pts, 22);
  // Subtle natural front-to-back oval contour
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    x *= isFemale ? 1.12 : 1.18;
    z *= 0.78;
    // Gentle smooth feminine bust contour integrated directly into the torso mesh
    if (isFemale && z > 0 && y > 0.14 && y < 0.32 && !isLoose) {
      const yf = Math.sin(((y - 0.14) / 0.18) * Math.PI);
      const xf = Math.max(0, 1 - Math.abs(x) / 0.125);
      z += yf * xf * 0.028;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a pleated flared anime skirt / dress bottom with wavy hem folds.
 */
function createPleatedSkirtGeometry(
  topR: number,
  bottomR: number,
  height: number,
  pleats = 16
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topR, bottomR, height, 48, 6, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const t = 0.5 - y / height; // 0 at waist, 1 at hem
    if (t > 0.05) {
      const ang = Math.atan2(z, x);
      const pleatWave = Math.sin(ang * pleats) * 0.014 * t;
      const r = Math.hypot(x, z);
      if (r > 0.001) {
        const nr = r + pleatWave;
        x = (x / r) * nr;
        z = (z / r) * nr;
      }
    }
    x *= 1.08;
    z *= 0.92;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth contoured limb segment using LatheGeometry (natural anime leg/arm curve).
 */
function createTaperedLimbGeometry(
  rTop: number,
  rMid: number,
  rBot: number,
  length: number
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(rBot * 0.85, -length),
    new THREE.Vector2(rBot, -length * 0.92),
    new THREE.Vector2(rMid, -length * 0.48),
    new THREE.Vector2(rTop, -length * 0.08),
    new THREE.Vector2(rTop * 0.85, 0)
  ];
  return new THREE.LatheGeometry(pts, 14);
}

export class StylizedAvatar {
  public readonly root = new THREE.Group();
  private bodyContainer = new THREE.Group();
  private shadowDisc: THREE.Mesh;
  private rig: AvatarRig | null = null;
  private externalAvatar: LoadedExternalAvatar | null = null;
  private loadedPresetId: VrmPresetId | 'custom-file' | null = null;
  private loadSeq = 0;
  private currentConfig: AvatarConfig;
  private animTime = Math.random() * 10;
  private currentAnim: AnimState = 'idle';
  private faceTex: THREE.CanvasTexture | null = null;
  private onLoadStatus?: (loading: boolean, label: string, pct: number) => void;

  constructor(
    config: AvatarConfig,
    onLoadStatus?: (loading: boolean, label: string, pct: number) => void
  ) {
    this.currentConfig = { ...config };
    this.onLoadStatus = onLoadStatus;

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

    this.applyConfig(config);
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

  public setExternalAvatar(loaded: LoadedExternalAvatar | null, isCustomFile = true): void {
    this.loadSeq++;
    this.clearBodyContainer();
    this.externalAvatar = loaded;
    this.rig = null;
    if (loaded) {
      this.loadedPresetId = isCustomFile ? 'custom-file' : this.currentConfig.vrmPreset;
      this.bodyContainer.add(loaded.scene);
      loaded.applyTint(this.currentConfig);
    } else {
      this.loadedPresetId = null;
      this.rebuildProcedural(this.currentConfig);
    }
  }

  public hasExternalAvatar(): boolean {
    return this.externalAvatar !== null;
  }

  public applyConfig(config: AvatarConfig): void {
    this.currentConfig = { ...config };
    const presetId: VrmPresetId = config.vrmPreset || 'anime-cewek-1';

    // If user explicitly uploaded a custom local .vrm/.glb file, keep it unless they switch preset
    if (this.loadedPresetId === 'custom-file' && this.externalAvatar) {
      this.externalAvatar.applyTint(this.currentConfig);
      return;
    }

    if (presetId === 'procedural') {
      this.loadSeq++;
      this.externalAvatar = null;
      this.loadedPresetId = 'procedural';
      this.rebuildProcedural(config);
      this.onLoadStatus?.(false, '', 100);
      return;
    }

    // Already displaying this VRM preset — just update tint!
    if (this.loadedPresetId === presetId && this.externalAvatar) {
      this.externalAvatar.applyTint(this.currentConfig);
      return;
    }

    // Show lightweight procedural placeholder immediately while VRM downloads/parses
    if (!this.rig && !this.externalAvatar) {
      this.rebuildProcedural(config);
    }

    const preset = VRM_PRESETS.find((p) => p.id === presetId);
    if (!preset || !preset.url) return;

    const seq = ++this.loadSeq;
    this.onLoadStatus?.(true, `Memuat ${preset.label}...`, 5);

    sharedAvatarLoader
      .loadFromUrl(preset.url, preset.label, (pct) => {
        if (seq === this.loadSeq) {
          this.onLoadStatus?.(true, `Memuat ${preset.label}...`, pct);
        }
      })
      .then((loaded) => {
        if (seq !== this.loadSeq) {
          loaded.dispose();
          return;
        }
        this.clearBodyContainer();
        this.externalAvatar = loaded;
        this.rig = null;
        this.loadedPresetId = presetId;
        this.bodyContainer.add(loaded.scene);
        loaded.applyTint(this.currentConfig);
        this.onLoadStatus?.(false, preset.label, 100);
      })
      .catch((err) => {
        console.warn('[AuraWorld] Gagal memuat VRM:', preset.url, err);
        if (seq === this.loadSeq) {
          this.onLoadStatus?.(false, '', 0);
          if (!this.rig) this.rebuildProcedural(this.currentConfig);
        }
      });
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
    const skinMat = createToonMat(cfg.skinColor, 0.14);
    const hairMat = createToonMat(cfg.hairColor, 0.06);
    const topMat = createToonMat(cfg.topColor, 0.08);
    const innerShirtMat = createToonMat('#f8fafc', 0.1);
    const bottomMat = createToonMat(cfg.bottomColor, 0.08);
    const shoeMat = createToonMat(cfg.shoeColor, 0.08);
    const soleMat = createToonMat('#ffffff', 0.14);
    const sockMat = createToonMat('#f8fafc', 0.12);
    const accentRibbonMat = createToonMat(
      cfg.topColor === '#f472b6' ? '#38bdf8' : '#f472b6',
      0.12
    );

    const hipY = 0.85;
    const shoulderHalf = isFemale ? 0.148 : 0.178;
    const hipHalf = isFemale ? 0.076 : 0.08;

    // Root Hips Group
    const hips = new THREE.Group();
    hips.position.y = hipY;
    this.bodyContainer.add(hips);

    // Smooth Pelvis & Waistband
    const pelvisMat = cfg.topStyle === 'dress' ? topMat : bottomMat;
    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.092 : 0.106, isFemale ? 0.118 : 0.116, 0.15, 20),
      pelvisMat
    );
    pelvis.position.y = 0.0;
    pelvis.scale.set(1.12, 1, 0.84);
    pelvis.castShadow = true;
    hips.add(pelvis);

    const hipRound = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.116 : 0.114, 16, 12), pelvisMat);
    hipRound.position.y = -0.055;
    hipRound.scale.set(1.12, 0.65, 0.84);
    hips.add(hipRound);

    // Stylish Waist Belt / Ribbon Trim
    const beltMat = cfg.topStyle === 'dress' ? accentRibbonMat : createToonMat('#1e293b', 0.05);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.094 : 0.106, 0.013, 8, 22), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.12, 0.84, 1);
    belt.position.y = 0.068;
    hips.add(belt);

    // Pleated Dress or Skirt
    if (cfg.topStyle === 'dress') {
      const dressSkirt = new THREE.Mesh(
        createPleatedSkirtGeometry(0.105, 0.28, 0.45, 16),
        topMat
      );
      dressSkirt.position.y = -0.155;
      dressSkirt.castShadow = true;
      hips.add(dressSkirt);
    } else if (cfg.bottomStyle === 'rok') {
      const skirt = new THREE.Mesh(
        createPleatedSkirtGeometry(0.104, 0.245, 0.34, 18),
        bottomMat
      );
      skirt.position.y = -0.11;
      skirt.castShadow = true;
      hips.add(skirt);
    }

    // Spine / Sculpted Torso
    const spine = new THREE.Group();
    spine.position.y = 0.062;
    hips.add(spine);

    const isLooseTop = cfg.topStyle === 'hoodie' || cfg.topStyle === 'jaket';
    const torsoCoreMat = cfg.topStyle === 'jaket' ? innerShirtMat : topMat;
    const torso = new THREE.Mesh(createSculptedTorsoGeometry(isFemale, isLooseTop), torsoCoreMat);
    torso.castShadow = true;
    spine.add(torso);

    // Smooth Shoulder Cap Bridge
    const shoulderCap = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.044 : 0.052, shoulderHalf * 1.55, 8, 12),
      topMat
    );
    shoulderCap.rotation.z = Math.PI / 2;
    shoulderCap.position.y = 0.335;
    shoulderCap.scale.set(1, 0.92, 0.82);
    spine.add(shoulderCap);

    // Outfit Style Details
    if (cfg.topStyle === 'jaket') {
      // Open tailored streetwear jacket wrapping sides & back with crisp front lapels
      const jacketBody = new THREE.Mesh(
        new THREE.CylinderGeometry(
          isFemale ? 0.132 : 0.152,
          isFemale ? 0.112 : 0.125,
          0.38,
          20,
          1,
          false,
          Math.PI * 0.22,
          Math.PI * 1.56
        ),
        topMat
      );
      jacketBody.position.y = 0.185;
      jacketBody.scale.set(1.16, 1, 0.84);
      jacketBody.rotation.y = Math.PI;
      jacketBody.castShadow = true;
      spine.add(jacketBody);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.02, 8, 18), topMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.375, -0.005);
      spine.add(collar);
    } else if (cfg.topStyle === 'hoodie') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), topMat);
      hood.scale.set(1.12, 0.65, 0.96);
      hood.position.set(0, 0.375, -0.058);
      spine.add(hood);

      for (const dx of [-0.032, 0.032]) {
        const stringCord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 6), innerShirtMat);
        stringCord.position.set(dx, 0.3, 0.105);
        spine.add(stringCord);
      }
    } else if (cfg.topStyle === 'kemeja') {
      // Anime smart shirt collar + cute neck ribbon (cewek) or sleek tie (cowok)
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 18), innerShirtMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.372, 0.005);
      spine.add(collar);

      if (isFemale) {
        const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), accentRibbonMat);
        bowCenter.position.set(0, 0.34, 0.088);
        spine.add(bowCenter);
        for (const dir of [-1, 1]) {
          const wing = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 6), accentRibbonMat);
          wing.position.set(dir * 0.028, 0.335, 0.085);
          wing.rotation.z = dir * 1.25;
          spine.add(wing);
        }
      } else {
        const tie = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.19, 4), accentRibbonMat);
        tie.scale.set(1, 1, 0.28);
        tie.position.set(0, 0.24, 0.102);
        tie.rotation.z = Math.PI;
        spine.add(tie);
      }
    } else if (cfg.topStyle === 'kaos' || cfg.topStyle === 'dress') {
      // Clean neckline skin clavicle reveal
      const neckline = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.04, 14), skinMat);
      neckline.position.y = 0.375;
      spine.add(neckline);
    }

    // Graceful Slender Anime Neck
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.036 : 0.043, isFemale ? 0.042 : 0.049, 0.11, 14),
      skinMat
    );
    neck.position.y = 0.425;
    spine.add(neck);

    // Sculpted Anime Head + High-Res Luminous Face
    const head = new THREE.Group();
    head.position.y = 0.585;
    spine.add(head);

    this.faceTex = createAvatarFaceTexture(cfg.skinColor, cfg.eyeColor, cfg.gender, cfg.hairColor);
    const faceMat = new THREE.MeshToonMaterial({
      map: this.faceTex,
      gradientMap: getAnimeToonGradient(),
      emissive: new THREE.Color(cfg.skinColor).multiplyScalar(0.18)
    });

    const headMesh = new THREE.Mesh(createAnimeHeadGeometry(isFemale), faceMat);
    headMesh.castShadow = true;
    head.add(headMesh);

    // Delicate anime ears
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skinMat);
      ear.scale.set(0.45, 1.12, 0.72);
      ear.position.set(dir * 0.145, -0.012, -0.01);
      head.add(ear);
    }

    // Sculpted Anime Hair
    const hairDynamic = this.buildAnimeHair(head, cfg.hairStyle, hairMat, accentRibbonMat);

    // Arms (seamless shoulder sphere + sculpted tapered upper & lower arm + soft hand)
    const isLongSleeve =
      cfg.topStyle === 'jaket' || cfg.topStyle === 'hoodie' || cfg.topStyle === 'kemeja';

    const buildArm = (dir: -1 | 1): [THREE.Group, THREE.Group] => {
      const upper = new THREE.Group();
      upper.position.set(dir * (shoulderHalf + 0.015), 0.33, 0);
      spine.add(upper);

      const armR = isFemale ? 0.032 : 0.04;
      const sleeveR = armR * (isLooseTop ? 1.32 : 1.16);

      // Shoulder joint cap
      const joint = new THREE.Mesh(new THREE.SphereGeometry(sleeveR, 12, 10), topMat);
      upper.add(joint);

      if (isLongSleeve) {
        const upperSleeve = new THREE.Mesh(
          createTaperedLimbGeometry(sleeveR, sleeveR * 0.94, sleeveR * 0.86, 0.25),
          topMat
        );
        upperSleeve.castShadow = true;
        upper.add(upperSleeve);
      } else {
        const shortSleeve = new THREE.Mesh(
          createTaperedLimbGeometry(sleeveR, sleeveR * 0.96, sleeveR * 0.94, 0.11),
          topMat
        );
        shortSleeve.castShadow = true;
        upper.add(shortSleeve);

        const bareUpper = new THREE.Mesh(
          createTaperedLimbGeometry(armR, armR * 0.92, armR * 0.84, 0.25),
          skinMat
        );
        upper.add(bareUpper);
      }

      const forearm = new THREE.Group();
      forearm.position.y = -0.245;
      upper.add(forearm);

      const elbow = new THREE.Mesh(
        new THREE.SphereGeometry(isLongSleeve ? sleeveR * 0.84 : armR * 0.82, 10, 8),
        isLongSleeve ? topMat : skinMat
      );
      forearm.add(elbow);

      const lowerGeo = createTaperedLimbGeometry(
        isLongSleeve ? sleeveR * 0.86 : armR * 0.84,
        isLongSleeve ? sleeveR * 0.82 : armR * 0.76,
        isLongSleeve ? sleeveR * 0.72 : armR * 0.64,
        0.225
      );
      const lowerMesh = new THREE.Mesh(lowerGeo, isLongSleeve ? topMat : skinMat);
      lowerMesh.castShadow = true;
      forearm.add(lowerMesh);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(armR * 0.82, 10, 8), skinMat);
      hand.scale.set(0.75, 1.2, 0.62);
      hand.position.y = -0.245;
      forearm.add(hand);

      return [upper, forearm];
    };

    const [leftArm, leftForearm] = buildArm(-1);
    const [rightArm, rightForearm] = buildArm(1);

    // Legs (contoured anime thigh -> knee -> calf -> ankle socks + stylish shoes)
    const isLongPants = cfg.topStyle !== 'dress' && cfg.bottomStyle === 'celana-panjang';
    const isShorts = cfg.topStyle !== 'dress' && cfg.bottomStyle === 'celana-pendek';

    const buildLeg = (dir: -1 | 1): [THREE.Group, THREE.Group] => {
      const leg = new THREE.Group();
      leg.position.set(dir * hipHalf, -0.045, 0);
      hips.add(leg);

      const thighTop = isFemale ? 0.056 : 0.062;
      const thighMid = isFemale ? 0.049 : 0.055;
      const kneeR = isFemale ? 0.038 : 0.044;

      if (isLongPants) {
        const thigh = new THREE.Mesh(
          createTaperedLimbGeometry(thighTop * 1.08, thighMid * 1.06, kneeR * 1.12, 0.39),
          bottomMat
        );
        thigh.castShadow = true;
        leg.add(thigh);
      } else if (isShorts) {
        const shortLeg = new THREE.Mesh(
          createTaperedLimbGeometry(thighTop * 1.12, thighTop * 1.08, thighMid * 1.06, 0.17),
          bottomMat
        );
        shortLeg.castShadow = true;
        leg.add(shortLeg);

        const bareThigh = new THREE.Mesh(
          createTaperedLimbGeometry(thighTop * 0.96, thighMid, kneeR, 0.39),
          skinMat
        );
        leg.add(bareThigh);
      } else {
        const bareThigh = new THREE.Mesh(
          createTaperedLimbGeometry(thighTop, thighMid, kneeR, 0.39),
          skinMat
        );
        bareThigh.castShadow = true;
        leg.add(bareThigh);
      }

      const shin = new THREE.Group();
      shin.position.y = -0.385;
      leg.add(shin);

      // Smooth knee joint
      const kneeCap = new THREE.Mesh(
        new THREE.SphereGeometry(isLongPants ? kneeR * 1.08 : kneeR * 0.96, 10, 8),
        isLongPants ? bottomMat : skinMat
      );
      shin.add(kneeCap);

      const calfMat = isLongPants ? bottomMat : skinMat;
      const calf = new THREE.Mesh(
        createTaperedLimbGeometry(
          kneeR * (isLongPants ? 1.1 : 0.98),
          kneeR * (isLongPants ? 1.05 : 1.02),
          kneeR * (isLongPants ? 0.98 : 0.68),
          0.375
        ),
        calfMat
      );
      calf.castShadow = true;
      shin.add(calf);

      // Cute anime socks when showing legs (skirt / dress / shorts)
      if (!isLongPants && cfg.shoeStyle !== 'boots') {
        const sockH = cfg.bottomStyle === 'rok' || cfg.topStyle === 'dress' ? 0.18 : 0.1;
        const sock = new THREE.Mesh(
          new THREE.CylinderGeometry(kneeR * 0.88, kneeR * 0.72, sockH, 12),
          sockMat
        );
        sock.position.y = -0.375 + sockH * 0.5;
        shin.add(sock);
      }

      // Footwear
      const foot = new THREE.Group();
      foot.position.set(0, -0.385, 0.028);
      shin.add(foot);

      if (cfg.shoeStyle === 'sneakers') {
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.028, 0.185), soleMat);
        sole.position.y = -0.022;
        foot.add(sole);
        const upperShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.085, 6, 10), shoeMat);
        upperShoe.rotation.x = Math.PI / 2;
        upperShoe.position.set(0, 0.008, 0.004);
        upperShoe.castShadow = true;
        foot.add(upperShoe);
      } else if (cfg.shoeStyle === 'boots') {
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.032, 0.185), shoeMat);
        sole.position.y = -0.02;
        foot.add(sole);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(kneeR * 0.95, kneeR * 0.8, 0.22, 12), shoeMat);
        shaft.position.set(0, 0.095, -0.028);
        foot.add(shaft);
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), shoeMat);
        toe.scale.set(0.92, 0.78, 1.42);
        toe.position.set(0, 0.004, 0.025);
        foot.add(toe);
      } else {
        const loafer = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 6, 10), shoeMat);
        loafer.rotation.x = Math.PI / 2;
        loafer.scale.set(0.98, 0.76, 1.0);
        loafer.position.set(0, -0.01, 0.012);
        foot.add(loafer);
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

  private buildAnimeHair(
    head: THREE.Group,
    style: AvatarConfig['hairStyle'],
    hairMat: THREE.Material,
    ribbonMat: THREE.Material
  ): THREE.Group | null {
    const hairGroup = new THREE.Group();
    head.add(hairGroup);

    // Smooth Fitted Crown Dome (tilted back so forehead & eyes are NEVER covered!)
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.167, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    crown.position.set(0, 0.016, -0.02);
    crown.rotation.x = -0.34;
    crown.scale.set(0.99, 1.03, 1.0);
    crown.castShadow = true;
    hairGroup.add(crown);

    // Smooth occipital back skull coverage
    const backSkull = new THREE.Mesh(new THREE.SphereGeometry(0.156, 18, 14), hairMat);
    backSkull.position.set(0, -0.015, -0.048);
    backSkull.scale.set(0.96, 0.94, 0.82);
    hairGroup.add(backSkull);

    // Helper: add a curved anime hair lock with pointed tip
    const addStrand = (
      target: THREE.Group,
      pts: [number, number, number][],
      w: number,
      th: number
    ) => {
      const geo = createHairStrandGeometry(
        pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        w,
        th
      );
      const mesh = new THREE.Mesh(geo, hairMat);
      mesh.castShadow = true;
      target.add(mesh);
    };

    // Helper: Wispy Anime Front Bangs sweeping cleanly across the forehead ABOVE the eyes!
    const addWispyBangs = (parted: boolean) => {
      if (parted) {
        // Curtain / parted anime bangs (K-Pop / sleek style)
        for (const dir of [-1, 1]) {
          addStrand(
            hairGroup,
            [
              [dir * 0.012, 0.16, 0.06],
              [dir * 0.065, 0.125, 0.132],
              [dir * 0.115, 0.068, 0.135],
              [dir * 0.145, -0.015, 0.092]
            ],
            0.044,
            0.018
          );
          addStrand(
            hairGroup,
            [
              [dir * 0.025, 0.155, 0.07],
              [dir * 0.088, 0.105, 0.125],
              [dir * 0.138, 0.025, 0.102]
            ],
            0.032,
            0.015
          );
        }
      } else {
        // Layered wispy anime bangs across forehead with delicate gaps showing eyebrows!
        const bangDefs: [number, number, number, number][] = [
          [-0.085, -0.105, 0.045, 0.036],
          [-0.038, -0.048, 0.038, 0.034],
          [0.0, 0.006, 0.042, 0.036],
          [0.042, 0.052, 0.038, 0.034],
          [0.085, 0.105, 0.045, 0.036]
        ];
        for (const [xTop, xTip, yTip, w] of bangDefs) {
          const zMid = Math.sqrt(Math.max(0.01, 0.158 * 0.158 - xTop * xTop)) + 0.008;
          const zTip = Math.sqrt(Math.max(0.01, 0.155 * 0.155 - xTip * xTip)) + 0.006;
          addStrand(
            hairGroup,
            [
              [xTop * 0.7, 0.162, 0.055],
              [xTop, 0.115, zMid],
              [xTip, yTip, zTip]
            ],
            w,
            0.015
          );
        }
      }
    };

    // Helper: Cute Anime Face-Framing Cheek Locks (Hime / Side Strands)
    const addSideLocks = (lengthY: number) => {
      for (const dir of [-1, 1]) {
        addStrand(
          hairGroup,
          [
            [dir * 0.115, 0.12, 0.055],
            [dir * 0.162, 0.035, 0.068],
            [dir * 0.16, -0.065, 0.062],
            [dir * 0.142, lengthY, 0.048]
          ],
          0.034,
          0.016
        );
      }
    };

    let dynamicGroup: THREE.Group | null = null;

    if (style === 'pendek') {
      // Stylish layered anime short cut with soft swept spikes
      addWispyBangs(false);
      for (const dir of [-1, 1]) {
        addStrand(
          hairGroup,
          [
            [dir * 0.11, 0.11, 0.04],
            [dir * 0.162, 0.03, 0.045],
            [dir * 0.152, -0.065, 0.03]
          ],
          0.032,
          0.016
        );
      }
      // Layered nape strands
      for (let i = -2; i <= 2; i++) {
        const ang = Math.PI + i * 0.36;
        addStrand(
          hairGroup,
          [
            [Math.sin(ang) * 0.11, 0.11, Math.cos(ang) * 0.11],
            [Math.sin(ang) * 0.165, -0.02, Math.cos(ang) * 0.165],
            [Math.sin(ang) * 0.145, -0.145, Math.cos(ang) * 0.155]
          ],
          0.048,
          0.022
        );
      }
    } else if (style === 'kpop') {
      // Iconic K-Pop / Anime Wolf-cut with curtain bangs & soft layered back
      addWispyBangs(true);
      addSideLocks(-0.11);
      for (let i = -3; i <= 3; i++) {
        const ang = Math.PI + i * 0.32;
        addStrand(
          hairGroup,
          [
            [Math.sin(ang) * 0.12, 0.12, Math.cos(ang) * 0.12],
            [Math.sin(ang) * 0.175, -0.03, Math.cos(ang) * 0.175],
            [Math.sin(ang) * 0.165, -0.19, Math.cos(ang) * 0.17]
          ],
          0.046,
          0.022
        );
      }
    } else if (style === 'panjang') {
      // Silky Layered Long Anime Hair (wispy bangs + hime side locks + flowing multi-strand back!)
      addWispyBangs(false);
      addSideLocks(-0.22);

      dynamicGroup = new THREE.Group();
      dynamicGroup.position.set(0, 0.04, -0.06);
      head.add(dynamicGroup);

      for (let i = -4; i <= 4; i++) {
        const spread = i * 0.042;
        const curveZ = -0.095 + Math.abs(i) * 0.012;
        const len = -0.52 + Math.abs(i) * 0.025;
        addStrand(
          dynamicGroup,
          [
            [spread * 0.72, 0.08, -0.04],
            [spread * 1.15, -0.12, curveZ - 0.03],
            [spread * 1.28, -0.34, curveZ - 0.04],
            [spread * 1.12, len, curveZ - 0.01]
          ],
          0.052,
          0.024
        );
      }
    } else if (style === 'kuncir') {
      // Energetic High Anime Ponytail with ribbon tie + multi-strand swaying tail
      addWispyBangs(false);
      addSideLocks(-0.15);

      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.015, 8, 16), ribbonMat);
      tie.position.set(0, 0.095, -0.162);
      tie.rotation.x = Math.PI * 0.35;
      hairGroup.add(tie);

      dynamicGroup = new THREE.Group();
      dynamicGroup.position.set(0, 0.095, -0.168);
      head.add(dynamicGroup);

      const ponyAngles = [-0.45, -0.22, 0, 0.22, 0.45];
      for (const pa of ponyAngles) {
        addStrand(
          dynamicGroup,
          [
            [0, 0, 0],
            [pa * 0.14, 0.02, -0.09],
            [pa * 0.24, -0.16, -0.135],
            [pa * 0.18, -0.38, -0.095]
          ],
          0.048,
          0.024
        );
      }
    } else if (style === 'bob') {
      // Sleek Curved Anime Bob hugging the jawline
      addWispyBangs(false);
      for (let i = -4; i <= 4; i++) {
        const ang = Math.PI + i * 0.34;
        const x1 = Math.sin(ang) * 0.178;
        const z1 = Math.cos(ang) * 0.175;
        const x2 = Math.sin(ang) * 0.148;
        const z2 = Math.cos(ang) * 0.148;
        addStrand(
          hairGroup,
          [
            [Math.sin(ang) * 0.12, 0.12, Math.cos(ang) * 0.12],
            [x1, -0.02, z1],
            [x2, -0.165, z2]
          ],
          0.052,
          0.022
        );
      }
    } else if (style === 'cepol') {
      // Cute Anime Twin Odango Buns + Ribbons + Wispy Bangs & Cheek Locks
      addWispyBangs(false);
      addSideLocks(-0.16);

      for (const dir of [-1, 1]) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), hairMat);
        bun.position.set(dir * 0.135, 0.155, -0.045);
        bun.castShadow = true;
        hairGroup.add(bun);

        const bunRing = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 16), ribbonMat);
        bunRing.position.set(dir * 0.118, 0.132, -0.04);
        bunRing.rotation.y = dir * 0.5;
        bunRing.rotation.x = 0.8;
        hairGroup.add(bunRing);
      }
    }

    return dynamicGroup;
  }

  public update(dt: number): void {
    this.animTime += dt;

    if (this.externalAvatar) {
      this.externalAvatar.update(dt, this.currentAnim, this.animTime);
      return;
    }

    if (!this.rig) return;
    const r = this.rig;
    const t = this.animTime;
    const smooth = Math.min(1, dt * 12);
    const lerp = THREE.MathUtils.lerp;

    let hipY = 0.85;
    let hipRotX = 0;
    let hipRotY = 0;
    let spineRotX = 0;
    let spineRotZ = 0;
    let headRotX = 0;
    let headRotY = 0;
    let headRotZ = 0;

    let lArmX = 0;
    let lArmZ = 0.14;
    let lForeX = -0.14;
    let rArmX = 0;
    let rArmZ = -0.14;
    let rForeX = -0.14;

    let lLegX = 0;
    let lShinX = 0;
    let rLegX = 0;
    let rShinX = 0;

    switch (this.currentAnim) {
      case 'idle': {
        hipY = 0.85 + Math.sin(t * 2.2) * 0.012;
        spineRotZ = Math.sin(t * 1.1) * 0.025;
        headRotY = Math.sin(t * 0.7) * 0.08;
        headRotZ = Math.sin(t * 1.1) * 0.03;
        lArmZ = 0.14 + Math.sin(t * 2.2) * 0.02;
        rArmZ = -0.14 - Math.sin(t * 2.2) * 0.02;
        break;
      }
      case 'walk': {
        const w = t * 7.8;
        hipY = 0.85 + Math.abs(Math.sin(w)) * 0.036;
        hipRotY = Math.sin(w) * 0.07;
        spineRotX = 0.05;
        lLegX = Math.sin(w) * 0.54;
        rLegX = -Math.sin(w) * 0.54;
        lShinX = Math.max(0, -Math.cos(w)) * 0.55;
        rShinX = Math.max(0, Math.cos(w)) * 0.55;
        lArmX = -Math.sin(w) * 0.44;
        rArmX = Math.sin(w) * 0.44;
        lForeX = -0.24;
        rForeX = -0.24;
        break;
      }
      case 'run': {
        const w = t * 12.2;
        hipY = 0.84 + Math.abs(Math.sin(w)) * 0.068;
        hipRotY = Math.sin(w) * 0.1;
        spineRotX = 0.17;
        lLegX = Math.sin(w) * 0.86;
        rLegX = -Math.sin(w) * 0.86;
        lShinX = Math.max(0.05, -Math.cos(w)) * 1.02;
        rShinX = Math.max(0.05, Math.cos(w)) * 1.02;
        lArmX = -Math.sin(w) * 0.82;
        rArmX = Math.sin(w) * 0.82;
        lForeX = -0.8;
        rForeX = -0.8;
        break;
      }
      case 'jump': {
        hipY = 0.88;
        spineRotX = 0.08;
        lArmX = -0.4;
        rArmX = -0.4;
        lArmZ = 0.48;
        rArmZ = -0.48;
        lLegX = -0.35;
        lShinX = 0.55;
        rLegX = 0.15;
        rShinX = 0.35;
        break;
      }
      case 'sit': {
        hipY = 0.54;
        spineRotX = -0.04;
        headRotY = Math.sin(t * 0.8) * 0.12;
        lLegX = -1.42;
        rLegX = -1.42;
        lShinX = 1.42;
        rShinX = 1.42;
        lArmX = -0.32;
        rArmX = -0.32;
        lForeX = -0.34;
        rForeX = -0.34;
        break;
      }
      case 'sit-chill': {
        hipY = 0.24;
        spineRotX = -0.09;
        headRotY = Math.sin(t * 0.9) * 0.14;
        lLegX = -1.48;
        rLegX = -1.35;
        lShinX = 1.2;
        rShinX = 0.85;
        lArmX = 0.24;
        rArmX = 0.24;
        lArmZ = 0.28;
        rArmZ = -0.28;
        break;
      }
      case 'wave': {
        hipY = 0.85 + Math.sin(t * 3.0) * 0.015;
        spineRotZ = -0.05;
        headRotZ = 0.09;
        rArmX = -0.25;
        rArmZ = -2.5 + Math.sin(t * 9.5) * 0.24;
        rForeX = -0.45 + Math.sin(t * 9.5) * 0.22;
        lArmZ = 0.18;
        break;
      }
      case 'dance': {
        const b = t * 6.8;
        hipY = 0.83 + Math.abs(Math.sin(b)) * 0.075;
        hipRotY = Math.sin(b * 0.5) * 0.26;
        spineRotZ = Math.sin(b * 0.5) * 0.13;
        headRotZ = -Math.sin(b * 0.5) * 0.12;
        lArmX = -0.78 + Math.sin(b) * 0.55;
        rArmX = -0.78 - Math.sin(b) * 0.55;
        lArmZ = 0.72 + Math.cos(b) * 0.28;
        rArmZ = -0.72 - Math.cos(b) * 0.28;
        lForeX = -0.64;
        rForeX = -0.64;
        lLegX = Math.sin(b) * 0.34;
        rLegX = -Math.sin(b) * 0.34;
        lShinX = Math.max(0, -Math.sin(b)) * 0.44;
        rShinX = Math.max(0, Math.sin(b)) * 0.44;
        break;
      }
      case 'clap': {
        const c = t * 10.0;
        hipY = 0.85 + Math.abs(Math.sin(c * 0.5)) * 0.022;
        lArmX = -1.05;
        rArmX = -1.05;
        lArmZ = -0.32 + Math.abs(Math.sin(c)) * 0.26;
        rArmZ = 0.32 - Math.abs(Math.sin(c)) * 0.26;
        lForeX = -0.68;
        rForeX = -0.68;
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

    if (r.hairDynamic) {
      const swayAmp =
        this.currentAnim === 'run' || this.currentAnim === 'dance'
          ? 0.22
          : this.currentAnim === 'walk'
            ? 0.11
            : 0.03;
      r.hairDynamic.rotation.x = lerp(
        r.hairDynamic.rotation.x,
        swayAmp * 0.75 + Math.sin(t * 4.8) * swayAmp * 0.35,
        smooth
      );
      r.hairDynamic.rotation.z = lerp(
        r.hairDynamic.rotation.z,
        Math.cos(t * 3.6) * swayAmp * 0.45,
        smooth
      );
    }
  }
}
