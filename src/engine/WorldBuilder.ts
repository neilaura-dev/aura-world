import * as THREE from 'three';
import { ColliderBox, RoomCity, SeatDef } from '../types';
import {
  createAwningStripeTexture,
  createCafeSignTexture,
  createCitySignTexture,
  createGrassTexture,
  createMarbleTexture,
  createPlazaTileTexture,
  createWoodDeckTexture
} from './ProceduralTextures';

export class WorldBuilder {
  public readonly group = new THREE.Group();
  public readonly seats: SeatDef[] = [];
  public readonly colliders: ColliderBox[] = [];
  public readonly worldRadius = 32;

  private lampEmissiveMats: THREE.MeshStandardMaterial[] = [];
  private lampPointLights: THREE.PointLight[] = [];
  private stringBulbMats: THREE.MeshStandardMaterial[] = [];
  private windowMat!: THREE.MeshStandardMaterial;
  private fountainWaterMat!: THREE.MeshStandardMaterial;
  private fountainDrops: THREE.Mesh[] = [];
  private fountainRipple!: THREE.Mesh;
  private citySignMesh!: THREE.Mesh;
  private citySignMat!: THREE.MeshStandardMaterial;

  constructor(initialCity: RoomCity) {
    this.buildGroundAndPlaza();
    this.buildFountain();
    this.buildCafeArea();
    this.buildCityMonument(initialCity);
    this.buildParkBenchesAndPaths();
    this.buildTreesAndFlowers();
    this.buildStreetLamps();
    this.buildPerimeterAndSkyline();
  }

  private buildGroundAndPlaza(): void {
    const grassTex = createGrassTexture();
    const plazaTex = createPlazaTileTexture();

    // Base Park Lawn
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(62, 48),
      new THREE.MeshStandardMaterial({
        map: grassTex,
        roughness: 0.92,
        metalness: 0.0
      })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.receiveShadow = true;
    this.group.add(lawn);

    // Main Central Stone Plaza (Circular Alun-Alun)
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(16.5, 16.8, 0.12, 48),
      new THREE.MeshStandardMaterial({
        map: plazaTex,
        roughness: 0.78,
        metalness: 0.05
      })
    );
    plaza.position.y = -0.02;
    plaza.receiveShadow = true;
    this.group.add(plaza);

