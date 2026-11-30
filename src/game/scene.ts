import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { BLOC_MAP, BLOCS, PROJECT_MAP } from "./data";
import { CHINA_BLUEPRINT_ARCS, CHINA_BLUEPRINT_MAP, CHINA_BLUEPRINT_SITES, CHINA_MACRO_ZONES } from "./china-blueprint";
import starCatalog from "./star-catalog.json";
import { totalStages } from "./simulation";
import {
  DetailedEarthAtmosphere, EARTH_GEODESY,
  createEllipsoidGeometry, setGeographicRadius,
} from "./earth-system";
import { setSolarDirectionEcliptic, solarDeclination, solarEclipticLongitude } from "./solar";
import { OPTIONAL_ASSETS } from "./optional-assets";
import { ProceduralGalaxy } from "./procedural-galaxy";
import type { BlocId, ChinaBlueprintId, GameSnapshot, Zone } from "./types";

const ZONE_POSITIONS: Record<Zone, THREE.Vector3> = {
  earth: new THREE.Vector3(-3.2, 0, 0),
  near: new THREE.Vector3(-3.2, 0.25, 0),
  lagrange: new THREE.Vector3(0.7, 0.2, -0.35),
  moon: new THREE.Vector3(5.5, 0.35, -1),
};

const EARTH_MOON_SYSTEM = {
  lunarInclinationDegrees: 5.145,
  earthObliquityDegrees: 23.44,
  nodalPrecessionYears: 18.6,
  siderealMonthDays: 27.321661,
  // Accelerated display time; the month / nodal-period ratio remains physical.
  lunarOrbitPeriodSeconds: 120,
} as const;

const LUNAR_INCLINATION = THREE.MathUtils.degToRad(EARTH_MOON_SYSTEM.lunarInclinationDegrees);
const EARTH_OBLIQUITY = THREE.MathUtils.degToRad(EARTH_MOON_SYSTEM.earthObliquityDegrees);
const MOON_ORBIT_RADIUS = ZONE_POSITIONS.earth.distanceTo(ZONE_POSITIONS.moon);
const INITIAL_MOON_OFFSET = ZONE_POSITIONS.moon.clone().sub(ZONE_POSITIONS.earth);
const INITIAL_ARGUMENT_OF_LATITUDE = Math.asin(THREE.MathUtils.clamp(
  INITIAL_MOON_OFFSET.y / (MOON_ORBIT_RADIUS * Math.sin(LUNAR_INCLINATION)), -1, 1,
));
const INITIAL_NODE_LONGITUDE = Math.atan2(INITIAL_MOON_OFFSET.z, INITIAL_MOON_OFFSET.x)
  + INITIAL_ARGUMENT_OF_LATITUDE;
const LUNAR_NODE_RATE = -Math.PI * 2 / (
  EARTH_MOON_SYSTEM.lunarOrbitPeriodSeconds
  * (EARTH_MOON_SYSTEM.nodalPrecessionYears * 365.25 / EARTH_MOON_SYSTEM.siderealMonthDays)
);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

function sampleLunarOrbit(timeSeconds: number, target: THREE.Vector3): THREE.Vector3 {
  const node = INITIAL_NODE_LONGITUDE + LUNAR_NODE_RATE * timeSeconds;
  const argument = INITIAL_ARGUMENT_OF_LATITUDE
    + timeSeconds * Math.PI * 2 / EARTH_MOON_SYSTEM.lunarOrbitPeriodSeconds;
  const cosNode = Math.cos(node), sinNode = Math.sin(node);
  const cosArgument = Math.cos(argument), sinArgument = Math.sin(argument);
  const along = cosArgument * MOON_ORBIT_RADIUS;
  const across = sinArgument * MOON_ORBIT_RADIUS;
  return target.set(
    cosNode * along + sinNode * across * Math.cos(LUNAR_INCLINATION),
    across * Math.sin(LUNAR_INCLINATION),
    sinNode * along - cosNode * across * Math.cos(LUNAR_INCLINATION),
  );
}

function lunarOrbitNormal(timeSeconds: number, target: THREE.Vector3): THREE.Vector3 {
  const node = INITIAL_NODE_LONGITUDE + LUNAR_NODE_RATE * timeSeconds;
  return target.set(
    -Math.sin(node) * Math.sin(LUNAR_INCLINATION),
    Math.cos(LUNAR_INCLINATION),
    Math.cos(node) * Math.sin(LUNAR_INCLINATION),
  ).normalize();
}

const TSMC_GEOGRAPHY = {
  longitude: 121.013111,
  latitude: 24.773583,
  surfaceRadius: 2.3545,
  // Seven times the previous closest-view footprint; the closest-view size stays unchanged.
  initialFootprint: 0.018 / 5 * 7,
  maximumShrink: 7,
  shrinkStartDistance: 5.55,
  shrinkEndDistance: 2.85,
  hoverAltitude: 0.12,
  landingStartDistance: 4,
  landingEndDistance: 2.385,
} as const;

const CAMERA_MOTION = {
  baseRotateSpeed: 1,
  basePanSpeed: 1,
  minimumFactor: 0.2,
  slowdownStartDistance: 9.5,
  slowdownEndDistance: 2.385,
} as const;

const CHANGE_MAPPING = {
  orbitRadius: 1.28,
  orbitCount: 4,
  durationSeconds: 64,
  scanWidth: 0.24,
} as const;

const NOISE_GLSL = `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i+vec3(1,0,0)), f.x),
                 mix(hash31(i+vec3(0,1,0)), hash31(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash31(i+vec3(0,0,1)), hash31(i+vec3(1,0,1)), f.x),
                 mix(hash31(i+vec3(0,1,1)), hash31(i+vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float value = 0.0, amp = 0.5;
  for (int i=0; i<5; i++) { value += amp * noise3(p); p = p * 2.03 + 11.7; amp *= 0.5; }
  return value;
}`;

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starColorFromBv(bv: number): [number, number, number] {
  // Ballesteros' B–V temperature estimate, followed by a blackbody RGB approximation.
  const temperature = THREE.MathUtils.clamp(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), 1800, 40000);
  const t = temperature / 100;
  const red = t <= 66 ? 255 : 329.6987 * Math.pow(t - 60, -0.1332);
  const green = t <= 66 ? 99.4708 * Math.log(t) - 161.1196 : 288.1222 * Math.pow(t - 60, -0.0755);
  const blue = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177 * Math.log(t - 10) - 305.0448;
  const rgb = [red, green, blue].map((channel) => THREE.MathUtils.clamp(channel / 255, 0, 1));
  const peak = Math.max(...rgb);
  // Stellar hues remain slightly desaturated, as they appear to the naked eye.
  return rgb.map((channel) => channel / peak * 0.88 + 0.12) as [number, number, number];
}

function createMoonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(canvas.width, canvas.height);
  const random = mulberry32(90210);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = 142 + Math.floor(random() * 38);
    image.data[i] = grain; image.data[i + 1] = grain + 1; image.data[i + 2] = grain + 3; image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  for (let i = 0; i < 420; i++) {
    const x = random() * canvas.width, y = random() * canvas.height;
    const radius = 0.8 + Math.pow(random(), 3) * 14;
    const gradient = ctx.createRadialGradient(x - radius * 0.2, y - radius * 0.2, radius * 0.1, x, y, radius);
    gradient.addColorStop(0, "rgba(78,81,87,.48)");
    gradient.addColorStop(0.65, "rgba(105,107,112,.28)");
    gradient.addColorStop(0.82, "rgba(196,197,193,.36)");
    gradient.addColorStop(1, "rgba(150,150,150,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

function makeOrbit(radius: number, color: number, opacity: number, tilt = 0): THREE.LineLoop {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 160; i++) {
    const angle = (i / 160) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * tilt, Math.sin(angle) * radius));
  }
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  );
  return line;
}

function makeLabel(title: string, subtitle: string, zone: Zone, onSelect: (zone: Zone) => void): CSS2DObject {
  const element = document.createElement("button");
  element.className = `planet-label planet-label--${zone}`;
  element.innerHTML = `<span>${title}</span><small>${subtitle}</small>`;
  element.setAttribute("aria-label", `聚焦${title}`);
  element.addEventListener("click", (event) => { event.stopPropagation(); onSelect(zone); });
  return new CSS2DObject(element);
}

interface Pulse { mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; life: number }
interface AssetModule { createAsset: (namespace: typeof import("three"), options?: { upAxis?: string }) => Promise<THREE.Group> }
interface CountryVectorEntry {
  countries: string[];
  fillOffset: number;
  fillVertices: number;
  triangles: number;
}
interface CountryVectorManifest {
  version: number;
  blocs: Record<BlocId, CountryVectorEntry>;
  taiwan: {
    fillOffset: number; fillVertices: number; triangles: number;
  };
}

