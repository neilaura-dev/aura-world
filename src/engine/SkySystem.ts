import * as THREE from 'three';
import { TimeOverride } from '../types';

export interface SkyStateInfo {
  hourFloat: number;
  timeText: string;
  phaseLabel: string;
  nightFactor: number;
}

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPosition;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 topColor;
  uniform vec3 midColor;
  uniform vec3 bottomColor;
  varying vec3 vWorldPosition;
  void main() {
    float h = normalize(vWorldPosition).y;
    float t1 = smoothstep(-0.08, 0.25, h);
    float t2 = smoothstep(0.18, 0.85, h);
    vec3 col = mix(bottomColor, midColor, t1);
    col = mix(col, topColor, t2);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class SkySystem {
  private scene: THREE.Scene;
  private skyMat: THREE.ShaderMaterial;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private stars: THREE.Points;
  private starsMat: THREE.PointsMaterial;
  private fog: THREE.FogExp2;

  private utcOffsetHours = 7;
  private override: TimeOverride = 'auto';
  public currentInfo: SkyStateInfo = {
    hourFloat: 12,
    timeText: '12:00',
    phaseLabel: 'Siang',
    nightFactor: 0
  };

  constructor(scene: THREE.Scene, enableShadows: boolean) {
    this.scene = scene;

    // Gradient Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color('#2563eb') },
        midColor: { value: new THREE.Color('#7dd3fc') },
        bottomColor: { value: new THREE.Color('#e0f2fe') }
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), this.skyMat);
    scene.add(skyDome);

    // Subtle stars for night sky
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 125;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) + 8;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starsMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.35,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.stars = new THREE.Points(starGeo, this.starsMat);
    scene.add(this.stars);

    // Sun & Moon orbs
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    scene.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    scene.add(this.moonMesh);

    // Hemisphere + Directional light
    this.hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x475569, 0.9);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    this.sunLight.position.set(22, 34, 18);
    this.sunLight.castShadow = enableShadows;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    scene.add(this.sunLight);

    this.fog = new THREE.FogExp2(0xcfe8ff, 0.011);
    scene.fog = this.fog;

    this.update();
  }

  public setShadowsEnabled(enabled: boolean): void {
    this.sunLight.castShadow = enabled;
  }

  public setTimezoneOffset(utcOffsetHours: number): void {
    this.utcOffsetHours = utcOffsetHours;
    this.update();
  }

  public setTimeOverride(mode: TimeOverride): void {
    this.override = mode;
    this.update();
  }

  public getTimeOverride(): TimeOverride {
    return this.override;
  }

  private getEffectiveHour(): { hourFloat: number; timeText: string } {
    if (this.override === 'pagi') return { hourFloat: 7.5, timeText: '07:30' };
    if (this.override === 'siang') return { hourFloat: 13.0, timeText: '13:00' };
    if (this.override === 'senja') return { hourFloat: 17.6, timeText: '17:36' };
    if (this.override === 'malam') return { hourFloat: 21.0, timeText: '21:00' };

    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const localDate = new Date(utcMs + this.utcOffsetHours * 3600000);
    const h = localDate.getHours();
    const m = localDate.getMinutes();
    const hourFloat = h + m / 60;
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return { hourFloat, timeText: `${hh}:${mm}` };
  }

  public update(): SkyStateInfo {
    const { hourFloat, timeText } = this.getEffectiveHour();

    // Keyframe palettes across 24h
    const topColor = new THREE.Color();
    const midColor = new THREE.Color();
    const bottomColor = new THREE.Color();
    const fogColor = new THREE.Color();
    const lightColor = new THREE.Color();

    let nightFactor = 0;
    let phaseLabel = 'Siang';
    let lightIntensity = 1.3;
    let hemiIntensity = 0.85;

    if (hourFloat >= 5 && hourFloat < 7.5) {
      // Fajar -> Pagi
      const t = (hourFloat - 5) / 2.5;
      topColor.lerpColors(new THREE.Color('#1e293b'), new THREE.Color('#2563eb'), t);
      midColor.lerpColors(new THREE.Color('#f472b6'), new THREE.Color('#7dd3fc'), t);
      bottomColor.lerpColors(new THREE.Color('#fdba74'), new THREE.Color('#e0f2fe'), t);
      fogColor.lerpColors(new THREE.Color('#fda4af'), new THREE.Color('#cfe8ff'), t);
      lightColor.lerpColors(new THREE.Color('#fdba74'), new THREE.Color('#fffbeb'), t);
      nightFactor = THREE.MathUtils.lerp(0.85, 0.0, t);
      lightIntensity = THREE.MathUtils.lerp(0.65, 1.3, t);
      hemiIntensity = THREE.MathUtils.lerp(0.55, 0.88, t);
      phaseLabel = t < 0.45 ? 'Fajar' : 'Pagi';
    } else if (hourFloat >= 7.5 && hourFloat < 16.5) {
      // Siang cerah
      topColor.set('#2563eb');
      midColor.set('#7dd3fc');
      bottomColor.set('#e0f2fe');
      fogColor.set('#d8f0ff');
      lightColor.set('#fffdf5');
      nightFactor = 0;
      lightIntensity = 1.38;
      hemiIntensity = 0.9;
      phaseLabel = hourFloat < 11 ? 'Pagi' : hourFloat < 15 ? 'Siang' : 'Sore';
    } else if (hourFloat >= 16.5 && hourFloat < 19.2) {
      // Senja keemasan -> Petang
      const t = (hourFloat - 16.5) / 2.7;
      if (t < 0.55) {
        const k = t / 0.55;
        topColor.lerpColors(new THREE.Color('#2563eb'), new THREE.Color('#3b2868'), k);
        midColor.lerpColors(new THREE.Color('#7dd3fc'), new THREE.Color('#f97316'), k);
        bottomColor.lerpColors(new THREE.Color('#e0f2fe'), new THREE.Color('#fde047'), k);
        fogColor.lerpColors(new THREE.Color('#d8f0ff'), new THREE.Color('#fb923c'), k);
        lightColor.lerpColors(new THREE.Color('#fffdf5'), new THREE.Color('#fb923c'), k);
        nightFactor = THREE.MathUtils.lerp(0.0, 0.55, k);
        lightIntensity = THREE.MathUtils.lerp(1.35, 0.95, k);
        hemiIntensity = THREE.MathUtils.lerp(0.9, 0.65, k);
        phaseLabel = 'Senja';
      } else {
        const k = (t - 0.55) / 0.45;
        topColor.lerpColors(new THREE.Color('#3b2868'), new THREE.Color('#090d1f'), k);
        midColor.lerpColors(new THREE.Color('#f97316'), new THREE.Color('#1e294a'), k);
        bottomColor.lerpColors(new THREE.Color('#fde047'), new THREE.Color('#273558'), k);
        fogColor.lerpColors(new THREE.Color('#fb923c'), new THREE.Color('#151e36'), k);
        lightColor.lerpColors(new THREE.Color('#fb923c'), new THREE.Color('#93c5fd'), k);
        nightFactor = THREE.MathUtils.lerp(0.55, 1.0, k);
        lightIntensity = THREE.MathUtils.lerp(0.95, 0.52, k);
        hemiIntensity = THREE.MathUtils.lerp(0.65, 0.48, k);
        phaseLabel = 'Petang';
      }
    } else {
      // Malam estetik yang tetap cerah & nyaman dilihat di layar HP
      topColor.set('#0b132b');
      midColor.set('#1c2e54');
      bottomColor.set('#314975');
      fogColor.set('#1b2a4a');
      lightColor.set('#dbeafe');
      nightFactor = 1.0;
      lightIntensity = 0.88;
      hemiIntensity = 0.92;
      phaseLabel = 'Malam';
    }

    this.skyMat.uniforms.topColor.value.copy(topColor);
    this.skyMat.uniforms.midColor.value.copy(midColor);
    this.skyMat.uniforms.bottomColor.value.copy(bottomColor);

    this.fog.color.copy(fogColor);
    this.fog.density = THREE.MathUtils.lerp(0.008, 0.011, nightFactor);

    this.sunLight.color.copy(lightColor);
    this.sunLight.intensity = lightIntensity;
    this.hemiLight.intensity = hemiIntensity;
    this.hemiLight.color.lerpColors(new THREE.Color('#e0f2fe'), new THREE.Color('#93c5fd'), nightFactor);
    this.hemiLight.groundColor.lerpColors(new THREE.Color('#64748b'), new THREE.Color('#3b4c6b'), nightFactor);

    // Sun & Moon orbit
    const sunAngle = ((hourFloat - 6) / 12) * Math.PI;
    const sunR = 110;
    const sunY = Math.sin(sunAngle) * sunR;
    const sunX = Math.cos(sunAngle) * sunR * 0.85;
    const sunZ = -48;
    this.sunMesh.position.set(sunX, sunY, sunZ);
    this.sunMesh.visible = sunY > -10;

    const moonAngle = sunAngle + Math.PI;
    const moonY = Math.sin(moonAngle) * sunR;
    const moonX = Math.cos(moonAngle) * sunR * 0.85;
    this.moonMesh.position.set(moonX, moonY, -45);
    this.moonMesh.visible = moonY > -10;

    if (nightFactor < 0.7) {
      this.sunLight.position.set(
        THREE.MathUtils.clamp(sunX * 0.35, -35, 35),
        Math.max(14, sunY * 0.45),
        22
      );
    } else {
      this.sunLight.position.set(
        THREE.MathUtils.clamp(moonX * 0.35, -30, 30),
        Math.max(16, moonY * 0.45),
        18
      );
    }

    this.starsMat.opacity = Math.max(0, (nightFactor - 0.35) / 0.65) * 0.9;

    this.currentInfo = {
      hourFloat,
      timeText,
      phaseLabel,
      nightFactor
    };
    return this.currentInfo;
  }
}