    // Decorative Inner Accent Ring around Fountain
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 5.1, 48),
      new THREE.MeshStandardMaterial({
        color: 0xb9ae9e,
        roughness: 0.65
      })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.048;
    innerRing.receiveShadow = true;
    this.group.add(innerRing);

    // 4 Cardinal Stone Walkways
    const pathMat = new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.8
    });
    const nsPath = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 62), pathMat);
    nsPath.position.y = -0.01;
    nsPath.receiveShadow = true;
    this.group.add(nsPath);

    const ewPath = new THREE.Mesh(new THREE.BoxGeometry(62, 0.08, 5.2), pathMat);
    ewPath.position.y = -0.01;
    ewPath.receiveShadow = true;
    this.group.add(ewPath);
  }

  private buildFountain(): void {
    const fountainGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xe7e2d8,
      roughness: 0.62,
      metalness: 0.06
    });

    // Outer smooth sculpted basin
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.36, 14, 36), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.42;
    rim.castShadow = true;
    rim.receiveShadow = true;
    fountainGroup.add(rim);

    const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.55, 0.52, 32), stoneMat);
    basinWall.position.y = 0.24;
    basinWall.castShadow = true;
    basinWall.receiveShadow = true;
    fountainGroup.add(basinWall);

    // Glowing turquoise water pool
    this.fountainWaterMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.88
    });
    const waterPool = new THREE.Mesh(new THREE.CircleGeometry(3.05, 32), this.fountainWaterMat);
    waterPool.rotation.x = -Math.PI / 2;
    waterPool.position.y = 0.48;
    fountainGroup.add(waterPool);

    // Animated water ripple ring
    this.fountainRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 28),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
      })
    );
    this.fountainRipple.rotation.x = -Math.PI / 2;
    this.fountainRipple.position.y = 0.5;
    fountainGroup.add(this.fountainRipple);

    // Tiered center pedestal
    const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.82, 1.35, 20), stoneMat);
    ped1.position.y = 0.9;
    ped1.castShadow = true;
    fountainGroup.add(ped1);

    const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.72, 0.35, 24), stoneMat);
    bowl1.position.y = 1.6;
    bowl1.castShadow = true;
    fountainGroup.add(bowl1);

    const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.95, 16), stoneMat);
    ped2.position.y = 2.15;
    ped2.castShadow = true;
    fountainGroup.add(ped2);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), stoneMat);
    finial.position.y = 2.68;
    fountainGroup.add(finial);

    // Animated water arc drops
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85
    });
    const dropGeo = new THREE.SphereGeometry(0.085, 8, 8);
    for (let i = 0; i < 16; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.userData = {
        angle: (i / 16) * Math.PI * 2,
        phase: (i % 4) * 0.25
      };
      fountainGroup.add(drop);
      this.fountainDrops.push(drop);
    }

    this.group.add(fountainGroup);

    // Fountain collider
    this.colliders.push({ minX: -3.65, maxX: 3.65, minZ: -3.65, maxZ: 3.65 });
  }

  private buildCafeArea(): void {
    const cafeGroup = new THREE.Group();
    cafeGroup.position.set(15.5, 0, 0);

    const woodTex = createWoodDeckTexture();
    const awningTex = createAwningStripeTexture('#fffbeb', '#0284c7');
    const marbleTex = createMarbleTexture();
    const cafeSignTex = createCafeSignTexture();

    // Raised warm wooden terrace deck
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.14, 15.5),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 })
    );
    deck.position.set(0, 0.05, 0);
    deck.receiveShadow = true;
    cafeGroup.add(deck);

    // Café Building Structure (back half of terrace)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.2 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });

    const building = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.3, 12.6), wallMat);
    building.position.set(3.2, 2.25, 0);
    building.castShadow = true;
    building.receiveShadow = true;
    cafeGroup.add(building);

    // Sleek overhanging roof slab
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.32, 13.6), trimMat);
    roof.position.set(2.9, 4.5, 0);
    roof.castShadow = true;
    cafeGroup.add(roof);

    // Warm glass storefront windows
    this.windowMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.18,
      roughness: 0.15,
      metalness: 0.35
    });
    for (const wz of [-3.6, 0, 3.6]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 2.8), this.windowMat);
      win.position.set(0.58, 2.0, wz);
      cafeGroup.add(win);
    }

    // Striped Café Awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.12, 12.4),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.6 })
    );
    awning.position.set(-0.55, 3.35, 0);
    awning.rotation.z = 0.26;
    awning.castShadow = true;
    cafeGroup.add(awning);

    // Illuminated Café Signboard
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.35, 4.6),
      new THREE.MeshStandardMaterial({
        map: cafeSignTex,
        emissiveMap: cafeSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.65,
        roughness: 0.3
      })
    );
    signBoard.position.set(0.3, 5.25, 0);
    cafeGroup.add(signBoard);

    // Outdoor Counter Bar + Coffee Machine
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.08, 4.2), darkWoodMat);
    counter.position.set(0.05, 0.66, 0);
    counter.castShadow = true;
    counter.receiveShadow = true;
    cafeGroup.add(counter);

    const counterTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.08, 4.35),
      new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.25 })
    );
    counterTop.position.set(0.05, 1.22, 0);
    cafeGroup.add(counterTop);

    // Espresso machine detail
    const espresso = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.42, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.25 })
    );
    espresso.position.set(0.15, 1.46, -0.8);
    cafeGroup.add(espresso);

    // Pergola Posts + Warm String Lights across Terrace
    const postPositions = [
      [-4.9, -6.5],
      [-4.9, 0],
      [-4.9, 6.5]
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 10), trimMat);
      post.position.set(px, 1.9, pz);
      post.castShadow = true;
      cafeGroup.add(post);
    }

    // Glowing string light bulbs
    const bulbGeo = new THREE.SphereGeometry(0.09, 8, 8);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.4,
      roughness: 0.2
    });
    this.stringBulbMats.push(bulbMat);

    for (const zLine of [-5.8, -2.0, 2.0, 5.8]) {
      for (let s = 0; s <= 5; s++) {
        const t = s / 5;
        const bx = THREE.MathUtils.lerp(-4.8, 0.1, t);
        const sag = Math.sin(t * Math.PI) * 0.35;
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(bx, 3.55 - sag, zLine);
        cafeGroup.add(bulb);
      }
    }

    // Café warm terrace light (for evening/night cozy mood)
    const cafeLight = new THREE.PointLight(0xffb454, 0.0, 18, 1.6);
    cafeLight.position.set(-2.2, 3.3, 0);
    cafeGroup.add(cafeLight);
    this.lampPointLights.push(cafeLight);

    // 3 Round Marble Café Tables + Interactive Cushioned Chairs
    const tableZs = [-4.6, 0, 4.6];
    tableZs.forEach((tz, idx) => {
      const tx = -2.7;
      this.createCafeTableSet(cafeGroup, tx, tz, marbleTex, idx);
    });

    // 2 Plush Lounge Sofas at North & South edges of terrace (2 seats each!)
    this.createLoungeSofa(cafeGroup, -2.6, -6.7, 0, 'sofa-utara');
    this.createLoungeSofa(cafeGroup, -2.6, 6.7, Math.PI, 'sofa-selatan');

    this.group.add(cafeGroup);

    // Collider for café building & counter (walkable terrace stays open!)
    this.colliders.push({ minX: 15.1, maxX: 22.0, minZ: -7.0, maxZ: 7.0 });
  }

  private createCafeTableSet(
    parent: THREE.Group,
    localX: number,
    localZ: number,
    marbleTex: THREE.CanvasTexture,
    idx: number
  ): void {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 });
    const topMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.25 });

    // Table pedestal & round top
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.06, 16), legMat);
    base.position.set(localX, 0.15, localZ);
    parent.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 10), legMat);
    pole.position.set(localX, 0.52, localZ);
    parent.add(pole);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 20), topMat);
    top.position.set(localX, 0.88, localZ);
    top.castShadow = true;
    top.receiveShadow = true;
    parent.add(top);

    // Cute coffee cup on table
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    cup.position.set(localX + 0.16, 0.97, localZ - 0.1);
    parent.add(cup);

    // 2 Interactive Chairs facing the table
    const chairOffsets: [number, number, number, string][] = [
      [0, -1.08, 0, `Kursi Kafe ${idx * 2 + 1}`],
      [0, 1.08, Math.PI, `Kursi Kafe ${idx * 2 + 2}`]
    ];
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.65 });

    chairOffsets.forEach(([ox, oz, rotY, label], cIdx) => {
      const cx = localX + ox;
      const cz = localZ + oz;
      const chair = new THREE.Group();
      chair.position.set(cx, 0.12, cz);
      chair.rotation.y = rotY;

      const seatPad = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.09, 14), cushionMat);
      seatPad.position.y = 0.44;
      seatPad.castShadow = true;
      chair.add(seatPad);

      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.07), woodMat);
      back.position.set(0, 0.68, -0.22);
      back.castShadow = true;
      chair.add(back);

      for (const lx of [-0.17, 0.17]) {
        for (const lz of [-0.17, 0.17]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.44, 6), woodMat);
          leg.position.set(lx, 0.22, lz);
          chair.add(leg);
        }
      }

      parent.add(chair);

      // Register world-space interactive seat
      this.seats.push({
        id: `cafe-chair-${idx}-${cIdx}`,
        label,
        x: 15.5 + cx,
        y: 0.58,
        z: cz,
        rotY,
        kind: 'chair'
      });
    });
  }

  private createLoungeSofa(
    parent: THREE.Group,
    localX: number,
    localZ: number,
    rotY: number,
    idPrefix: string
  ): void {
    const sofa = new THREE.Group();
    sofa.position.set(localX, 0.12, localZ);
    sofa.rotation.y = rotY;

    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.8 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.6 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.34, 0.88), frameMat);
    base.position.y = 0.2;
    base.castShadow = true;
    sofa.add(base);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.78), fabricMat);
    cushion.position.set(0, 0.44, 0.03);
    cushion.castShadow = true;
    sofa.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.56, 0.22), fabricMat);
    backrest.position.set(0, 0.72, -0.32);
    backrest.castShadow = true;
    sofa.add(backrest);

    for (const ax of [-1.08, 1.08]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.86), fabricMat);
      arm.position.set(ax, 0.45, 0);
      sofa.add(arm);
    }

    // Throw pillows
    for (const px of [-0.72, 0.72]) {
      const pil = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), pillowMat);
      pil.scale.set(1.1, 0.9, 0.5);
      pil.position.set(px, 0.66, -0.15);
      sofa.add(pil);
    }

    parent.add(sofa);

    // 2 sitting spots on each sofa
    const forward = rotY === 0 ? 1 : -1;
    for (const [sIdx, sx] of [
      [0, -0.55],
      [1, 0.55]
    ] as [number, number][]) {
      this.seats.push({
        id: `${idPrefix}-${sIdx}`,
        label: 'Sofa Kafe Aura',
        x: 15.5 + localX + sx * forward,
        y: 0.58,
        z: localZ + 0.05 * forward,
        rotY,
        kind: 'sofa'
      });
    }
  }

  private buildCityMonument(city: RoomCity): void {
    const mon = new THREE.Group();
    mon.position.set(0, 0, -16.2);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.35 });

    // Sleek stepped plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.42, 2.2), stoneMat);
    plinth.position.y = 0.21;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    mon.add(plinth);

    // Dual modern pillars
    for (const px of [-3.6, 3.6]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.3, 14), metalMat);
      pillar.position.set(px, 2.35, 0);
      pillar.castShadow = true;
      mon.add(pillar);
    }

    // Signboard Housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.35, 0.34), metalMat);
    housing.position.set(0, 3.35, 0);
    housing.castShadow = true;
    mon.add(housing);

    // Dynamic City Sign Front Texture
    const signTex = createCitySignTexture(
      city.name,
      `${city.region} • ${city.country}`,
      city.accentColor
    );
    this.citySignMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.28
    });

    this.citySignMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 2.12), this.citySignMat);
    this.citySignMesh.position.set(0, 3.35, 0.185);
    mon.add(this.citySignMesh);

    // Back face too so players walking behind it see it
    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 2.12), this.citySignMat);
    backSign.position.set(0, 3.35, -0.185);
    backSign.rotation.y = Math.PI;
    mon.add(backSign);

    this.group.add(mon);
    this.colliders.push({ minX: -4.2, maxX: 4.2, minZ: -17.3, maxZ: -15.0 });
  }

  public setCity(city: RoomCity): void {
    const oldTex = this.citySignMat.map;
    const newTex = createCitySignTexture(
      city.name,
      `${city.region} • ${city.country}`,
      city.accentColor
    );
    this.citySignMat.map = newTex;
    this.citySignMat.emissiveMap = newTex;
    this.citySignMat.needsUpdate = true;
    if (oldTex) oldTex.dispose();
  }

  private buildParkBenchesAndPaths(): void {
    // 4 Scenic Park Benches around the plaza facing the fountain
    const benchConfigs: [number, number, number, string][] = [
      [-6.8, -6.8, Math.PI * 0.25, 'Bangku Taman Barat Laut'],
      [6.8, -6.8, -Math.PI * 0.25, 'Bangku Taman Timur Laut'],
      [-6.8, 6.8, Math.PI * 0.75, 'Bangku Taman Barat Daya'],
      [6.8, 6.8, -Math.PI * 0.75, 'Bangku Taman Tenggara'],
      [-13.5, 0, Math.PI * 0.5, 'Bangku Taman Barat']
    ];

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.72 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });

    benchConfigs.forEach(([bx, bz, rotY, label], i) => {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rotY;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.58), woodMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      seat.receiveShadow = true;
      bench.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.46, 0.08), woodMat);
      back.position.set(0, 0.78, -0.25);
      back.rotation.x = -0.14;
      back.castShadow = true;
      bench.add(back);

      for (const lx of [-0.85, 0.85]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.56), ironMat);
        frame.position.set(lx, 0.24, 0);
        bench.add(frame);
      }

      this.group.add(bench);

      // Register 2 sitting positions per bench
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      for (const [sIdx, sx] of [
        [0, -0.48],
        [1, 0.48]
      ] as [number, number][]) {
        const wx = bx + sx * cos + 0.05 * sin;
        const wz = bz - sx * sin + 0.05 * cos;
        this.seats.push({
          id: `bench-${i}-${sIdx}`,
          label,
          x: wx,
          y: 0.52,
          z: wz,
          rotY,
          kind: 'bench'
        });
      }
    });
  }

  private buildTreesAndFlowers(): void {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88 });
    const greenPalette = [0x3b8c52, 0x4ca362, 0x2f7545, 0x56b06b];
    const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.75 });

    const treePositions: [number, number, number, boolean][] = [
      [-14.5, -11.5, 1.15, false],
      [-18.5, -4.5, 1.0, true],
      [-17.5, 6.2, 1.25, false],
      [-12.5, 14.2, 1.05, true],
      [-5.5, 18.5, 1.15, false],
      [6.2, 18.2, 1.2, false],
      [12.5, 14.5, 1.0, true],
      [11.8, -14.8, 1.1, false],
      [-9.5, -18.5, 1.2, true],
      [22.5, -12.5, 1.15, false],
      [22.5, 12.5, 1.15, false],
      [-23.0, -14.0, 1.3, false],
      [-23.5, 14.5, 1.25, false]
    ];

    treePositions.forEach(([tx, tz, scale, isBlossom], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(scale);

      // Smooth tapered trunk
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.5, 10), trunkMat);
      trunk.position.y = 1.25;
      trunk.castShadow = true;
      tree.add(trunk);

      const leafMat = isBlossom
        ? blossomMat
        : new THREE.MeshStandardMaterial({
            color: greenPalette[idx % greenPalette.length],
            roughness: 0.8
          });

      // Organic multi-sphere stylized canopy
      const clusters: [number, number, number, number][] = [
        [0, 3.35, 0, 1.42],
        [-0.78, 2.85, 0.45, 1.02],
        [0.82, 2.9, -0.35, 1.05],
        [0.18, 2.95, 0.85, 0.92],
        [-0.35, 3.85, -0.25, 0.88]
      ];
      for (const [cx, cy, cz, r] of clusters) {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), leafMat);
        crown.position.set(cx, cy, cz);
        crown.castShadow = true;
        tree.add(crown);
      }

      this.group.add(tree);
      this.colliders.push({
        minX: tx - 0.55 * scale,
        maxX: tx + 0.55 * scale,
        minZ: tz - 0.55 * scale,
        maxZ: tz + 0.55 * scale
      });
    });

    // Decorative Flower Planters along plaza edge
    const planterStone = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x3f8f54, roughness: 0.85 });
    const flowerColors = [0xf472b6, 0xfbbf24, 0x38bdf8, 0xc084fc];

    const planterCoords: [number, number][] = [
      [-9.8, -11.5],
      [9.8, -11.5],
      [-9.8, 11.5],
      [9.8, 11.5],
      [-15.2, -3.5],
      [-15.2, 3.5]
    ];
    planterCoords.forEach(([px, pz], idx) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.8, 0.48, 14), planterStone);
      pot.position.set(px, 0.24, pz);
      pot.castShadow = true;
      this.group.add(pot);

      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), bushMat);
      bush.scale.set(1.1, 0.65, 1.1);
      bush.position.set(px, 0.62, pz);
      this.group.add(bush);

      const fMat = new THREE.MeshStandardMaterial({
        color: flowerColors[idx % flowerColors.length],
        roughness: 0.5
      });
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2;
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), fMat);
        blossom.position.set(px + Math.cos(ang) * 0.46, 0.92 + (f % 2) * 0.08, pz + Math.sin(ang) * 0.46);
        this.group.add(blossom);
      }
    });
  }

  private buildStreetLamps(): void {
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.6,
      roughness: 0.35
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff7d6,
      emissive: 0xffb74d,
      emissiveIntensity: 0.25,
      roughness: 0.2
    });
    this.lampEmissiveMats.push(bulbMat);

    const lampCoords: [number, number, boolean][] = [
      [-10.2, -4.2, true],
      [-10.2, 4.2, false],
      [8.2, -10.2, true],
      [-8.2, -10.2, false],
      [8.2, 10.2, false],
      [-8.2, 10.2, true],
      [-3.8, 15.2, false],
      [3.8, 15.2, false]
    ];

    for (const [lx, lz, hasLight] of lampCoords) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, 0, lz);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.55, 10), poleMat);
      base.position.y = 0.27;
      lamp.add(base);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 4.1, 10), poleMat);
      pole.position.y = 2.3;
      pole.castShadow = true;
      lamp.add(pole);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 10), poleMat);
      cap.position.y = 4.68;
      lamp.add(cap);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bulbMat);
      globe.position.y = 4.38;
      lamp.add(globe);

      // Keep PointLight count low (only 3-4 total in scene) for smooth mobile 60 FPS!
      if (hasLight) {
        const pl = new THREE.PointLight(0xffb74d, 0, 16, 1.7);
        pl.position.set(0, 4.2, 0);
        lamp.add(pl);
        this.lampPointLights.push(pl);
      }

      this.group.add(lamp);
    }
  }

  private buildPerimeterAndSkyline(): void {
    // Low ornamental park perimeter hedge/curb ring
    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(this.worldRadius + 1.4, 0.45, 8, 56),
      new THREE.MeshStandardMaterial({ color: 0x3b7a4b, roughness: 0.9 })
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.3;
    this.group.add(curb);

    // Subtle stylish distant city skyline buildings around the horizon
    const buildingMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.1
    });
    const litAccentMat = new THREE.MeshStandardMaterial({
      color: 0x3b4c6b,
      emissive: 0x1e3a5f,
      emissiveIntensity: 0.28,
      roughness: 0.75
    });

    const count = 24;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = 50 + (i % 3) * 6;
      const w = 4.5 + (i % 4) * 1.4;
      const d = 4.5 + ((i + 1) % 3) * 1.6;
      const h = 10 + ((i * 7) % 16);
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        i % 3 === 0 ? litAccentMat : buildingMat
      );
      b.position.set(Math.cos(ang) * dist, h / 2 - 0.5, Math.sin(ang) * dist);
      b.rotation.y = -ang;
      this.group.add(b);
    }
  }

  public update(elapsed: number, nightFactor: number): void {
    // Animate fountain water drops
    for (const drop of this.fountainDrops) {
      const { angle, phase } = drop.userData as { angle: number; phase: number };
      const t = (elapsed * 0.85 + phase) % 1;
      const r = 0.22 + t * 2.15;
      const y = 2.65 + Math.sin(t * Math.PI) * 1.05 - t * t * 2.15;
      drop.position.set(Math.cos(angle) * r, Math.max(0.5, y), Math.sin(angle) * r);
    }

    // Animate fountain ripple
    const ripT = (elapsed * 0.65) % 1;
    const s = 0.55 + ripT * 2.1;
    this.fountainRipple.scale.set(s, s, 1);
    (this.fountainRipple.material as THREE.MeshBasicMaterial).opacity = (1 - ripT) * 0.55;

    // Night illumination fade-in (streetlamps, café string lights, windows, fountain glow)
    const glow = THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.85);

    for (const mat of this.lampEmissiveMats) {
      mat.emissiveIntensity = THREE.MathUtils.lerp(0.12, 1.5, glow);
    }
    for (const mat of this.stringBulbMats) {
      mat.emissiveIntensity = THREE.MathUtils.lerp(0.15, 2.0, glow);
    }
    for (const pl of this.lampPointLights) {
      pl.intensity = THREE.MathUtils.lerp(0.0, 2.6, glow);
    }
    this.windowMat.emissiveIntensity = THREE.MathUtils.lerp(0.1, 1.15, glow);
    this.fountainWaterMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 0.72, glow);
    this.citySignMat.emissiveIntensity = THREE.MathUtils.lerp(0.35, 0.95, glow);
  }
}