export class OrbitalScene {
  private renderer: THREE.WebGLRenderer;
  private labelRenderer: CSS2DRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private earth = new THREE.Group();
  private globe?: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private legacyGlobeGeometry?: THREE.SphereGeometry;
  private detailedGlobeGeometry?: THREE.SphereGeometry;
  private detailedAtmosphere?: DetailedEarthAtmosphere;
  private detailedEarthEnabled = false;
  private satelliteTextureEnabled = false;
  private detailedTexturesRequested = false;
  private earthDataLabel?: CSS2DObject;
  private taiwanOverlay?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private countryFills = new Map<BlocId, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();
  private countryVectorReady = false;
  private countryVectorFailed = false;
  private countryTriangles = 0;
  private countryCount = 0;
  private countryFillOpacity: Record<BlocId, number> = { china: 0, eu: 0, usa: 0, russia: 0 };
  private blocPixels?: Uint8ClampedArray;
  private blocImageWidth = 0;
  private blocImageHeight = 0;
  private taiwanPixels?: Uint8ClampedArray;
  private taiwanImageWidth = 0;
  private taiwanImageHeight = 0;
  private taiwanEnabled = false;
  private lastTaiwanFocused = false;
  private chinaBlueprintGroup = new THREE.Group();
  private chinaBlueprintVisible = false;
  private lastFocusedBlueprintSite: ChinaBlueprintId | null = null;
  private chinaBlueprintLabels: { label: CSS2DObject; localNormal: THREE.Vector3; id?: ChinaBlueprintId }[] = [];
  private chinaBlueprintBeacons = new Map<ChinaBlueprintId, {
    ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
    core: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
    baseScale: number;
    deployed: boolean;
    focused: boolean;
  }>();
  private blueprintWorldNormal = new THREE.Vector3();
  private blueprintWorldPos = new THREE.Vector3();
  private tsmcAnchor = new THREE.Group();
  private tsmcSurfaceNormal = new THREE.Vector3();
  private tsmcSurfacePoint = new THREE.Vector3();
  private tsmcFactoryWorld = new THREE.Vector3();
  private tsmcScreenUp = new THREE.Vector3();
  private tsmcLabel?: CSS2DObject;
  private factoryVisibility = 0;
  private factoryBaseScale: number = TSMC_GEOGRAPHY.initialFootprint / 145;
  private factoryScale: number = this.factoryBaseScale;
  private factoryShrink = 1;
  private factoryAltitude: number = TSMC_GEOGRAPHY.hoverAltitude;
  private factoryLanding = 0;
  private factoryModelMinY = 0;
  private tsmcModelReady = false;
  private tsmcModelFailed = false;
  private tsmcModelMeshes = 0;
  private tsmcModelTriangles = 0;
  private earthTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -EARTH_OBLIQUITY);
  private sunDirection = new THREE.Vector3(0.65, 0.35, 0.68).normalize();
  private solarYear = 2012;
  private solarDayOfYear = 0;
  private solarDeclinationDegrees = -23.44;
  private earthSpinAngle = 0;
  private spinQuaternion = new THREE.Quaternion();
  private lastBloc: BlocId | null = null;
  private lastSelectionRequired = false;
  private moon = new THREE.Group();
  private moonOrbitLine?: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private earthMoonRoute?: THREE.Line<THREE.BufferGeometry, THREE.LineDashedMaterial>;
  private lunarMotionTime = 0;
  private lunarOrbitNormal = new THREE.Vector3();
  private tidalLockMatrix = new THREE.Matrix4();
  private tidalLockX = new THREE.Vector3();
  private tidalLockY = new THREE.Vector3();
  private tidalLockZ = new THREE.Vector3();
  private lunarOrbitOffset = new THREE.Vector3();
  private previousMoonPosition = ZONE_POSITIONS.moon.clone();
  private moonFrameDelta = new THREE.Vector3();
  private lagrange = new THREE.Group();
  private satelliteAnchors: THREE.Group[] = [];
  private changeSatelliteAnchor = new THREE.Group();
  private changeOrbit?: THREE.Line;
  private changeScanSquare = new THREE.Group();
  private changeRays: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = [];
  private changeMoonMesh?: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  private changeMoonBase?: THREE.CanvasTexture;
  private changeMoonCanvas?: HTMLCanvasElement;
  private changeMoonTexture?: THREE.CanvasTexture;
  private changeMoonImage?: HTMLImageElement;
  private changeMoonTexturePromise?: Promise<void>;
  private changeMoonTextureReady = false;
  private changeMoonLastDraw = -1;
  private changeModelReady = false;
  private changeMappingActive = false;
  private changeMappingCompleted = false;
  private changeMappingProgress = 0;
  private changeMappingReported = 0;
  private changeNearDirection = new THREE.Vector3();
  private changeScanNormal = new THREE.Vector3();
  private changePlaneNormal = new THREE.Vector3(0, 0, 1);
  private changeScanTangent = new THREE.Vector3();
  private changeScanAcross = new THREE.Vector3();
  private changePostCompleteTime = 0;
  private rocketAnchor = new THREE.Group();
  private stationAnchor = new THREE.Group();
  private pickables: THREE.Object3D[] = [];
  private pulses: Pulse[] = [];
  private focusZone: Zone | null = null;
  private focusCamera = new THREE.Vector3();
  private focusTarget = new THREE.Vector3();
  private trackedBloc: BlocId | null = null;
  private trackedDistance = 8.43;
  private trackedCenter = new THREE.Vector3();
  private cameraMotionFactor = 1;
  private cameraOrbitDistance = 0;
  private temp = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerStart = new THREE.Vector2();
  private lastStages = 0;
  private lastZone: Zone = "earth";
  private elapsed = 0;
  private fps = 60;
  private updateCost = 0;
  private weatherCost = 0;
  private renderCost = 0;
  private lowQuality = false;
  private lowFpsTime = 0;
  private highFpsTime = 0;
  private stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private milkyWay: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private earthDetail = 0;
  private earthDetailTarget = 0;
  private disposed = false;
  private envTarget?: THREE.WebGLRenderTarget;
  private proceduralGalaxy: ProceduralGalaxy;
  private galaxyMode = false;
  private galaxyCameraPosition = new THREE.Vector3();
  private galaxyCameraTarget = new THREE.Vector3();
  private galaxyMinDistance = 2.385;
  private galaxyMaxDistance = 30;

  constructor(
    private canvas: HTMLCanvasElement,
    private onSelect: (zone: Zone) => void,
    private onBlocSelect: (bloc: BlocId) => void,
    private onTaiwanSelect: () => void,
    private onTsmcSelect: () => void,
    private onLunarMappingProgress: (progress: number) => void,
    private onBlueprintSiteSelect?: (siteId: ChinaBlueprintId) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmrem.dispose();
    this.scene.background = new THREE.Color(0x02060c);
    this.camera = new THREE.PerspectiveCamera(44, 1, 0.005, 180);
    this.camera.position.set(1.5, 6.3, 17.8);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0.6, 0.1, -0.2);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    // At the closest level the viewport spans roughly 50 statute miles at the surface.
    this.controls.minDistance = 2.385;
    this.controls.maxDistance = 30;
    this.controls.maxPolarAngle = Math.PI * 0.82;
    this.controls.addEventListener("start", () => {
      this.focusZone = null;
      this.trackedBloc = null;
    });
    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.className = "label-layer";
    canvas.parentElement?.appendChild(this.labelRenderer.domElement);
    this.milkyWay = this.createMilkyWay();
    this.scene.add(this.milkyWay);
    this.stars = this.createStars();
    this.scene.add(this.stars);
    this.proceduralGalaxy = new ProceduralGalaxy(window.matchMedia("(pointer: coarse)").matches, this.renderer);
    this.scene.add(this.proceduralGalaxy.group);
    this.proceduralGalaxy.resize(window.innerHeight, this.camera.fov);
    this.addLighting();
    this.addWorld();
    this.addEvents();
    this.resize();
    this.loadAssets();
    this.loadBlocGeography();
  }

  private createMilkyWay(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
    const use8k = import.meta.env.VITE_PUBLIC_WEB !== "1" && this.renderer.capabilities.maxTextureSize >= 8192 && !window.matchMedia("(pointer: coarse)").matches;
    const skyTexture = use8k ? "milky-way-j2000-8k.jpg" : "milky-way-j2000.jpg";
    const skyMap = new THREE.TextureLoader().load(new URL(`${import.meta.env.BASE_URL}textures/${skyTexture}`, window.location.href).href);
    skyMap.colorSpace = THREE.SRGBColorSpace;
    skyMap.wrapS = THREE.RepeatWrapping;
    skyMap.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const material = new THREE.ShaderMaterial({
      uniforms: { uSkyMap: { value: skyMap }, uVisibility: { value: 0 } },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      vertexShader: `varying vec3 vSkyDirection;
        void main() {
          vSkyDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `uniform sampler2D uSkyMap; uniform float uVisibility; varying vec3 vSkyDirection;
        void main() {
          vec3 direction = normalize(vSkyDirection);
          float rightAscension = atan(-direction.z, direction.x);
          if (rightAscension < 0.0) rightAscension += 6.28318530718;
          float declination = asin(clamp(direction.y, -1.0, 1.0));
          // NASA SVS plate carrée: RA 0h at the center, RA increasing to the left.
          vec2 skyUv = vec2(fract(0.5 - rightAscension / 6.28318530718), 0.5 + declination / 3.14159265359);
          vec3 sky = texture2D(uSkyMap, skyUv).rgb;
          float luminance = dot(sky, vec3(0.2126, 0.7152, 0.0722));
          // sRGB textures are decoded to linear light when sampled. These linear-light
          // thresholds lift the diffuse galactic band without lifting the dark sky floor.
          float structure = mix(0.035, 1.55, smoothstep(0.002, 0.065, luminance));
          gl_FragColor = vec4(sky * structure, uVisibility * 0.88);
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(61.5, 72, 48), material);
    sky.frustumCulled = false;
    sky.renderOrder = 0;
    return sky;
  }

  private createStars(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const catalog = starCatalog.stars;
    const count = catalog.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const radius = 62;
    catalog.forEach(([rightAscension, declination, magnitude, bv], index) => {
      // J2000 equatorial coordinates: RA is stored in hours, declination in degrees.
      const ra = rightAscension * Math.PI / 12;
      const dec = THREE.MathUtils.degToRad(declination);
      const cosDec = Math.cos(dec);
      positions[index * 3] = Math.cos(ra) * cosDec * radius;
      positions[index * 3 + 1] = Math.sin(dec) * radius;
      positions[index * 3 + 2] = -Math.sin(ra) * cosDec * radius;
      colors.set(starColorFromBv(bv), index * 3);
      sizes[index] = THREE.MathUtils.clamp(3.8 - (magnitude + 1.45) * 0.34, 0.9, 3.8);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("starColor", new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute("starSize", new THREE.BufferAttribute(sizes, 1));
    geometry.computeBoundingSphere();
    const material = new THREE.ShaderMaterial({
      uniforms: { uVisibility: { value: 0 }, uPixelRatio: { value: this.renderer.getPixelRatio() } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      vertexShader: `
        attribute vec3 starColor; attribute float starSize;
        uniform float uVisibility; uniform float uPixelRatio;
        varying vec3 vStarColor; varying float vStrength;
        void main() {
          vStarColor = starColor;
          vStrength = (0.3 + starSize * 0.24) * (0.035 + 0.965 * uVisibility);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = starSize * uPixelRatio * (0.82 + uVisibility * 0.28);
        }`,
      fragmentShader: `
        varying vec3 vStarColor; varying float vStrength;
        void main() {
          float distanceToCenter = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (distanceToCenter > 1.0) discard;
          float core = exp(-distanceToCenter * distanceToCenter * 5.5);
          float halo = (1.0 - smoothstep(0.05, 1.0, distanceToCenter)) * 0.38;
          float alpha = min(1.0, (core + halo) * vStrength);
          gl_FragColor = vec4(vStarColor * (0.8 + core * 0.5), alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const stars = new THREE.Points(geometry, material);
    stars.frustumCulled = false;
    stars.renderOrder = 1;
    return stars;
  }

  private addLighting(): void {
    const sun = new THREE.DirectionalLight(0xfff2db, 2.45);
    sun.position.set(9, 6, 10);
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight(0x6f9fc9, 0x06101c, 0.72));
    const fill = new THREE.DirectionalLight(0x2d68a2, 0.65);
    fill.position.set(-8, -2, -6);
    this.scene.add(fill);
  }

  private addWorld(): void {
    this.earth.position.copy(ZONE_POSITIONS.earth);
    this.moon.position.copy(ZONE_POSITIONS.moon);
    this.lagrange.position.copy(ZONE_POSITIONS.lagrange);
    this.scene.add(this.earth, this.moon, this.lagrange);
    sampleLunarOrbit(0, this.lunarOrbitOffset);
    this.moon.position.copy(this.earth.position).add(this.lunarOrbitOffset);
    ZONE_POSITIONS.moon.copy(this.moon.position);
    this.previousMoonPosition.copy(this.moon.position);
    lunarOrbitNormal(0, this.lunarOrbitNormal);

    const landTexture = this.renderer.capabilities.maxTextureSize >= 8192 && !window.matchMedia("(pointer: coarse)").matches
      ? "earth-land-mask.png" : "earth-land-mask-4k.png";
    const landMap = new THREE.TextureLoader().load(new URL(`${import.meta.env.BASE_URL}textures/${landTexture}`, window.location.href).href);
    landMap.colorSpace = THREE.NoColorSpace;
    landMap.wrapS = THREE.RepeatWrapping;
    landMap.magFilter = THREE.LinearFilter;
    landMap.minFilter = THREE.LinearMipmapLinearFilter;
    landMap.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const blocMapUrl = new URL(`${import.meta.env.BASE_URL}textures/earth-bloc-masks.png`, window.location.href).href;
    const blocMap = new THREE.TextureLoader().load(blocMapUrl);
    blocMap.colorSpace = THREE.NoColorSpace;
    blocMap.wrapS = THREE.RepeatWrapping;
    blocMap.magFilter = THREE.NearestFilter;
    blocMap.minFilter = THREE.NearestFilter;
    blocMap.generateMipmaps = false;
    const taiwanMap = new THREE.TextureLoader().load(new URL(`${import.meta.env.BASE_URL}textures/taiwan-mask.png`, window.location.href).href);
    taiwanMap.colorSpace = THREE.NoColorSpace;
    taiwanMap.magFilter = THREE.NearestFilter;
    taiwanMap.minFilter = THREE.NearestFilter;
    taiwanMap.generateMipmaps = false;
    const mobileEarth = window.matchMedia("(pointer: coarse)").matches;
    const earthMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.65, 0.35, 0.68).normalize() },
        uLandMap: { value: landMap }, uBlocMap: { value: blocMap }, uTaiwanMap: { value: taiwanMap },
        uFocusBloc: { value: -1 }, uShowBlocs: { value: 0 }, uTaiwanFocus: { value: 0 },
        uVectorDetail: { value: 1 }, uRasterPolitical: { value: 1 }, uRasterTaiwan: { value: 1 },
        uDetailed: { value: 0 }, uSatelliteTexture: { value: 0 }, uNaturalMap: { value: new THREE.Texture() },
      },
      vertexShader: `varying vec2 vUv; varying vec3 vPos; varying vec3 vNormalW; varying vec3 vWorld;
        void main(){ vUv=uv; vPos=position; vNormalW=normalize(mat3(modelMatrix)*normal); vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.); }`,
      fragmentShader: `${NOISE_GLSL}
        uniform float uTime; uniform vec3 uSun; uniform sampler2D uLandMap; uniform sampler2D uBlocMap; uniform sampler2D uTaiwanMap;
        uniform float uFocusBloc; uniform float uShowBlocs; uniform float uTaiwanFocus; uniform float uVectorDetail; uniform float uRasterPolitical; uniform float uRasterTaiwan;
        uniform float uDetailed; uniform float uSatelliteTexture; uniform sampler2D uNaturalMap;
        varying vec2 vUv; varying vec3 vPos; varying vec3 vNormalW; varying vec3 vWorld;
        vec3 baseTerrain(vec3 p,float land,float latitude){
          float continental=fbm(p*2.65+vec3(4.2,1.7,8.3));
          float dry=fbm(p*13.0+3.0);
          vec3 ocean=mix(vec3(.006,.035,.085),vec3(.01,.145,.245),smoothstep(.42,.55,continental));
          vec3 green=mix(vec3(.08,.20,.10),vec3(.32,.31,.14),smoothstep(.45,.72,dry+latitude*.25));
          vec3 ground=mix(green,vec3(.46,.40,.28),smoothstep(.55,.8,dry));
          return mix(ocean,ground,land);
        }
        void main(){
          vec3 p=normalize(vPos);
          float landSample=texture2D(uLandMap,vUv).r;
          float landFootprint=max(fwidth(landSample)*1.4*(1.-uVectorDetail*.995),.00012);
          float land=smoothstep(.5-landFootprint*.55,.5+landFootprint*.55,landSample);
          float latitude=abs(p.y);
          vec3 color=vec3(0.);
          if(uSatelliteTexture<.5)color=baseTerrain(p,land,latitude);
          vec3 antarcticSurface=vec3(0.);
          if(uSatelliteTexture>.5){
            vec3 natural=texture2D(uNaturalMap,vUv).rgb;
            // Real satellite imagery always remains the base. NDVI and duplicate
            // grading stay removed; no high-resolution atlas code remains.
            float naturalValid=smoothstep(.025,.12,max(natural.r,max(natural.g,natural.b)));
            if(naturalValid<.999)natural=mix(baseTerrain(p,land,latitude),natural,naturalValid);
            antarcticSurface=natural;
            vec3 seasonal=natural;
            // Sub-texel relief is intentionally procedural, not represented as new
            // observations. Two attenuated scales suppress shimmer while orbiting.
            if(uVectorDetail>.01&&land>.001){
              float pixelFootprint=length(fwidth(p));
              float detailFade=smoothstep(.08,.82,uVectorDetail)*land;
              float mediumFade=1.-smoothstep(.35,1.15,pixelFootprint*2300.);
              float fineFade=1.-smoothstep(.35,1.15,pixelFootprint*8700.);
              float terrainMedium=(noise3(p*2300.+vec3(17.2,3.1,9.4))-.5)*mediumFade;
              float terrainFine=(noise3(p*8700.+vec3(1.7,31.2,5.3))-.5)*fineFade;
              seasonal*=1.+(terrainMedium*.115+terrainFine*.055)*detailFade;
            }
            vec3 physicalOcean=vec3(.005,.045,.105);
            // Far ocean keeps its controlled physical colour. Where real Sentinel
            // pixels exist, coasts, inland seas, lakes and rivers use those same
            // observations on both sides of the land mask, without a painted rim.
            float oceanLuma=dot(natural,vec3(.2126,.7152,.0722));
            physicalOcean*=.98+.04*smoothstep(.01,.30,oceanLuma);
            float polarSeaIce=(1.-land)*smoothstep(.84,.94,latitude)*smoothstep(.46,.76,oceanLuma);
            vec3 satelliteOcean=mix(physicalOcean,natural,polarSeaIce*.88);
            color=mix(satelliteOcean,seasonal,land);
          }
          float ndl=dot(normalize(vNormalW),uSun); float day=smoothstep(-.18,.22,ndl);
          float detailedCityGate=1.-smoothstep(-.08,.10,ndl);
          // Both terms use the later-term night-light treatment: lights fade in
          // beyond the terminator instead of remaining visible on the day side.
          float cityGate=detailedCityGate;
          float ice=0.; float cities=0.;
          if(uSatelliteTexture<.5||cityGate>.001){
            ice=smoothstep(.84,.96,latitude+noise3(p*18.)*.035);
            // Satellite Earth already carries observed snow/ice; the legacy mask
            // is evaluated only for the fallback or for night-light gating.
            float iceOverlay=ice*(1.-uSatelliteTexture);
            color=mix(color,vec3(.68,.8,.86),iceOverlay);
            if(cityGate>.001)cities=step(.965,noise3(p*130.))*land*(1.-ice)*cityGate;
          }
          float cityStrength=.75;
          vec3 night=vec3(.004,.012,.026)+cities*vec3(1.,.58,.18)*cityStrength;
          // Antarctica otherwise remains invisible during the southern polar
          // night. A restrained snow/ice ambient reflection reveals the continent
          // without enabling cities or changing the terminator anywhere else.
          float antarcticLand=smoothstep(.80,.94,-p.y)*land*uSatelliteTexture;
          vec3 antarcticNight=antarcticSurface*vec3(.14,.17,.21)+vec3(.006,.014,.028);
          night=mix(night,antarcticNight,antarcticLand*.72);
          color=mix(night,color,day);
          vec3 viewDir=normalize(cameraPosition-vWorld); vec3 halfDir=normalize(uSun+viewDir);
          float spec=pow(max(dot(normalize(vNormalW),halfDir),0.),170.)*(1.-land)*day;
          color+=vec3(.5,.72,.8)*spec*.32;
          float rim=pow(1.-max(dot(viewDir,normalize(vNormalW)),0.),3.); color+=vec3(.02,.16,.28)*rim;
          float blocId=floor(texture2D(uBlocMap,vUv).r*4.+.5);
          vec3 political=vec3(0.);
          if(blocId>.5&&blocId<1.5) political=vec3(.9,.55,.2);
          else if(blocId>1.5&&blocId<2.5) political=vec3(.58,.36,.75);
          else if(blocId>2.5&&blocId<3.5) political=vec3(.2,.8,.67);
          else if(blocId>3.5) political=vec3(.24,.48,.9);
          float mappedFocus=0.;
          if(uFocusBloc<.5) mappedFocus=1.;
          else if(uFocusBloc<1.5) mappedFocus=4.;
          else if(uFocusBloc<2.5) mappedFocus=3.;
          else if(uFocusBloc<3.5) mappedFocus=2.;
          float isFocused=(1.-step(.25,abs(blocId-mappedFocus)))*step(-.5,uFocusBloc);
          float politicalVisibility=uShowBlocs*(1.-uVectorDetail)*uRasterPolitical;
          color=mix(color,political,step(.5,blocId)*politicalVisibility*.2);
          color=mix(color,political*1.35,step(.5,blocId)*politicalVisibility*isFocused*.42);
          float taiwan=texture2D(uTaiwanMap,vUv).r*uTaiwanFocus*uRasterTaiwan;
          color=mix(color,vec3(.12,.55,1.35),taiwan*.25);
          color+=vec3(.08,.32,.8)*taiwan*.08;
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(2.35, 128, 96), earthMaterial);
    this.globe = globe;
    this.legacyGlobeGeometry = globe.geometry;
    this.detailedGlobeGeometry = createEllipsoidGeometry();
    globe.name = "earth-globe"; globe.userData.zone = "earth";
    // Spin is applied in local Y first, then tilted 23.44° from the ecliptic normal.
    globe.quaternion.copy(this.earthTilt);
    this.earth.add(globe); this.pickables.push(globe);

    const taiwanOverlay = new THREE.Mesh(new THREE.SphereGeometry(2.405, 96, 64), new THREE.MeshBasicMaterial({
      color: 0x1688ff, alphaMap: taiwanMap, transparent: true, opacity: 0,
      depthWrite: false, toneMapped: false,
    }));
    taiwanOverlay.visible = false;
    taiwanOverlay.renderOrder = 5;
    globe.add(taiwanOverlay);
    this.taiwanOverlay = taiwanOverlay;

    this.detailedAtmosphere = new DetailedEarthAtmosphere(this.earthTilt, mobileEarth);
    this.earth.add(this.detailedAtmosphere.group);

    const earthOrbit = makeOrbit(3.15, 0x4ec7cb, 0.28, 0.16);
    this.earth.add(earthOrbit);
    const outerOrbit = makeOrbit(3.85, 0x4ec7cb, 0.12, -0.25);
    this.earth.add(outerOrbit);
    const earthLabel = makeLabel("地球", "EARTH · 内政与科研", "earth", this.onSelect);
    this.earthDataLabel = earthLabel;
    earthLabel.position.set(0, 2.95, 0); this.earth.add(earthLabel);
    this.createTsmcFactory();
    globe.add(this.tsmcAnchor);
    this.createChinaBlueprintOverlay();
    globe.add(this.chinaBlueprintGroup);

    const moonTexture = createMoonTexture();
    const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(0.82, 64, 48), new THREE.MeshStandardMaterial({ color: 0xb8bcc0, map: moonTexture, bumpMap: moonTexture, bumpScale: 0.055, roughness: 0.96, metalness: 0 }));
    moonMesh.userData.zone = "moon";
    // SphereGeometry samples the center of the GLD100 map (lunar longitude 0°) at local +X.
    // updateTidalLock() points this near-side meridian exactly at Earth's center every frame.
    this.moon.add(moonMesh); this.pickables.push(moonMesh);
    this.changeMoonMesh = moonMesh;
    this.changeMoonBase = moonTexture;
    this.createChangeMission();
    this.moon.add(makeOrbit(1.25, 0xa4b7c9, 0.18, 0.12));
    const moonLabel = makeLabel("月球", "MOON · 勘探与登月", "moon", this.onSelect);
    moonLabel.position.set(0, 1.35, 0); this.moon.add(moonLabel);
    const moonOrbitPoints: THREE.Vector3[] = [];
    for (let i = 0; i < 256; i++) moonOrbitPoints.push(new THREE.Vector3());
    this.moonOrbitLine = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(moonOrbitPoints),
      new THREE.LineBasicMaterial({ color: 0x8eaab8, transparent: true, opacity: 0.3, depthWrite: false }),
    );
    this.moonOrbitLine.name = "earth-centered-lunar-orbit";
    this.moonOrbitLine.visible = false;
    this.moonOrbitLine.frustumCulled = false;
    this.scene.add(this.moonOrbitLine);
    this.updateMoonOrbitLine();
    this.updateTidalLock();

    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: 0x91f1df, emissive: 0x2ab9a7, emissiveIntensity: 1.4, roughness: 0.3 }));
    marker.userData.zone = "lagrange"; this.lagrange.add(marker); this.pickables.push(marker);
    const l1Ring = makeOrbit(0.46, 0x80e8d7, 0.45); l1Ring.rotation.x = Math.PI / 2; this.lagrange.add(l1Ring);
    const l1Label = makeLabel("地月 L1", "LAGRANGE · 移民中转", "lagrange", this.onSelect);
    l1Label.position.set(0, 0.65, 0); this.lagrange.add(l1Label);

    const route = new THREE.QuadraticBezierCurve3(ZONE_POSITIONS.earth, new THREE.Vector3(0.8, 2.2, -2.2), ZONE_POSITIONS.moon);
    const routeLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(route.getPoints(100)), new THREE.LineDashedMaterial({ color: 0x5c9caa, transparent: true, opacity: 0.25, dashSize: 0.12, gapSize: 0.16 }));
    routeLine.computeLineDistances(); this.scene.add(routeLine);
    this.earthMoonRoute = routeLine;

    for (let i = 0; i < 3; i++) {
      const anchor = new THREE.Group(); this.earth.add(anchor); this.satelliteAnchors.push(anchor);
    }
    this.scene.add(this.rocketAnchor);
    this.lagrange.add(this.stationAnchor);
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: 0x7df6d9, wireframe: true, transparent: true, opacity: 0, depthWrite: false }));
      mesh.visible = false; this.scene.add(mesh); this.pulses.push({ mesh, life: 0 });
    }
  }

  private updateMoonOrbitLine(): void {
    if (!this.moonOrbitLine) return;
    const positions = this.moonOrbitLine.geometry.getAttribute("position") as THREE.BufferAttribute;
    const node = INITIAL_NODE_LONGITUDE + LUNAR_NODE_RATE * this.lunarMotionTime;
    const cosNode = Math.cos(node), sinNode = Math.sin(node);
    for (let i = 0; i < positions.count; i++) {
      const argument = i / positions.count * Math.PI * 2;
      const along = Math.cos(argument) * MOON_ORBIT_RADIUS;
      const across = Math.sin(argument) * MOON_ORBIT_RADIUS;
      positions.setXYZ(i,
        this.earth.position.x + cosNode * along + sinNode * across * Math.cos(LUNAR_INCLINATION),
        this.earth.position.y + across * Math.sin(LUNAR_INCLINATION),
        this.earth.position.z + sinNode * along - cosNode * across * Math.cos(LUNAR_INCLINATION),
      );
    }
    positions.needsUpdate = true;
  }

  private updateEarthMoonRoute(): void {
    if (!this.earthMoonRoute) return;
    const positions = this.earthMoonRoute.geometry.getAttribute("position") as THREE.BufferAttribute;
    const start = this.earth.position, end = this.moon.position;
    const controlX = (start.x + end.x) * 0.5 + 1.2;
    const controlY = Math.max(start.y, end.y) + 2.1;
    const controlZ = (start.z + end.z) * 0.5 - 1.2;
    for (let i = 0; i < positions.count; i++) {
      const t = i / (positions.count - 1), u = 1 - t;
      positions.setXYZ(i,
        u * u * start.x + 2 * u * t * controlX + t * t * end.x,
        u * u * start.y + 2 * u * t * controlY + t * t * end.y,
        u * u * start.z + 2 * u * t * controlZ + t * t * end.z,
      );
    }
    positions.needsUpdate = true;
    this.earthMoonRoute.computeLineDistances();
  }

  private updateTidalLock(): void {
    if (!this.changeMoonMesh) return;
    lunarOrbitNormal(this.lunarMotionTime, this.tidalLockY);
    this.tidalLockX.copy(this.earth.position).sub(this.moon.position).normalize();
    // Remove floating-point radial/normal residue before constructing the basis.
    this.tidalLockX.addScaledVector(this.tidalLockY, -this.tidalLockX.dot(this.tidalLockY)).normalize();
    this.tidalLockZ.crossVectors(this.tidalLockX, this.tidalLockY).normalize();
    this.tidalLockMatrix.makeBasis(this.tidalLockX, this.tidalLockY, this.tidalLockZ);
    this.changeMoonMesh.quaternion.setFromRotationMatrix(this.tidalLockMatrix);
  }

  private updateEarthMoonMotion(): void {
    const show = this.changeMappingActive || this.changeMappingCompleted || this.changeMappingProgress > 0;
    this.lunarMotionTime = show
      ? this.changeMappingProgress * CHANGE_MAPPING.durationSeconds + this.changePostCompleteTime
      : 0;
    this.previousMoonPosition.copy(this.moon.position);
    sampleLunarOrbit(this.lunarMotionTime, this.lunarOrbitOffset);
    this.moon.position.copy(this.earth.position).add(this.lunarOrbitOffset);
    this.moonFrameDelta.copy(this.moon.position).sub(this.previousMoonPosition);
    ZONE_POSITIONS.moon.copy(this.moon.position);
    if (show && this.moonFrameDelta.lengthSq() > 0 && this.lastZone === "moon") {
      // Move the observer by the same translation, preserving user zoom and orbit angles.
      this.camera.position.add(this.moonFrameDelta);
      this.controls.target.add(this.moonFrameDelta);
      this.focusTarget.copy(this.moon.position);
      if (this.focusZone === "moon") this.focusCamera.add(this.moonFrameDelta);
    }
    this.updateTidalLock();
    if (this.moonOrbitLine) this.moonOrbitLine.visible = show;
    if (show) {
      this.updateMoonOrbitLine();
      this.updateEarthMoonRoute();
    }
  }

  private createChangeMission(): void {
    this.changeNearDirection.copy(ZONE_POSITIONS.earth).sub(ZONE_POSITIONS.moon).setY(0).normalize();
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 192; i++) {
      const angle = i / 192 * Math.PI * 2;
      points.push(this.changeNearDirection.clone().multiplyScalar(Math.cos(angle) * CHANGE_MAPPING.orbitRadius)
        .add(new THREE.Vector3(0, Math.sin(angle) * CHANGE_MAPPING.orbitRadius, 0)));
    }
    this.changeOrbit = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0x79b9df, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    this.changeOrbit.visible = false;
    this.moon.add(this.changeOrbit);

    this.changeSatelliteAnchor.name = "change-2-lunar-orbiter";
    this.changeSatelliteAnchor.visible = false;
    this.moon.add(this.changeSatelliteAnchor);

    const scanMaterial = new THREE.MeshBasicMaterial({
      color: 0x86cfe8, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false,
    });
    const square = new THREE.Mesh(new THREE.PlaneGeometry(CHANGE_MAPPING.scanWidth, CHANGE_MAPPING.scanWidth), scanMaterial);
    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(square.geometry),
      new THREE.LineBasicMaterial({ color: 0xa0d9ee, transparent: true, opacity: 0.56, depthWrite: false }),
    );
    this.changeScanSquare.add(square, border);
    this.changeScanSquare.visible = false;
    this.moon.add(this.changeScanSquare);

    for (let i = 0; i < 2; i++) {
      const geometry = new THREE.BufferGeometry();
      const attribute = new THREE.BufferAttribute(new Float32Array(6), 3);
      attribute.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute("position", attribute);
      const ray = new THREE.Line(geometry, new THREE.LineBasicMaterial({
        color: 0x91d5ee, transparent: true, opacity: 0.28, depthWrite: false,
      }));
      ray.visible = false;
      ray.frustumCulled = false;
      this.changeRays.push(ray);
      this.moon.add(ray);
    }
  }

  private createTsmcFactory(): void {
    const anchor = this.tsmcAnchor;
    anchor.name = "tsmc-hsinchu-surface-anchor";
    anchor.position.copy(this.geoPoint(
      TSMC_GEOGRAPHY.longitude, TSMC_GEOGRAPHY.latitude, TSMC_GEOGRAPHY.surfaceRadius,
    ));
    this.tsmcSurfacePoint.copy(anchor.position);
    this.tsmcSurfaceNormal.copy(this.geoNormal(TSMC_GEOGRAPHY.longitude, TSMC_GEOGRAPHY.latitude));
    anchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.tsmcSurfaceNormal);
    anchor.visible = false;
    anchor.scale.setScalar(this.factoryBaseScale);
    const element = document.createElement("button");
    element.className = "planet-label tsmc-label";
    element.innerHTML = "<span>台积电</span><small>TSMC · 新竹科学园区</small>";
    element.setAttribute("aria-label", "打开台积电界面");
    element.addEventListener("click", (event) => { event.stopPropagation(); this.onTsmcSelect(); });
    const label = new CSS2DObject(element);
    label.center.set(0.5, 0);
    label.visible = false;
    this.tsmcLabel = label;
    this.scene.add(label);
  }

  private createChinaBlueprintOverlay(): void {
    const group = this.chinaBlueprintGroup;
    group.name = "china-strategic-blueprint-overlay";
    group.visible = false;
    const surfaceRadius = 2.365;

    // 1. Geodesic curves: East-West Agriculture/Tech red divide, purple regional lines, blue/green arrows, Bohai-Beibu marine link
    for (const arc of CHINA_BLUEPRINT_ARCS) {
      const controlPts = arc.points.map(([lon, lat]) => this.geoPoint(lon, lat, surfaceRadius));
      const curve = new THREE.CatmullRomCurve3(controlPts, false, "centripetal", 0.5);
      const samples = Math.max(24, arc.points.length * 10);
      const huggedPts: THREE.Vector3[] = [];
      for (let i = 0; i <= samples; i++) {
        const pt = curve.getPoint(i / samples);
        const dir = pt.clone().normalize();
        const lift = arc.kind === "arrow" ? 0.012 * Math.sin((i / samples) * Math.PI) : 0;
        huggedPts.push(dir.multiplyScalar(surfaceRadius + lift));
      }
      const huggedCurve = new THREE.CatmullRomCurve3(huggedPts);
      const tubeRadius = arc.kind === "macro_divide" ? 0.0095 : arc.kind === "arrow" ? 0.0068 : arc.kind === "marine_link" ? 0.0052 : 0.0055;
      const tubeOpacity = arc.kind === "macro_divide" ? 0.92 : arc.kind === "arrow" ? 0.88 : arc.kind === "marine_link" ? 0.78 : 0.68;
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(huggedCurve, samples, tubeRadius, 6, false),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(arc.color),
          transparent: true,
          opacity: tubeOpacity,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      tube.renderOrder = 6;
      group.add(tube);

      if (arc.kind === "arrow" && huggedPts.length >= 2) {
        const tip = huggedPts[huggedPts.length - 1];
        const prev = huggedPts[huggedPts.length - 2];
        const dir = tip.clone().sub(prev).normalize();
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.024, 0.068, 10),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(arc.color),
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        cone.position.copy(tip);
        cone.quaternion.setFromUnitVectors(WORLD_UP, dir);
        cone.renderOrder = 7;
        group.add(cone);
      }
    }

    // 2. Macro Zone floating tags: "1 · 农业" (West) and "2 · 科技" (East)
    for (const macro of CHINA_MACRO_ZONES) {
      const pos = this.geoPoint(macro.coords[0], macro.coords[1], surfaceRadius + 0.03);
      const normal = this.geoNormal(macro.coords[0], macro.coords[1]);
      const el = document.createElement("div");
      el.className = `blueprint-macro-tag macro-${macro.id}`;
      el.style.setProperty("--macro-color", macro.color);
      el.innerHTML = `<b>${macro.index}</b><span>${macro.shortName.slice(4)}</span>`;
      const label = new CSS2DObject(el);
      label.position.copy(pos);
      label.visible = false;
      group.add(label);
      this.chinaBlueprintLabels.push({ label, localNormal: normal });
    }

    // 3. 8 Strategic Sites (4 Land + 4 Marine) with surface beacons, animated pulse rings & clickable pins
    for (const site of CHINA_BLUEPRINT_SITES) {
      const pos = this.geoPoint(site.coords[0], site.coords[1], surfaceRadius + 0.004);
      const normal = this.geoNormal(site.coords[0], site.coords[1]);
      const color = new THREE.Color(site.color);

      const anchor = new THREE.Group();
      anchor.position.copy(pos);
      anchor.quaternion.setFromUnitVectors(WORLD_UP, normal);

      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 14, 12),
        new THREE.MeshBasicMaterial({ color, toneMapped: false }),
      );
      core.position.y = 0.012;
      core.renderOrder = 8;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.032, 0.048, 24),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.006;
      ring.renderOrder = 7;

      anchor.add(core, ring);
      group.add(anchor);

      const el = document.createElement("button");
      el.type = "button";
      el.className = `blueprint-pin domain-${site.domain}`;
      el.style.setProperty("--pin-color", site.color);
      el.innerHTML = `<i class="pin-dot"></i><span>${site.shortName}</span>`;
      el.setAttribute("aria-label", `聚焦${site.name}`);
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        this.onBlueprintSiteSelect?.(site.id);
      });
      const label = new CSS2DObject(el);
      label.position.set(0, 0.055, 0);
      label.visible = false;
      anchor.add(label);

      this.chinaBlueprintLabels.push({ label, localNormal: normal, id: site.id });
      this.chinaBlueprintBeacons.set(site.id, { ring, core, baseScale: 1, deployed: false, focused: false });
    }
  }

  private installTsmcModel(model: THREE.Group): void {
    // The supplied GLB uses Z-up coordinates. Rotate it into the anchor's Y-up
    // surface frame, center its footprint, then place its lowest ground vertex at Y=0.
    model.rotation.x = -Math.PI / 2;
    model.updateMatrixWorld(true);
    const originalBounds = new THREE.Box3().setFromObject(model);
    const size = originalBounds.getSize(new THREE.Vector3());
    const center = originalBounds.getCenter(new THREE.Vector3());
    model.position.set(-center.x, -originalBounds.min.y, -center.z);
    model.updateMatrixWorld(true);
    const groundedBounds = new THREE.Box3().setFromObject(model);
    this.factoryModelMinY = groundedBounds.min.y;
    this.factoryBaseScale = TSMC_GEOGRAPHY.initialFootprint / Math.max(size.x, size.z);
    this.factoryScale = this.factoryBaseScale / this.factoryShrink;
    this.tsmcAnchor.scale.setScalar(this.factoryScale);
    this.tsmcModelMeshes = 0;
    this.tsmcModelTriangles = 0;
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      this.tsmcModelMeshes++;
      const position = object.geometry.getAttribute("position");
      this.tsmcModelTriangles += object.geometry.index
        ? object.geometry.index.count / 3
        : position.count / 3;
    });
    this.tsmcModelReady = true;
    this.tsmcAnchor.add(model);
  }

  private installTsmcFallback(): void {
    const fallback = new THREE.Group();
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(140, 100, 1),
      new THREE.MeshStandardMaterial({ color: 0x54705c, roughness: 0.94 }),
    );
    ground.position.z = -0.5;
    fallback.add(ground);
    const building = new THREE.Mesh(
      new THREE.BoxGeometry(100, 62, 24),
      new THREE.MeshStandardMaterial({ color: 0xc8d8dc, metalness: 0.25, roughness: 0.5 }),
    );
    building.position.z = 12;
    fallback.add(building);
    this.installTsmcModel(fallback);
  }

  private async loadTsmcModel(): Promise<void> {
    if (!OPTIONAL_ASSETS.tsmcModel) {
      if (this.disposed) return;
      this.tsmcModelFailed = true;
      this.installTsmcFallback();
      return;
    }
    try {
      const modelUrl = new URL(`${import.meta.env.BASE_URL}models/tsmc/tsmc-hsinchu-hq.glb`, window.location.href).href;
      const gltf = await new GLTFLoader().loadAsync(modelUrl);
      if (this.disposed) return;
      this.installTsmcModel(gltf.scene);
    } catch {
      if (this.disposed) return;
      this.tsmcModelFailed = true;
      this.installTsmcFallback();
    }
  }

  private geoPoint(lon: number, lat: number, radius: number): THREE.Vector3 {
    const longitude = THREE.MathUtils.degToRad(lon);
    const latitude = THREE.MathUtils.degToRad(lat);
    const cosLat = Math.cos(latitude);
    const polarRadius = radius * (this.detailedEarthEnabled ? EARTH_GEODESY.polarRatio : 1);
    return new THREE.Vector3(Math.cos(longitude) * cosLat * radius, Math.sin(latitude) * polarRadius, -Math.sin(longitude) * cosLat * radius);
  }

  private geoNormal(lon: number, lat: number): THREE.Vector3 {
    const point = this.geoPoint(lon, lat, 1);
    if (this.detailedEarthEnabled) point.y /= EARTH_GEODESY.polarRatio * EARTH_GEODESY.polarRatio;
    return point.normalize();
  }

  private applyGeographicScales(): void {
    const detailed = this.detailedEarthEnabled;
    for (const fill of this.countryFills.values()) setGeographicRadius(fill, 2.352, detailed);
    if (this.taiwanOverlay) {
      if (this.taiwanOverlay.name === "taiwan-vector-fill") setGeographicRadius(this.taiwanOverlay, 2.3528, detailed);
      else this.taiwanOverlay.scale.set(1, detailed ? EARTH_GEODESY.polarRatio : 1, 1);
    }
    this.chinaBlueprintGroup.scale.set(1, detailed ? EARTH_GEODESY.polarRatio : 1, 1);
  }

  private ensureDetailedEarthTextures(): void {
    if (this.detailedTexturesRequested || !this.globe) return;
    this.detailedTexturesRequested = true;
    const mobile = window.matchMedia("(pointer: coarse)").matches;
    const name = mobile ? "earth-nasa-sentinel-2026-natural-mobile-4k.jpg" : "earth-nasa-sentinel-2026-natural-8k.jpg";
    const natural = new THREE.TextureLoader().load(new URL(`${import.meta.env.BASE_URL}textures/${name}`, window.location.href).href);
    natural.colorSpace = THREE.SRGBColorSpace;
    natural.wrapS = THREE.RepeatWrapping;
    natural.minFilter = THREE.LinearMipmapLinearFilter;
    natural.anisotropy = Math.min(mobile ? 8 : 16, this.renderer.capabilities.getMaxAnisotropy());
    this.globe.material.uniforms.uNaturalMap.value = natural;
    this.satelliteTextureEnabled = true;
    this.globe.material.uniforms.uSatelliteTexture.value = 1;
  }

  private setDetailedEarth(enabled: boolean): void {
    // Night lights and the detailed atmosphere are shared by every term. The
    // flag below gates only WGS84 surface geometry.
    this.detailedAtmosphere?.setEnabled(true);
    if (this.detailedEarthEnabled === enabled) return;
    this.detailedEarthEnabled = enabled;
    if (this.globe && this.legacyGlobeGeometry && this.detailedGlobeGeometry) {
      this.globe.geometry = enabled ? this.detailedGlobeGeometry : this.legacyGlobeGeometry;
      this.globe.material.uniforms.uDetailed.value = enabled ? 1 : 0;
    }
    this.applyGeographicScales();
    this.tsmcSurfacePoint.copy(this.geoPoint(
      TSMC_GEOGRAPHY.longitude, TSMC_GEOGRAPHY.latitude, TSMC_GEOGRAPHY.surfaceRadius,
    ));
    this.tsmcSurfaceNormal.copy(this.geoNormal(TSMC_GEOGRAPHY.longitude, TSMC_GEOGRAPHY.latitude));
    this.tsmcAnchor.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.tsmcSurfaceNormal);
    this.tsmcAnchor.position.copy(this.tsmcSurfacePoint);
  }

  private async loadBlocGeography(): Promise<void> {
    const maskUrl = new URL(`${import.meta.env.BASE_URL}textures/earth-bloc-masks.png`, window.location.href).href;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(image, 0, 0);
      this.blocPixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      this.blocImageWidth = canvas.width; this.blocImageHeight = canvas.height;
    };
    image.src = maskUrl;
    const taiwanImage = new Image();
    taiwanImage.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = taiwanImage.naturalWidth; canvas.height = taiwanImage.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(taiwanImage, 0, 0);
      this.taiwanPixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      this.taiwanImageWidth = canvas.width; this.taiwanImageHeight = canvas.height;
    };
    taiwanImage.src = new URL(`${import.meta.env.BASE_URL}textures/taiwan-mask.png`, window.location.href).href;
    await this.loadCountryVectors();
  }

  private async loadCountryVectors(): Promise<void> {
    try {
      const manifestUrl = new URL(`${import.meta.env.BASE_URL}data/geopolitical-countries-10m.json`, window.location.href);
      const binaryUrl = new URL(`${import.meta.env.BASE_URL}data/geopolitical-countries-10m.bin`, window.location.href);
      const [manifestResponse, binaryResponse] = await Promise.all([fetch(manifestUrl), fetch(binaryUrl)]);
      if (!manifestResponse.ok || !binaryResponse.ok) throw new Error("Country vector data unavailable");
      const manifest = await manifestResponse.json() as CountryVectorManifest;
      const binary = await binaryResponse.arrayBuffer();
      if (this.disposed || !this.globe || manifest.version !== 1) return;
      const vectorArray = (offset: number, vertices: number): Float32Array => {
        if (offset % 4 || offset < 0 || offset + vertices * 12 > binary.byteLength) throw new Error("Invalid country vector data");
        return new Float32Array(binary, offset, vertices * 3);
      };
      for (const bloc of BLOCS) {
        const entry = manifest.blocs[bloc.id];
        if (!entry) throw new Error(`Missing country vectors: ${bloc.id}`);
        const fillGeometry = new THREE.BufferGeometry();
        fillGeometry.setAttribute("position", new THREE.BufferAttribute(vectorArray(entry.fillOffset, entry.fillVertices), 3));
        fillGeometry.computeBoundingSphere();
        const fillMaterial = new THREE.MeshBasicMaterial({
          color: bloc.color, transparent: true, opacity: 0, depthWrite: false,
          side: THREE.DoubleSide, forceSinglePass: true,
        });
        const detailedDaylight = { value: 0 };
        fillMaterial.userData.detailedDaylight = detailedDaylight;
        fillMaterial.onBeforeCompile = (shader) => {
          shader.uniforms.uDetailedDaylight = detailedDaylight;
          shader.uniforms.uCountrySun = { value: this.sunDirection };
          shader.vertexShader = `varying vec3 vCountryNormalW;\n${shader.vertexShader}`;
          shader.vertexShader = shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nvCountryNormalW = normalize(mat3(modelMatrix) * normalize(position));",
          );
          shader.fragmentShader = `uniform float uDetailedDaylight; uniform vec3 uCountrySun; varying vec3 vCountryNormalW;\n${shader.fragmentShader}`;
          shader.fragmentShader = shader.fragmentShader.replace(
            "vec4 diffuseColor = vec4( diffuse, opacity );",
            `vec4 diffuseColor = vec4( diffuse, opacity );
             float countryDay = smoothstep(-.18, .22, dot(normalize(vCountryNormalW), normalize(uCountrySun)));
             diffuseColor.a *= mix(1., mix(.08, 1., countryDay), uDetailedDaylight);`,
          );
        };
        const fill = new THREE.Mesh(fillGeometry, fillMaterial);
        fill.name = `country-fill-${bloc.id}`;
        fill.scale.setScalar(2.352);
        fill.visible = false;
        fill.renderOrder = 2;
        this.countryFills.set(bloc.id, fill);
        this.globe.add(fill);

        this.countryTriangles += entry.triangles;
        this.countryCount += entry.countries.length;
      }

      if (this.taiwanOverlay) {
        this.globe.remove(this.taiwanOverlay);
        this.taiwanOverlay.geometry.dispose();
        this.taiwanOverlay.material.dispose();
      }
      const taiwanFillGeometry = new THREE.BufferGeometry();
      taiwanFillGeometry.setAttribute("position", new THREE.BufferAttribute(
        vectorArray(manifest.taiwan.fillOffset, manifest.taiwan.fillVertices), 3,
      ));
      taiwanFillGeometry.computeBoundingSphere();
      this.taiwanOverlay = new THREE.Mesh(taiwanFillGeometry, new THREE.MeshBasicMaterial({
        color: 0x1688ff, transparent: true, opacity: 0, depthWrite: false,
        side: THREE.DoubleSide, toneMapped: false,
      }));
      this.taiwanOverlay.name = "taiwan-vector-fill";
      this.taiwanOverlay.scale.setScalar(2.3528);
      this.taiwanOverlay.visible = false;
      this.taiwanOverlay.renderOrder = 5;
      this.globe.add(this.taiwanOverlay);

      this.applyGeographicScales();
      this.countryVectorReady = true;
      this.globe.material.uniforms.uRasterPolitical.value = 0;
      this.globe.material.uniforms.uRasterTaiwan.value = 0;
    } catch {
      // The original ID mask remains an all-or-nothing fallback.
      this.countryVectorFailed = true;
    }
  }

  private updateChinaBlueprintOverlay(): void {
    if (!this.chinaBlueprintVisible || !this.globe) {
      for (const entry of this.chinaBlueprintLabels) entry.label.visible = false;
      return;
    }
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.4);
    for (const beacon of this.chinaBlueprintBeacons.values()) {
      const scale = (beacon.focused ? 1.55 : beacon.deployed ? 1.25 : 1) * (0.9 + pulse * 0.35);
      beacon.ring.scale.setScalar(scale);
      beacon.ring.material.opacity = beacon.focused ? 0.95 : beacon.deployed ? 0.78 : 0.48 + pulse * 0.25;
      beacon.core.scale.setScalar(beacon.focused ? 1.45 : beacon.deployed ? 1.2 : 1);
    }
    for (const entry of this.chinaBlueprintLabels) {
      this.blueprintWorldNormal.copy(entry.localNormal).applyQuaternion(this.globe.quaternion).normalize();
      this.blueprintWorldPos.copy(ZONE_POSITIONS.earth).addScaledVector(this.blueprintWorldNormal, 2.365);
      const toCamera = this.temp.copy(this.camera.position).sub(this.blueprintWorldPos).normalize();
      // Hide pins rotating onto the far side of Earth so they never bleed through.
      entry.label.visible = this.blueprintWorldNormal.dot(toCamera) > 0.14;
    }
  }

  private updateCountryVectors(earthDistance: number): void {
    const regional = THREE.MathUtils.smoothstep(earthDistance, 2.55, 6.2);
    // Political colour must not wash out observed coastlines and inland water
    // at inspection range; it fades back in smoothly at regional/global views.
    const fillFade = (0.38 + regional * 0.62) * THREE.MathUtils.smoothstep(earthDistance, 2.65, 4.6);
    const show = this.countryVectorReady && this.earthDetailTarget > 0;
    for (const bloc of BLOCS) {
      const focused = bloc.id === this.lastBloc;
      const fillOpacity = show ? (focused ? 0.42 : 0.18) * fillFade : 0;
      this.countryFillOpacity[bloc.id] = fillOpacity;
      const fill = this.countryFills.get(bloc.id);
      if (fill) {
        fill.material.opacity = fillOpacity;
        const daylight = fill.material.userData.detailedDaylight as { value: number } | undefined;
        if (daylight) daylight.value = this.detailedEarthEnabled ? 1 : 0;
        fill.visible = fillOpacity > 0.001;
      }
    }
  }

  private async loadAssets(): Promise<void> {
    try {
      const satelliteUrl = new URL(`${import.meta.env.BASE_URL}models/satellite/asset.mjs`, window.location.href).href;
      const satelliteModule = await import(/* @vite-ignore */ satelliteUrl) as AssetModule;
      if (this.disposed) return;
      const satellite = await satelliteModule.createAsset(THREE, { upAxis: "Y" });
      satellite.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(satellite);
      const size = bounds.getSize(new THREE.Vector3());
      const scale = 0.82 / Math.max(size.x, size.y, size.z);
      this.satelliteAnchors.forEach((anchor, index) => {
        anchor.add(index === 0 ? satellite : satellite.clone(true));
        anchor.scale.setScalar(scale);
      });
      const station = satellite.clone(true);
      this.stationAnchor.add(station);
      this.stationAnchor.scale.setScalar(scale * 1.65);

      const changeSatellite = satellite.clone(true);
      changeSatellite.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        const independent = materials.map((material) => material.clone());
        independent.forEach((material) => {
          if (!(material instanceof THREE.MeshStandardMaterial)) return;
          const bluePanel = material.color.b > material.color.r * 1.12 && material.color.b > material.color.g * 1.04;
          material.color.set(bluePanel ? 0x174f91 : 0xc7a152);
          material.metalness = bluePanel ? 0.38 : 0.68;
          material.roughness = bluePanel ? 0.46 : 0.34;
        });
        object.material = Array.isArray(object.material) ? independent : independent[0];
      });
      this.changeSatelliteAnchor.add(changeSatellite);
      this.changeSatelliteAnchor.scale.setScalar(0.42 / Math.max(size.x, size.y, size.z));
      this.changeModelReady = true;
    } catch {
      this.satelliteAnchors.forEach((anchor) => this.createFallbackSatellite(anchor));
      this.createFallbackSatellite(this.stationAnchor);
      this.createFallbackSatellite(this.changeSatelliteAnchor);
      this.changeSatelliteAnchor.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const material = object.material as THREE.MeshStandardMaterial;
        material.color.set(object.geometry instanceof THREE.CylinderGeometry ? 0xc7a152 : 0x174f91);
      });
      this.changeSatelliteAnchor.scale.setScalar(0.55);
      this.changeModelReady = true;
    }
    try {
      const rocketUrl = new URL(`${import.meta.env.BASE_URL}models/rocket/asset.mjs`, window.location.href).href;
      const rocketModule = await import(/* @vite-ignore */ rocketUrl) as AssetModule;
      if (this.disposed) return;
      const rocket = await rocketModule.createAsset(THREE, { upAxis: "Y" });
      rocket.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(rocket);
      const size = bounds.getSize(new THREE.Vector3());
      this.rocketAnchor.scale.setScalar(1.05 / Math.max(size.x, size.y, size.z));
      rocket.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if (material instanceof THREE.MeshPhysicalMaterial) {
              material.color.lerp(new THREE.Color(0xd8e6e8), 0.42);
              material.metalness = Math.min(material.metalness, 0.55);
            }
          });
        }
      });
      this.rocketAnchor.add(rocket);
    } catch {
      this.createFallbackRocket();
    }
    await this.loadTsmcModel();
  }

  private createFallbackSatellite(anchor: THREE.Group): void {
    const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.35, 8), new THREE.MeshStandardMaterial({ color: 0xc7d0d5, metalness: 0.65, roughness: 0.35 }));
    const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x173b74, emissive: 0x071c42, metalness: 0.4, roughness: 0.5 });
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.2), panelMaterial);
    const right = left.clone(); left.position.x = -0.36; right.position.x = 0.36;
    anchor.add(bus, left, right);
  }

  private createFallbackRocket(): void {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.7, 12), new THREE.MeshStandardMaterial({ color: 0xdde7e8, metalness: 0.45, roughness: 0.4 }));
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.25, 12), new THREE.MeshStandardMaterial({ color: 0x67d9ca }));
    nose.position.y = 0.47; this.rocketAnchor.add(body, nose);
  }

  private addEvents(): void {
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("resize", this.resize);
  }

  private onPointerDown = (event: PointerEvent): void => { this.pointerStart.set(event.clientX, event.clientY); };

  private onPointerUp = (event: PointerEvent): void => {
    if (this.pointerStart.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    const hit = hits[0];
    const zone = hit?.object.userData.zone as Zone | undefined;
    if (zone === "earth" && hit?.object === this.globe && hit.uv && this.blocPixels) {
      const x = Math.min(this.blocImageWidth - 1, Math.max(0, Math.floor(hit.uv.x * this.blocImageWidth)));
      const y = Math.min(this.blocImageHeight - 1, Math.max(0, Math.floor((1 - hit.uv.y) * this.blocImageHeight)));
      if (this.taiwanEnabled && this.taiwanPixels && this.taiwanImageWidth) {
        const tx = Math.min(this.taiwanImageWidth - 1, Math.max(0, Math.floor(hit.uv.x * this.taiwanImageWidth)));
        const ty = Math.min(this.taiwanImageHeight - 1, Math.max(0, Math.floor((1 - hit.uv.y) * this.taiwanImageHeight)));
        if (this.taiwanPixels[(ty * this.taiwanImageWidth + tx) * 4] > 127) {
          this.onTaiwanSelect();
          return;
        }
      }
      const id = this.blocPixels[(y * this.blocImageWidth + x) * 4];
      const blocByChannel: Record<number, BlocId> = { 64: "china", 128: "russia", 192: "usa", 255: "eu" };
      const bloc = blocByChannel[id];
      if (bloc) { this.onBlocSelect(bloc); return; }
    }
    if (zone) this.onSelect(zone);
  };

  private resize = (): void => {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.labelRenderer.setSize(width, height);
    this.stars.material.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.proceduralGalaxy.resize(height, this.camera.fov);
  };

  private prepareChangeMoonTexture(): void {
    if (this.changeMoonTexturePromise) return;
    const canvas = document.createElement("canvas");
    canvas.width = 4096; canvas.height = 2048;
    this.changeMoonCanvas = canvas;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.changeMoonTexture = texture;
    this.drawChangeMoon(this.changeMappingProgress, true);
    this.changeMoonTexturePromise = new THREE.ImageLoader().loadAsync(
      new URL(`${import.meta.env.BASE_URL}textures/change-lunar-surface.png`, window.location.href).href,
    ).then((image) => {
      if (this.disposed) return;
      this.changeMoonImage = image;
      this.changeMoonTextureReady = true;
      this.changeMoonLastDraw = -1;
      this.drawChangeMoon(this.changeMappingProgress, true);
    }).catch(() => {
      // The original procedural moon remains intact if the enhanced map cannot load.
      this.changeMoonTextureReady = false;
    });
  }

  private drawChangeMoon(progress: number, force = false): void {
    if (!this.changeMoonCanvas || !this.changeMoonTexture || !this.changeMoonBase) return;
    const drawStep = Math.floor(progress * 100);
    if (!force && drawStep === this.changeMoonLastDraw) return;
    this.changeMoonLastDraw = drawStep;
    const ctx = this.changeMoonCanvas.getContext("2d")!;
    const width = this.changeMoonCanvas.width, height = this.changeMoonCanvas.height;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(this.changeMoonBase.image as HTMLCanvasElement, 0, 0, width, height);
    if (this.changeMoonImage) {
      ctx.globalAlpha = 1;
      if (progress >= 1 || this.changeMappingCompleted) {
        // A completed map is one continuous image. Blending its band edges over the
        // procedural base would leave permanent vertical stripes on the sphere.
        ctx.drawImage(this.changeMoonImage, 0, 0, width, height);
      } else {
        const bandWidth = width / CHANGE_MAPPING.orbitCount;
        for (let band = 0; band < CHANGE_MAPPING.orbitCount; band++) {
          const coverage = THREE.MathUtils.clamp(progress * CHANGE_MAPPING.orbitCount - band, 0, 1);
          if (coverage <= 0) continue;
          const sourceHeight = Math.max(1, Math.floor(height * coverage));
          const x = band * bandWidth;
          const featherHeight = Math.min(height * 0.045, sourceHeight * 0.35);
          const solidHeight = Math.max(0, sourceHeight - featherHeight);
          if (solidHeight > 0) {
            ctx.drawImage(this.changeMoonImage, x, 0, bandWidth, solidHeight, x, 0, bandWidth, solidHeight);
          }
          // Feather only the active horizontal scan front. Vertical band edges
          // remain opaque samples of the same continuous GLD100 image.
          for (let step = 0; step < 4 && featherHeight > 0; step++) {
            const y = solidHeight + step * featherHeight / 4;
            const stripHeight = Math.min(featherHeight / 4, sourceHeight - y);
            ctx.globalAlpha = 1 - (step + 0.5) / 4;
            ctx.drawImage(this.changeMoonImage, x, y, bandWidth, stripHeight, x, y, bandWidth, stripHeight);
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    this.changeMoonTexture.needsUpdate = true;
    if (this.changeMoonMesh && (progress > 0 || this.changeMappingActive || this.changeMappingCompleted)) {
      this.changeMoonMesh.material.map = this.changeMoonTexture;
      // GLD100 pixels already contain hillshade; a second bump derivative only amplifies the UV seam.
      this.changeMoonMesh.material.bumpMap = null;
      this.changeMoonMesh.material.bumpScale = 0;
      this.changeMoonMesh.material.color.setHex(0xc8c7c3);
      this.changeMoonMesh.material.needsUpdate = true;
    }
  }

  setGalaxyMode(enabled: boolean): boolean {
    if (this.galaxyMode === enabled) return enabled;
    this.galaxyMode = enabled;
    if (enabled) {
      this.galaxyCameraPosition.copy(this.camera.position);
      this.galaxyCameraTarget.copy(this.controls.target);
      this.galaxyMinDistance = this.controls.minDistance;
      this.galaxyMaxDistance = this.controls.maxDistance;
      this.proceduralGalaxy.setVisible(true);
      this.earth.visible = false;
      this.moon.visible = false;
      this.lagrange.visible = false;
      this.rocketAnchor.visible = false;
      if (this.earthMoonRoute) this.earthMoonRoute.visible = false;
      if (this.moonOrbitLine) this.moonOrbitLine.visible = false;
      this.milkyWay.visible = false;
      this.stars.visible = false;
      this.labelRenderer.domElement.style.display = "none";
      this.focusZone = null;
      this.trackedBloc = null;
      this.controls.minDistance = 2.5;
      this.controls.maxDistance = 90;
      this.controls.maxPolarAngle = Math.PI;
      this.controls.target.set(0, 0, 0);
      this.camera.position.set(0, 10, 32);
    } else {
      this.proceduralGalaxy.setVisible(false);
      this.earth.visible = true;
      this.moon.visible = true;
      this.lagrange.visible = true;
      this.rocketAnchor.visible = true;
      if (this.earthMoonRoute) this.earthMoonRoute.visible = true;
      this.milkyWay.visible = true;
      this.stars.visible = true;
      this.labelRenderer.domElement.style.display = "";
      this.controls.minDistance = this.galaxyMinDistance;
      this.controls.maxDistance = this.galaxyMaxDistance;
      this.controls.maxPolarAngle = Math.PI * 0.82;
      this.camera.position.copy(this.galaxyCameraPosition);
      this.controls.target.copy(this.galaxyCameraTarget);
    }
    this.controls.update();
    return enabled;
  }

  focusGalaxyCore(): void {
    if (!this.galaxyMode) return;
    this.focusZone = null;
    this.trackedBloc = null;
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(0, 1.8, 6.5);
    this.controls.update();
  }

  isGalaxyMode(): boolean {
    return this.galaxyMode;
  }

  private updateSunDirection(): void {
    // The current game date supplies the season; Earth's spin supplies the
    // daily hour angle. Only the axis is tilted: the Sun stays in world XZ,
    // which is the same ecliptic plane used by the Earth-Moon system.
    const declination = solarDeclination(this.solarDayOfYear);
    const longitude = solarEclipticLongitude(this.solarDayOfYear, declination, EARTH_OBLIQUITY);
    this.solarDeclinationDegrees = THREE.MathUtils.radToDeg(declination);
    setSolarDirectionEcliptic(longitude, this.sunDirection);
    if (this.globe) this.globe.material.uniforms.uSun.value.copy(this.sunDirection);
  }

  sync(state: GameSnapshot): void {
    if (this.galaxyMode) return;
    this.solarYear = state.term === 1 ? 2012 + Math.floor(Math.max(0, state.turn - 1) / 4) : state.second.year;
    this.solarDayOfYear = state.term === 1
      ? (Math.max(0, state.turn - 1) * 91.25) % 365
      : (state.second.settlements % 10) * 36.5;
    this.updateSunDirection();
    this.earthDetailTarget = state.phase !== "title" && state.selectedZone === "earth" ? 1 : 0;
    const detailedEarth = state.term !== 1;
    this.ensureDetailedEarthTextures();
    this.setDetailedEarth(detailedEarth);
    const earthSubtitle = this.earthDataLabel?.element.querySelector("small");
    if (earthSubtitle) {
      const text = "EARTH · 内政与科研";
      if (earthSubtitle.textContent !== text) earthSubtitle.textContent = text;
    }
    this.taiwanEnabled = state.term !== 1 && state.controlledBloc === "china" && state.phase !== "title";
    const taiwanFocused = this.taiwanEnabled && state.second.taiwanFocused;
    const blueprintVisible = state.controlledBloc === "china" && state.phase !== "title" && !state.blocSelectionRequired && state.second.blueprintOverlay;
    this.chinaBlueprintVisible = blueprintVisible;
    this.chinaBlueprintGroup.visible = blueprintVisible;
    const focusedSite = blueprintVisible ? state.second.focusedSite : null;
    for (const [siteId, beacon] of this.chinaBlueprintBeacons.entries()) {
      beacon.deployed = state.second.chinaBlueprint.includes(siteId);
      beacon.focused = focusedSite === siteId;
    }
    for (const entry of this.chinaBlueprintLabels) {
      if (!entry.id) continue;
      entry.label.element.classList.toggle("is-deployed", state.second.chinaBlueprint.includes(entry.id));
      entry.label.element.classList.toggle("is-focused", focusedSite === entry.id);
    }
    const stages = totalStages(state);
    if (this.lastStages && stages > this.lastStages) this.pulse(PROJECT_MAP[state.selectedProject].zone);
    this.lastStages = stages;
    if (state.blocSelectionRequired && !this.lastSelectionRequired && state.phase === "playing") this.focus("earth");
    this.lastSelectionRequired = state.blocSelectionRequired;
    if (focusedSite && focusedSite !== this.lastFocusedBlueprintSite) {
      const site = CHINA_BLUEPRINT_MAP[focusedSite];
      if (site) this.focusSurface(site.coords[0], site.coords[1], site.focusDistance);
    } else if (taiwanFocused && !this.lastTaiwanFocused) {
      this.focusSurface(121, 23.7, 5.55);
    } else if (!taiwanFocused && this.lastTaiwanFocused && state.selectedZone === "earth" && state.viewedBloc) {
      this.focusBloc(state.viewedBloc);
    } else if (state.selectedZone !== this.lastZone) {
      this.lastZone = state.selectedZone;
      if (state.selectedZone === "earth" && state.viewedBloc) this.focusBloc(state.viewedBloc);
      else this.focus(state.selectedZone);
    } else if (state.selectedZone === "earth" && state.viewedBloc && state.viewedBloc !== this.lastBloc) {
      this.focusBloc(state.viewedBloc);
    }
    this.lastFocusedBlueprintSite = focusedSite;
    this.lastTaiwanFocused = taiwanFocused;
    this.lastBloc = state.viewedBloc;
    const showBlocs = state.phase !== "title" && state.selectedZone === "earth";
    if (this.globe) {
      this.globe.material.uniforms.uShowBlocs.value = showBlocs ? 1 : 0;
      this.globe.material.uniforms.uFocusBloc.value = state.viewedBloc ? BLOCS.findIndex((bloc) => bloc.id === state.viewedBloc) : -1;
      this.globe.material.uniforms.uTaiwanFocus.value = taiwanFocused ? 1 : 0;
      if (this.taiwanOverlay) {
        this.taiwanOverlay.visible = taiwanFocused;
        this.taiwanOverlay.material.opacity = taiwanFocused ? 0.68 : 0;
      }
    }
    this.satelliteAnchors.forEach((anchor, i) => { anchor.visible = i === 0 || i <= state.projects.spacex; });
    this.rocketAnchor.visible = state.projects.spacex > 0 || state.projects.crew > 0;
    this.stationAnchor.visible = state.projects.lagrange > 0;
    this.changeMappingActive = state.lunarMapping.active;
    this.changeMappingCompleted = state.lunarMapping.completed;
    this.changeMappingProgress = state.lunarMapping.progress;
    if (this.changeMappingProgress < this.changeMappingReported) this.changeMappingReported = this.changeMappingProgress;
    if (this.changeMappingActive || this.changeMappingCompleted || this.changeMappingProgress > 0) {
      this.prepareChangeMoonTexture();
      this.drawChangeMoon(this.changeMappingProgress);
    }
  }

  private focusBloc(blocId: BlocId): void {
    const bloc = BLOC_MAP[blocId];
    const distance = blocId === "russia" ? 9.32 : 8.43;
    this.focusSurface(bloc.center[0], bloc.center[1], distance);
    this.trackedBloc = blocId;
    this.trackedDistance = distance;
  }

  private focusSurface(longitudeDegrees: number, latitudeDegrees: number, distance: number): void {
    this.focusZone = "earth";
    this.trackedBloc = null;
    this.focusTarget.copy(ZONE_POSITIONS.earth);
    // Move the observer to the requested terrain instead of tipping Earth's axis.
    // The globe therefore keeps its physical 23.44° obliquity even while focused.
    const surfacePoint = this.geoNormal(longitudeDegrees, latitudeDegrees);
    if (this.globe) surfacePoint.applyQuaternion(this.globe.quaternion).normalize();
    this.focusCamera.copy(this.focusTarget).addScaledVector(surfacePoint, distance);
    // Focusing never freezes the planet: the observer and atmosphere continue
    // to use the same continuously advancing Earth rotation.
  }

  private focus(zone: Zone): void {
    this.focusZone = zone;
    if (zone !== "earth") this.trackedBloc = null;
    this.focusTarget.copy(ZONE_POSITIONS[zone]);
    const distances: Record<Zone, number> = { earth: 9.5, near: 9.2, lagrange: 5.2, moon: 5.3 };
    if (zone === "moon") {
      // The default lunar close-up observes the real Earth-facing near side.
      this.temp.copy(this.moon.position).sub(this.earth.position).normalize();
      this.focusCamera.copy(this.focusTarget).addScaledVector(this.temp, distances.moon);
      lunarOrbitNormal(this.lunarMotionTime, this.lunarOrbitNormal);
      this.focusCamera.addScaledVector(this.lunarOrbitNormal, 1.5);
    } else {
      this.focusCamera.copy(this.focusTarget).add(new THREE.Vector3(1.5, 2.8, distances[zone]));
    }
  }

  private updateCameraMotion(): void {
    this.cameraOrbitDistance = this.camera.position.distanceTo(this.controls.target);
    const closeProgress = 1 - THREE.MathUtils.smoothstep(
      this.cameraOrbitDistance,
      CAMERA_MOTION.slowdownEndDistance,
      CAMERA_MOTION.slowdownStartDistance,
    );
    this.cameraMotionFactor = 1 - closeProgress * (1 - CAMERA_MOTION.minimumFactor);
    this.controls.rotateSpeed = CAMERA_MOTION.baseRotateSpeed * this.cameraMotionFactor;
    this.controls.panSpeed = CAMERA_MOTION.basePanSpeed * this.cameraMotionFactor;
  }

  private pulse(zone: Zone): void {
    const pulse = this.pulses.find((p) => p.life <= 0) ?? this.pulses[0];
    pulse.life = 1;
    pulse.mesh.visible = true;
    pulse.mesh.position.copy(ZONE_POSITIONS[zone]);
    pulse.mesh.scale.setScalar(zone === "earth" || zone === "near" ? 2.5 : 0.9);
  }

  private updateChangeMission(dt: number): void {
    const show = this.changeMappingActive || this.changeMappingCompleted || this.changeMappingProgress > 0;
    this.changeSatelliteAnchor.visible = show && this.changeModelReady;
    if (this.changeOrbit) this.changeOrbit.visible = show;
    this.changeScanSquare.visible = show && this.changeMappingActive;
    this.changeRays.forEach((ray) => { ray.visible = show && this.changeMappingActive; });
    if (!show) return;

    if (this.changeMappingActive) {
      this.changePostCompleteTime = 0;
      this.changeMappingProgress = Math.min(1, this.changeMappingProgress + dt / CHANGE_MAPPING.durationSeconds);
      this.drawChangeMoon(this.changeMappingProgress);
    }
    const passAngle = this.changeMappingActive
      ? (this.changeMappingProgress * CHANGE_MAPPING.orbitCount % 1) * Math.PI * 2
      : (this.changePostCompleteTime += dt) * Math.PI * 2 / 16;
    const sin = Math.sin(passAngle), cos = Math.cos(passAngle);
    this.changeSatelliteAnchor.position.copy(this.changeNearDirection).multiplyScalar(cos * CHANGE_MAPPING.orbitRadius);
    this.changeSatelliteAnchor.position.y = sin * CHANGE_MAPPING.orbitRadius;
    this.moon.getWorldPosition(this.temp);
    this.changeSatelliteAnchor.lookAt(this.temp);

    if (this.changeMappingActive) {
      this.changeScanNormal.copy(this.changeSatelliteAnchor.position).normalize();
      this.changeScanSquare.position.copy(this.changeScanNormal).multiplyScalar(0.826);
      this.changeScanSquare.quaternion.setFromUnitVectors(this.changePlaneNormal, this.changeScanNormal);
      this.changeScanTangent.copy(this.changeNearDirection).multiplyScalar(-sin);
      this.changeScanTangent.y += cos;
      this.changeScanTangent.normalize();
      this.changeScanAcross.crossVectors(this.changeScanNormal, this.changeScanTangent).normalize();
      this.changeRays.forEach((ray, index) => {
        const side = index === 0 ? -1 : 1;
        const positions = ray.geometry.getAttribute("position") as THREE.BufferAttribute;
        const start = this.changeSatelliteAnchor.position;
        positions.setXYZ(0,
          start.x + this.changeScanTangent.x * side * 0.025,
          start.y + this.changeScanTangent.y * side * 0.025,
          start.z + this.changeScanTangent.z * side * 0.025,
        );
        const end = this.changeScanSquare.position;
        positions.setXYZ(1,
          end.x + this.changeScanAcross.x * side * CHANGE_MAPPING.scanWidth * 0.38 + this.changeScanTangent.x * CHANGE_MAPPING.scanWidth * 0.18,
          end.y + this.changeScanAcross.y * side * CHANGE_MAPPING.scanWidth * 0.38 + this.changeScanTangent.y * CHANGE_MAPPING.scanWidth * 0.18,
          end.z + this.changeScanAcross.z * side * CHANGE_MAPPING.scanWidth * 0.38 + this.changeScanTangent.z * CHANGE_MAPPING.scanWidth * 0.18,
        );
        positions.needsUpdate = true;
      });
      if (this.changeMappingProgress >= 1 || this.changeMappingProgress - this.changeMappingReported >= 0.02) {
        this.changeMappingReported = this.changeMappingProgress;
        this.onLunarMappingProgress(this.changeMappingProgress);
      }
    }
  }

  update(dt: number, animate = true): void {
    if (!animate) return;
    if (this.galaxyMode) {
      this.elapsed += dt;
      this.proceduralGalaxy.update(dt);
      this.proceduralGalaxy.updateCamera(this.camera);
      this.updateCameraMotion();
      return;
    }
    const updateStarted = performance.now();
    this.elapsed += dt;
    const earthDistance = this.camera.position.distanceTo(ZONE_POSITIONS.earth);
    const zoomProgress = THREE.MathUtils.clamp((18.2 - earthDistance) / 9.8, 0, 1);
    const detailTarget = this.earthDetailTarget * (0.08 + zoomProgress * 0.92);
    this.earthDetail += (detailTarget - this.earthDetail) * (1 - Math.exp(-dt * 2.6));
    this.stars.material.uniforms.uVisibility.value = this.earthDetail;
    this.milkyWay.material.uniforms.uVisibility.value = this.earthDetail;
    const factoryTarget = this.lastTaiwanFocused ? THREE.MathUtils.clamp((7.4 - earthDistance) / 1.65, 0, 1) : 0;
    this.factoryVisibility += (factoryTarget - this.factoryVisibility) * (1 - Math.exp(-dt * 4));
    const factoryZoom = THREE.MathUtils.clamp(
      (TSMC_GEOGRAPHY.shrinkStartDistance - earthDistance)
        / (TSMC_GEOGRAPHY.shrinkStartDistance - TSMC_GEOGRAPHY.shrinkEndDistance),
      0, 1,
    );
    this.factoryShrink = 1 + factoryZoom * (TSMC_GEOGRAPHY.maximumShrink - 1);
    this.factoryScale = this.factoryBaseScale / this.factoryShrink;
    this.tsmcAnchor.scale.setScalar(this.factoryScale);
    this.factoryLanding = 1 - THREE.MathUtils.smoothstep(
      earthDistance, TSMC_GEOGRAPHY.landingEndDistance, TSMC_GEOGRAPHY.landingStartDistance,
    );
    this.factoryAltitude = TSMC_GEOGRAPHY.hoverAltitude * (1 - this.factoryLanding);
    this.tsmcAnchor.position.copy(this.tsmcSurfacePoint).addScaledVector(
      this.tsmcSurfaceNormal, this.factoryAltitude,
    );
    this.tsmcAnchor.getWorldPosition(this.tsmcFactoryWorld);
    if (this.tsmcLabel) {
      const labelDistance = Math.max(0.01, this.camera.position.distanceTo(this.tsmcFactoryWorld));
      const worldPerPixel = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5))
        * labelDistance / Math.max(1, this.canvas.clientHeight);
      this.tsmcScreenUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.tsmcLabel.position.copy(this.tsmcFactoryWorld).addScaledVector(
        this.tsmcScreenUp, -worldPerPixel * (58 + factoryZoom * 52),
      );
    }
    this.tsmcAnchor.visible = this.tsmcModelReady && this.factoryVisibility > 0.015;
    if (this.tsmcLabel) this.tsmcLabel.visible = this.tsmcAnchor.visible;
    if (this.globe) {
      this.earthSpinAngle = (this.earthSpinAngle + dt * 0.028) % (Math.PI * 2);
      this.spinQuaternion.setFromAxisAngle(WORLD_UP, this.earthSpinAngle);
      this.globe.quaternion.copy(this.earthTilt).multiply(this.spinQuaternion);
    }
    if (this.globe) {
      this.detailedAtmosphere?.setEarthRotation(this.globe.quaternion);
      this.detailedAtmosphere?.setSunDirection(this.sunDirection);
    }
    const weatherStarted = performance.now();
    this.detailedAtmosphere?.update(dt, this.elapsed, earthDistance, this.earthDetail, this.lowQuality);
    this.weatherCost += (performance.now() - weatherStarted - this.weatherCost) * 0.08;
    this.updateChangeMission(dt);
    this.updateEarthMoonMotion();
    if (this.globe) this.globe.material.uniforms.uTime.value = this.elapsed;
    this.updateCountryVectors(earthDistance);
    this.updateChinaBlueprintOverlay();
    this.satelliteAnchors.forEach((anchor, i) => {
      const angle = this.elapsed * (0.18 + i * 0.035) + i * Math.PI * 0.67;
      const radius = 3.15 + i * 0.34;
      anchor.position.set(Math.cos(angle) * radius, Math.sin(angle * 0.7) * 0.65, Math.sin(angle) * radius);
      anchor.rotation.y = -angle;
    });
    const flight = (Math.sin(this.elapsed * 0.22) + 1) * 0.5;
    this.rocketAnchor.position.lerpVectors(ZONE_POSITIONS.earth, ZONE_POSITIONS.lagrange, 0.18 + flight * 0.25);
    this.rocketAnchor.position.y += 1.2 + flight * 0.8;
    this.rocketAnchor.rotation.z = -0.45;
    this.stationAnchor.rotation.y += dt * 0.15;
    this.lagrange.children[0].rotation.y += dt * 0.4;
    for (const pulse of this.pulses) {
      if (pulse.life <= 0) continue;
      pulse.life -= dt * 0.8;
      pulse.mesh.scale.multiplyScalar(1 + dt * 0.75);
      pulse.mesh.material.opacity = Math.max(0, pulse.life * 0.35);
      if (pulse.life <= 0) pulse.mesh.visible = false;
    }
    if (this.trackedBloc && this.globe && this.lastZone === "earth") {
      const center = BLOC_MAP[this.trackedBloc].center;
      this.trackedCenter.copy(this.geoNormal(center[0], center[1])).applyQuaternion(this.globe.quaternion).normalize();
      this.focusCamera.copy(ZONE_POSITIONS.earth).addScaledVector(this.trackedCenter, this.trackedDistance);
      this.camera.position.lerp(this.focusCamera, 1 - Math.exp(-dt * 3.2));
      this.controls.target.lerp(ZONE_POSITIONS.earth, 1 - Math.exp(-dt * 3.8));
    }
    if (this.focusZone) {
      this.camera.position.lerp(this.focusCamera, 1 - Math.exp(-dt * 3.2));
      this.controls.target.lerp(this.focusTarget, 1 - Math.exp(-dt * 3.8));
      if (this.camera.position.distanceToSquared(this.focusCamera) < 0.005) this.focusZone = null;
    }
    this.updateCameraMotion();
    this.updateCost += (performance.now() - updateStarted - this.updateCost) * 0.08;
  }

  private lastRender = performance.now();

  render(): void {
    const now = performance.now();
    const renderStarted = now;
    const frameDt = Math.min(0.1, (now - this.lastRender) / 1000);
    this.lastRender = now;
    if (frameDt > 0.001) this.fps += (1 / frameDt - this.fps) * 0.04;
    if (this.fps < 44) {
      this.lowFpsTime += frameDt;
      this.highFpsTime = 0;
    } else {
      this.lowFpsTime = Math.max(0, this.lowFpsTime - frameDt);
      this.highFpsTime = this.fps > 52 ? this.highFpsTime + frameDt : 0;
    }
    if (!this.lowQuality && this.lowFpsTime > 3) {
      this.lowQuality = true;
      this.highFpsTime = 0;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      this.stars.geometry.setDrawRange(0, Math.min(2400, this.stars.geometry.getAttribute("position").count));
      this.resize();
    }
    if (this.lowQuality && this.highFpsTime > 4) {
      this.lowQuality = false;
      this.lowFpsTime = 0;
      this.highFpsTime = 0;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.stars.geometry.setDrawRange(0, this.stars.geometry.getAttribute("position").count);
      this.resize();
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
    this.renderCost += (performance.now() - renderStarted - this.renderCost) * 0.08;
  }

  getPerformance() {
    const gl = this.renderer.getContext();
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = extension ? String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)) : "WebGL";
    const factoryPoint = this.tsmcAnchor.getWorldPosition(new THREE.Vector3()).project(this.camera);
    const factoryScreen = {
      x: (factoryPoint.x + 1) * 0.5 * this.canvas.clientWidth,
      y: (1 - factoryPoint.y) * 0.5 * this.canvas.clientHeight,
    };
    const nearSide = new THREE.Vector3(1, 0, 0).applyQuaternion(this.changeMoonMesh?.quaternion ?? new THREE.Quaternion());
    const towardEarth = this.earth.position.clone().sub(this.moon.position).normalize();
    const earthAxis = WORLD_UP.clone().applyQuaternion(this.globe?.quaternion ?? new THREE.Quaternion());
    const orbitNormal = lunarOrbitNormal(this.lunarMotionTime, new THREE.Vector3());
    return {
      fps: Math.round(this.fps), calls: this.renderer.info.render.calls,
      updateMs: Number(this.updateCost.toFixed(2)), weatherMs: Number(this.weatherCost.toFixed(2)), renderMs: Number(this.renderCost.toFixed(2)),
      triangles: this.renderer.info.render.triangles, quality: this.lowQuality ? "low" : "high", gpu,
      starCount: this.stars.geometry.getAttribute("position").count,
      galaxyMode: this.galaxyMode,
      galaxyStarCount: this.proceduralGalaxy.starCount,
      galaxyDustCount: this.proceduralGalaxy.dustCount,
      galaxySStarCount: this.proceduralGalaxy.sStarCount,
      galaxyCoreClose: this.proceduralGalaxy.isCoreClose(),
      starVisibility: Number(this.earthDetail.toFixed(3)),
      milkyWayVisibility: Number((this.milkyWay.material.uniforms.uVisibility.value * 0.88).toFixed(3)),
      earthGlow: 1,
      detailedEarthEnabled: this.detailedEarthEnabled,
      satelliteTextureEnabled: this.satelliteTextureEnabled,
      ndviApplied: false,
      nightLightMode: "detailed terminator-gated city lights; shared by all terms",
      earthSpinAngle: Number(this.earthSpinAngle.toFixed(6)),
      trackedBloc: this.trackedBloc,
      solar: {
        year: this.solarYear,
        dayOfYear: Number(this.solarDayOfYear.toFixed(3)),
        declinationDegrees: Number(this.solarDeclinationDegrees.toFixed(4)),
        direction: this.sunDirection.toArray().map((value) => Number(value.toFixed(6))),
        eclipticLatitudeDegrees: Number(THREE.MathUtils.radToDeg(Math.asin(this.sunDirection.y)).toFixed(6)),
        northPoleIllumination: Number(earthAxis.dot(this.sunDirection).toFixed(6)),
        southPoleIllumination: Number(earthAxis.clone().negate().dot(this.sunDirection).toFixed(6)),
        model: "NOAA annual declination mapped to the world XZ ecliptic; only Earth's axis is tilted; spin supplies daily hour angle; shared surface/country/cloud/aurora sunlight",
      },
      legacyAtmosphereVisible: false,
      legacyCloudsVisible: false,
      wgs84: {
        equatorialRadiusMeters: EARTH_GEODESY.equatorialRadiusMeters,
        polarRadiusMeters: EARTH_GEODESY.polarRadiusMeters,
        inverseFlattening: EARTH_GEODESY.inverseFlattening,
        sceneEquatorialRadius: EARTH_GEODESY.sceneRadius,
        scenePolarRadius: Number((EARTH_GEODESY.sceneRadius * EARTH_GEODESY.polarRatio).toFixed(8)),
      },
      sentinelBaseline: "NASA / Sentinel global satellite base only",
      naturalTexture: "real global satellite base at 8K / 4K; no high-resolution atlas, NDVI or duplicate grading",
      naturalTextureCapacity: this.renderer.capabilities.maxTextureSize,
      detailedPolarIceOverlay: 0,
      antarcticaRendering: "continuous real satellite base",
      oceanRendering: "controlled deep-blue ocean plus real satellite base",
      dynamicWorldOfficialPixels: false,
      landCoverMode: "legacy NDVI and land-cover layers removed",
      detailedAtmosphere: this.detailedAtmosphere?.getDiagnostics(),
      earthDistance: Number(this.camera.position.distanceTo(ZONE_POSITIONS.earth).toFixed(3)),
      cameraOrbitDistance: Number(this.cameraOrbitDistance.toFixed(3)),
      cameraMotionFactor: Number(this.cameraMotionFactor.toFixed(4)),
      cameraRotateSpeed: Number(this.controls.rotateSpeed.toFixed(4)),
      cameraPanSpeed: Number(this.controls.panSpeed.toFixed(4)),
      cameraAzimuth: Number(this.controls.getAzimuthalAngle().toFixed(5)),
      cameraPolar: Number(this.controls.getPolarAngle().toFixed(5)),
      cameraPosition: this.camera.position.toArray().map((value) => Number(value.toFixed(4))),
      mapScaleMiles: Math.round(2 * Math.max(0, this.camera.position.distanceTo(ZONE_POSITIONS.earth) - 2.35)
        * Math.tan(THREE.MathUtils.degToRad(22)) * (6371 / 2.35) / 1.609344),
      vectorCoastVisible: false,
      vectorCoastOpacity: 0,
      vectorCoastTiles: 0,
      vectorCoastRequestedTiles: 0,
      vectorCoastSegments: 0,
      vectorCoastPending: 0,
      vectorCoastCenter: "",
      vectorCoastFailed: false,
      countryVectorReady: this.countryVectorReady,
      countryVectorFailed: this.countryVectorFailed,
      countryCount: this.countryCount,
      countryTriangles: this.countryTriangles,
      countryBorderSegments: 0,
      countryFillOpacity: Object.fromEntries(Object.entries(this.countryFillOpacity).map(([id, value]) => [id, Number(value.toFixed(3))])),
      countryBorderOpacity: { china: 0, eu: 0, usa: 0, russia: 0 },
      rasterPoliticalEnabled: this.globe?.material.uniforms.uRasterPolitical.value ?? 1,
      rasterTaiwanEnabled: this.globe?.material.uniforms.uRasterTaiwan.value ?? 1,
      taiwanVectorTriangles: this.taiwanOverlay?.name === "taiwan-vector-fill"
        ? this.taiwanOverlay.geometry.getAttribute("position").count / 3 : 0,
      taiwanFillOpacity: Number((this.taiwanOverlay?.material.opacity ?? 0).toFixed(3)),
      cloudOpacity: Number((this.detailedAtmosphere?.getDiagnostics().cloudOpacity ?? 0).toFixed(3)),
      atmosphereNearFade: Number((this.detailedAtmosphere?.getDiagnostics().nearFade ?? 0).toFixed(3)),
      taiwanHighlight: this.globe?.material.uniforms.uTaiwanFocus.value ?? 0,
      factoryVisibility: Number(this.factoryVisibility.toFixed(3)),
      factoryVisible: this.tsmcAnchor.visible,
      factoryModelReady: this.tsmcModelReady,
      factoryModelFailed: this.tsmcModelFailed,
      factoryModelMeshes: this.tsmcModelMeshes,
      factoryModelTriangles: this.tsmcModelTriangles,
      factoryLongitude: TSMC_GEOGRAPHY.longitude,
      factoryLatitude: TSMC_GEOGRAPHY.latitude,
      factoryAnchorRadius: Number(this.tsmcAnchor.position.length().toFixed(5)),
      factorySurfaceOffset: Number((this.tsmcAnchor.position.length() - 2.35).toFixed(5)),
      factoryAltitude: Number(this.factoryAltitude.toFixed(5)),
      factoryLanding: Number(this.factoryLanding.toFixed(4)),
      factoryGroundClearance: Number((this.factoryAltitude + this.factoryModelMinY * this.factoryScale).toFixed(5)),
      factoryModelMinY: Number(this.factoryModelMinY.toFixed(6)),
      factoryBaseScale: Number(this.factoryBaseScale.toFixed(8)),
      factoryScale: Number(this.factoryScale.toFixed(8)),
      factoryShrink: Number(this.factoryShrink.toFixed(3)),
      factoryFootprint: Number((TSMC_GEOGRAPHY.initialFootprint / this.factoryShrink).toFixed(5)),
      factoryScreen,
      change2Visible: this.changeSatelliteAnchor.visible,
      change2ModelReady: this.changeModelReady,
      changeOrbitVisible: this.changeOrbit?.visible ?? false,
      changeScanVisible: this.changeScanSquare.visible,
      changeRaysVisible: this.changeRays.every((ray) => ray.visible),
      changeScanWidth: CHANGE_MAPPING.scanWidth,
      changeOrbitRadius: CHANGE_MAPPING.orbitRadius,
      changeOrbitCount: CHANGE_MAPPING.orbitCount,
      change2Position: this.changeSatelliteAnchor.position.toArray().map((value) => Number(value.toFixed(5))),
      changeScanPosition: this.changeScanSquare.position.toArray().map((value) => Number(value.toFixed(5))),
      lunarMappingProgress: Number(this.changeMappingProgress.toFixed(4)),
      lunarMappingActive: this.changeMappingActive,
      lunarMappingCompleted: this.changeMappingCompleted,
      lunarMappingPass: this.changeMappingCompleted ? CHANGE_MAPPING.orbitCount : Math.min(
        CHANGE_MAPPING.orbitCount, Math.floor(this.changeMappingProgress * CHANGE_MAPPING.orbitCount) + 1,
      ),
      lunarTextureReady: this.changeMoonTextureReady,
      // Kept as a compatibility diagnostic: exact synchronous rotation permits no 5% offset.
      moonRotationMultiplier: 1,
      lunarOrbitActive: this.changeMappingActive || this.changeMappingCompleted || this.changeMappingProgress > 0,
      lunarOrbitVisible: this.moonOrbitLine?.visible ?? false,
      lunarOrbitInclinationDegrees: EARTH_MOON_SYSTEM.lunarInclinationDegrees,
      lunarOrbitNormal: orbitNormal.toArray().map((value) => Number(value.toFixed(8))),
      lunarOrbitPeriodSeconds: EARTH_MOON_SYSTEM.lunarOrbitPeriodSeconds,
      lunarNodalPrecessionYears: EARTH_MOON_SYSTEM.nodalPrecessionYears,
      lunarNodeDegrees: Number((THREE.MathUtils.radToDeg(INITIAL_NODE_LONGITUDE + LUNAR_NODE_RATE * this.lunarMotionTime)).toFixed(6)),
      lunarMotionTime: Number(this.lunarMotionTime.toFixed(4)),
      lunarDistance: Number(this.earth.position.distanceTo(this.moon.position).toFixed(6)),
      moonPosition: this.moon.position.toArray().map((value) => Number(value.toFixed(6))),
      earthObliquityDegrees: EARTH_MOON_SYSTEM.earthObliquityDegrees,
      earthAxisTiltDegrees: Number(THREE.MathUtils.radToDeg(earthAxis.angleTo(WORLD_UP)).toFixed(6)),
      tidalLockErrorDegrees: Number(THREE.MathUtils.radToDeg(nearSide.angleTo(towardEarth)).toFixed(8)),
      moonNearSideLocalAxis: "+X",
    };
  }

  dispose(): void {
    this.disposed = true;
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("resize", this.resize);
    this.controls.dispose();
    this.proceduralGalaxy.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
          material.dispose();
        });
      }
    });
    this.labelRenderer.domElement.remove();
    this.envTarget?.dispose();
    this.renderer.dispose();
  }
}
