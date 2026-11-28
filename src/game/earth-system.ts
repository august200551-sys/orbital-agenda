import * as THREE from "three";

export const EARTH_GEODESY = {
  equatorialRadiusMeters: 6378137,
  polarRadiusMeters: 6356752.314245,
  inverseFlattening: 298.257223563,
  sceneRadius: 2.35,
  get polarRatio() { return this.polarRadiusMeters / this.equatorialRadiusMeters; },
  get metersPerSceneUnit() { return this.equatorialRadiusMeters / this.sceneRadius; },
} as const;

export const ATMOSPHERE_TIME_SCALE = 3600;

export interface AtmosphereLayerDef {
  id: "troposphere" | "stratosphere" | "mesosphere" | "thermosphere" | "exosphere";
  name: string;
  minKm: number;
  maxKm: number;
  representativeKm: number;
  color: number;
  opacity: number;
  representativeWindMs: number;
}

export const ATMOSPHERE_LAYERS: readonly AtmosphereLayerDef[] = [
  { id: "troposphere", name: "对流层", minKm: 0, maxKm: 12, representativeKm: 6, color: 0x4ca8dc, opacity: 0.19, representativeWindMs: 18 },
  { id: "stratosphere", name: "平流层", minKm: 12, maxKm: 50, representativeKm: 30, color: 0x668bd8, opacity: 0.105, representativeWindMs: 32 },
  { id: "mesosphere", name: "中间层", minKm: 50, maxKm: 85, representativeKm: 68, color: 0x8c77c9, opacity: 0.08, representativeWindMs: 48 },
  { id: "thermosphere", name: "热层", minKm: 85, maxKm: 700, representativeKm: 260, color: 0x5f72c7, opacity: 0.055, representativeWindMs: 150 },
  { id: "exosphere", name: "外逸层", minKm: 700, maxKm: 10000, representativeKm: 1800, color: 0x5a86a8, opacity: 0.006, representativeWindMs: 60 },
] as const;

export function altitudeToScene(kilometers: number): number {
  return kilometers * 1000 / EARTH_GEODESY.metersPerSceneUnit;
}

export function createEllipsoidGeometry(radius = EARTH_GEODESY.sceneRadius, widthSegments = 128, heightSegments = 96): THREE.SphereGeometry {
  const geometry = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(i,
      positions.getX(i) * radius,
      positions.getY(i) * radius * EARTH_GEODESY.polarRatio,
      positions.getZ(i) * radius,
    );
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function setGeographicRadius(object: THREE.Object3D, radius: number, detailed: boolean): void {
  object.scale.set(radius, radius * (detailed ? EARTH_GEODESY.polarRatio : 1), radius);
}

const AURORA_GLSL = `
uniform vec3 uSun;
uniform float uTime, uAuroraKp, uOvationReady, uQuality, uEarthRadius;
uniform sampler2D uOvationMap;
const float AURORA_PI=3.141592653589793;
float auroraBell(float d,float w){return exp(-.5*(d/w)*(d/w));}
vec2 auroraSphere(vec3 o,vec3 d,float radius){
  float b=dot(o,d);vec3 perpendicular=cross(o,d);
  float q=radius*radius-dot(perpendicular,perpendicular);
  if(q<0.)return vec2(1e6,-1e6);
  float root=sqrt(q);return vec2(-b-root,-b+root);
}
float auroraActivity(vec3 p){
  float latitude=asin(clamp(p.y,-1.,1.));
  float longitude=atan(-p.z,p.x);
  vec2 uv=vec2(
    (fract(longitude/(2.*AURORA_PI))*359.+.5)/360.,
    ((.5*AURORA_PI-latitude)/AURORA_PI*180.+.5)/181.
  );
  return smoothstep(.035,.23,texture2D(uOvationMap,uv).r);
}
float auroraPrompt(float longitude,float latitude,float t){
  float k=abs(latitude),drift=t*.0026;
  float bend=sin((longitude-drift)*31.+sin(longitude*9.))*.73
    +sin(longitude*12.+t*.043)*.35;
  float crest=pow(.5+.5*cos(k*145.+bend*2.4+t*.045),5.);
  float rayPrimary=pow(.5+.5*cos((longitude-drift)*129.+k*36.+sin(longitude*24.)
    +1.8*sin(longitude*37.+k*61.+t*.021)+.7*sin(longitude*73.-k*29.)),3.);
  float ray=mix(rayPrimary,.5+.5*sin(longitude*57.-k*22.+t*.017),.28);
  float group=.16+.84*pow(.5+.5*cos((longitude-drift*2.)*17.+sin(longitude*7.)),3.);
  float arc=(.32+.68*crest)*(.42+.58*ray)*group;
  // A continuous 180 s expansion envelope replaces the reference player's
  // modulo reset. The front advances and relaxes without jumping to latitude 56.
  float phase=.5+.5*sin(t*(2.*AURORA_PI/180.)-AURORA_PI*.5);
  float expansion=smoothstep(.18,.82,phase);
  float front=radians(56.+18.*smoothstep(.08,.94,phase))+.016*sin(longitude*19.-t*.032);
  float frontIntensity=auroraBell(k-front,.041)+.32*auroraBell(k-front+.044,.065);
  return arc+expansion*frontIntensity*(.24+.76*ray)*(.38+.62*group)*.70;
}
float auroraRedBeads(float longitude,float latitude,float t){
  float drift=t*.0026;
  float travelling=pow(.5+.5*cos((longitude-drift)*17.+sin(latitude*19.)),20.);
  float bend=sin((longitude-drift)*31.+sin(longitude*9.))*.73+sin(longitude*12.+t*.043)*.35;
  float crest=pow(.5+.5*cos(abs(latitude)*145.+bend*2.4+t*.045),5.);
  // Sparse dim points occupy the gaps between green waves, never a full red band.
  return smoothstep(.15,.65,travelling)*(1.-smoothstep(.22,.82,crest));
}
struct AuroraAngular {
  float strength, green, red, blue, beads, highSun, hemisphere, visibility;
};
AuroraAngular auroraAngular(vec3 p,vec3 localP){
  float longitude=atan(localP.x,localP.z);
  float latitude=asin(clamp(localP.y,-1.,1.));
  float t=uTime*12.;
  AuroraAngular angular;
  angular.strength=auroraActivity(localP);
  angular.green=auroraPrompt(longitude,latitude,t-.7);
  angular.red=0.;float normalization=0.;
  for(int i=0;i<7;i++){
    if(uQuality<.5&&i%2==1)continue;
    float dt=float(i)*34.;float weight=exp(-dt/110.);
    angular.red+=weight*auroraPrompt(longitude,latitude,t-dt);normalization+=weight;
  }
  angular.red/=normalization;
  angular.blue=auroraPrompt(longitude,latitude,t);
  angular.beads=auroraRedBeads(longitude,latitude,t);
  vec3 normalW=normalize(p);
  angular.highSun=smoothstep(-.0047,.0047,dot(normalW,normalize(uSun))
    +sqrt(max(0.,1.-1./pow(1.+330./6371.,2.))));
  angular.hemisphere=smoothstep(-.1,.1,latitude);
  float night=1.-smoothstep(-.20,.02,dot(normalW,normalize(uSun)));
  angular.visibility=.002+.998*night;
  return angular;
}
vec3 auroraVolume(vec3 origin,vec3 direction,vec3 modelX,vec3 modelY,vec3 modelZ){
  if(uOvationReady<.5)return vec3(0.);
  vec2 ground=auroraSphere(origin,direction,uEarthRadius);
  bool hitsGround=ground.y>0.&&ground.x<1e5;
  float limit=hitsGround?ground.x:1e5;
  vec3 accumulated=vec3(0.);
  float layerGain=mix(1.85,1.,uQuality);
  float kp=mix(.90,1.10,smoothstep(2.,7.,uAuroraKp));
  // Angular activity and its 110 s history are shared along each front/back
  // ray. All 29 radial intersections and altitude bells are still evaluated,
  // avoiding 29 repetitions of identical trigonometric motion work per pixel.
  for(int j=0;j<2;j++){
    vec2 outer=auroraSphere(origin,direction,uEarthRadius*(1.+413./6371.));
    float outerDistance=j==0?outer.x:outer.y;
    if(outerDistance<=0.||outerDistance>=limit)continue;
    vec3 outerPoint=origin+direction*outerDistance;
    vec3 outerLocal=normalize(vec3(dot(modelX,outerPoint),dot(modelY,outerPoint),dot(modelZ,outerPoint)));
    AuroraAngular angular=auroraAngular(normalize(outerPoint),outerLocal);
    if(angular.strength<.001)continue;
    for(int i=0;i<29;i++){
      if(uQuality<.5&&i%2==1)continue;
      float altitudeKm=77.+12.*float(i);
      vec2 shell=auroraSphere(origin,direction,uEarthRadius*(1.+altitudeKm/6371.));
      float distanceAlongRay=j==0?shell.x:shell.y;
      if(distanceAlongRay<=0.||distanceAlongRay>=limit)continue;
      vec3 p=origin+direction*distanceAlongRay;
      float facing=abs(dot(normalize(p),direction));
      float overlap=smoothstep(.55,.92,facing);
      float green=angular.green*auroraBell(altitudeKm-112.,15.);
      float red=angular.red*angular.beads*auroraBell(altitudeKm-180.,22.);
      float upperSun=mix(.35+.65*angular.highSun,angular.highSun,angular.hemisphere);
      float upper=angular.blue*auroraBell(altitudeKm-330.,29.)*upperSun;
      vec3 darkPurple=vec3(.20,.060,.36);
      vec3 darkRed=vec3(.38,.075,.090);
      vec3 upperColor=mix(mix(darkPurple,darkRed,overlap),darkPurple,angular.hemisphere);
      // Both hemispheres use pale aurora green. Red exists only as sparse dim
      // beads in wave gaps, so it cannot turn the whole green curtain yellow.
      vec3 rgb=green*vec3(.35,.68,.28)+red*vec3(.50,.10,.12)+upper*upperColor;
      float energy=max(rgb.r,max(rgb.g,rgb.b));
      vec3 composite=mix(darkRed,darkPurple,angular.hemisphere);
      float compositeWeight=overlap*mix(.92,.85*angular.highSun,angular.hemisphere);
      rgb=mix(rgb,composite*energy,compositeWeight);
      accumulated+=angular.strength*max(rgb,vec3(0.))*angular.visibility*kp
        *(.025/max(.22,facing))*layerGain;
    }
  }
  return accumulated*2.6;
}
`;

const ATMOSPHERE_VERTEX = `
varying vec3 vN; varying vec3 vW; varying vec3 vLocal;
void main(){vLocal=position;vN=normalize(mat3(modelMatrix)*normal);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}
`;

const ATMOSPHERE_FRAGMENT = `
uniform vec3 uColor; uniform vec3 uSun;
uniform float uOpacity; uniform float uNearFade; uniform float uAurora; uniform float uGlow;
varying vec3 vN; varying vec3 vW; varying vec3 vLocal;
void main(){
  vec3 n=normalize(vN); vec3 viewDir=normalize(cameraPosition-vW);
  float rim=pow(1.-abs(dot(viewDir,n)),2.35);
  float daylight=.32+.68*smoothstep(-.35,.45,dot(n,uSun));
  float alpha=rim*uOpacity*daylight*uNearFade*(1.+uGlow*.16);
  gl_FragColor=vec4(uColor,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const AURORA_VERTEX = `
varying vec3 vWorld;
varying vec3 vCenter, vModelX, vModelY, vModelZ;
void main(){
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  vCenter=modelMatrix[3].xyz;vModelX=modelMatrix[0].xyz;vModelY=modelMatrix[1].xyz;vModelZ=modelMatrix[2].xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
`;

const AURORA_SHELL_FRAGMENT = `${AURORA_GLSL}
uniform float uOpacity;
varying vec3 vWorld;
varying vec3 vCenter, vModelX, vModelY, vModelZ;
void main(){
  vec3 origin=cameraPosition-vCenter;
  vec3 direction=normalize(vWorld-cameraPosition);
  vec3 emission=auroraVolume(origin,direction,vModelX,vModelY,vModelZ);
  float peak=max(emission.r,max(emission.g,emission.b));
  if(peak*uOpacity<.0001)discard;
  gl_FragColor=vec4(emission*uOpacity*.85,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface GasShell {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  layerIndex: number;
  altitudeKm: number;
  baseOpacity: number;
}
interface AuroraOvationMetadata {
  observationTimeUtc: string;
  forecastTimeUtc: string;
  dataKind: "forecast-not-direct-observation";
  grid: { width: number; height: number; spacingDegrees: number };
  statistics: Record<"north" | "south", {
    peakProbabilityPercent: number;
    peakLongitudeDegreesEast: number;
    peakLatitudeDegrees: number;
  }>;
}

export class DetailedEarthAtmosphere {
  readonly group = new THREE.Group();
  private opticalLayers: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>[] = [];
  private gasShells: GasShell[] = [];
  private shellGeometry!: THREE.SphereGeometry;
  private cloudGeometry!: THREE.SphereGeometry;
  private distantShellGeometry!: THREE.SphereGeometry;
  private distantCloudGeometry!: THREE.SphereGeometry;
  private enabled = false;
  private nearFade = 1;
  private currentWindTime = 0;
  private auroraKp = 3;
  private auroraOvationTexture?: THREE.Texture;
  private auroraOvationMetadata: AuroraOvationMetadata | null = null;
  private cloudFade = 0;
  private earthRotation: THREE.Quaternion;

  constructor(earthTilt: THREE.Quaternion, private mobile: boolean) {
    this.earthRotation = earthTilt.clone();
    this.group.name = "detailed-earth-atmosphere";
    this.group.quaternion.copy(earthTilt);
    this.group.visible = false;
    this.shellGeometry = new THREE.SphereGeometry(1, mobile ? 40 : 56, mobile ? 28 : 40);
    const shellGeometry = this.shellGeometry;
    this.distantShellGeometry = new THREE.SphereGeometry(1, mobile ? 32 : 48, mobile ? 20 : 32);
    const sun = new THREE.Vector3(0.65, 0.35, 0.68).normalize();
    for (const layer of ATMOSPHERE_LAYERS) {
      const material = new THREE.ShaderMaterial({
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(layer.color) }, uSun: { value: sun },
          uOpacity: { value: layer.opacity }, uNearFade: { value: 1 }, uGlow: { value: 0 },
        },
        vertexShader: ATMOSPHERE_VERTEX, fragmentShader: ATMOSPHERE_FRAGMENT,
      });
      const mesh = new THREE.Mesh(shellGeometry, material);
      mesh.name = `atmosphere-${layer.id}`;
      const top = altitudeToScene(layer.maxKm);
      mesh.scale.set(EARTH_GEODESY.sceneRadius + top, EARTH_GEODESY.sceneRadius * EARTH_GEODESY.polarRatio + top, EARTH_GEODESY.sceneRadius + top);
      mesh.renderOrder = 8 + this.opticalLayers.length;
      mesh.frustumCulled = false;
      this.opticalLayers.push(mesh);
      this.group.add(mesh);
    }

    // One enclosing mesh performs all 29 altitude samples per ray. This keeps
    // the supplied volumetric model to one draw call instead of 29 overdrawn shells.
    this.cloudGeometry = new THREE.SphereGeometry(1, mobile ? 96 : 128, mobile ? 64 : 96);
    const cloudGeometry = this.cloudGeometry;
    this.distantCloudGeometry = new THREE.SphereGeometry(1, 64, mobile ? 32 : 48);
    // No tropospheric, stratospheric or mesospheric clouds are created.
    const gasDefinitions = [
      { layerIndex: 3, altitudeKm: 413, opacity: 1.15, deck: 6 },
    ];
    for (const definition of gasDefinitions) {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: true,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        // Match the supplied model's emissive color accumulation directly.
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 }, uOpacity: { value: definition.opacity },
          uQuality: { value: mobile ? 0 : 1 }, uAuroraKp: { value: 3 },
          uSun: { value: sun }, uEarthRadius: { value: EARTH_GEODESY.sceneRadius },
          uOvationMap: { value: null }, uOvationReady: { value: 0 },
        },
        vertexShader: AURORA_VERTEX, fragmentShader: AURORA_SHELL_FRAGMENT,
      });
      const cloud = new THREE.Mesh(cloudGeometry, material);
      cloud.name = `aurora-emission-${definition.altitudeKm}km`;
      const altitude = altitudeToScene(definition.altitudeKm);
      cloud.scale.set(EARTH_GEODESY.sceneRadius + altitude, EARTH_GEODESY.sceneRadius * EARTH_GEODESY.polarRatio + altitude, EARTH_GEODESY.sceneRadius + altitude);
      cloud.renderOrder = 26;
      cloud.frustumCulled = false;
      this.gasShells.push({ mesh: cloud, layerIndex: definition.layerIndex, altitudeKm: definition.altitudeKm, baseOpacity: definition.opacity });
      this.group.add(cloud);
    }

    void this.loadAuroraTextures();
  }

  private async loadAuroraTextures(): Promise<void> {
    const loader = new THREE.TextureLoader();
    const [ovation, metadataResponse] = await Promise.all([
      loader.loadAsync(new URL(`${import.meta.env.BASE_URL}textures/aurora-ovation.png`, window.location.href).href),
      fetch(new URL(`${import.meta.env.BASE_URL}data/aurora-ovation.json`, window.location.href)),
    ]);
    if (!metadataResponse.ok) throw new Error("OVATION metadata unavailable");
    const metadata = await metadataResponse.json() as AuroraOvationMetadata;
    ovation.colorSpace = THREE.NoColorSpace;
    ovation.flipY = false;
    ovation.wrapS = THREE.RepeatWrapping;
    ovation.wrapT = THREE.ClampToEdgeWrapping;
    ovation.minFilter = THREE.LinearFilter;
    ovation.magFilter = THREE.LinearFilter;
    ovation.generateMipmaps = false;
    ovation.anisotropy = 1;
    this.auroraOvationTexture = ovation;
    this.auroraOvationMetadata = metadata;
    for (const shell of this.gasShells) {
      shell.mesh.material.uniforms.uOvationMap.value = ovation;
      shell.mesh.material.uniforms.uOvationReady.value = 1;
    }
  }

  setEarthRotation(rotation: THREE.Quaternion): void { this.earthRotation.copy(rotation); }

  setSunDirection(direction: THREE.Vector3): void {
    for (const layer of this.opticalLayers) layer.material.uniforms.uSun.value.copy(direction);
    for (const shell of this.gasShells) shell.mesh.material.uniforms.uSun.value.copy(direction);
  }

  setEnabled(enabled: boolean): void { this.enabled = enabled; this.group.visible = enabled; }

  update(_dt: number, elapsed: number, earthDistance: number, detail: number, lowQuality: boolean): void {
    if (!this.enabled) return;
    this.group.quaternion.copy(this.earthRotation);
    this.currentWindTime = elapsed * ATMOSPHERE_TIME_SCALE;
    this.auroraKp = 2.4 + 4.6 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 0.035), 2);
    for (const shell of this.gasShells) {
      const uniforms = shell.mesh.material.uniforms;
      uniforms.uAuroraKp.value = this.auroraKp;
      uniforms.uOvationMap.value = this.auroraOvationTexture ?? null;
      uniforms.uOvationReady.value = this.auroraOvationTexture ? 1 : 0;
    }
    this.nearFade = THREE.MathUtils.smoothstep(earthDistance, 2.46, 4.1);
    const distantGeometry = earthDistance > 6.2;
    for (const layer of this.opticalLayers) {
      layer.geometry = distantGeometry ? this.distantShellGeometry : this.shellGeometry;
      layer.material.uniforms.uNearFade.value = this.nearFade;
      layer.material.uniforms.uGlow.value = detail;
    }
    this.cloudFade = THREE.MathUtils.smoothstep(earthDistance, 2.47, 6.5);
    for (const shell of this.gasShells) {
      shell.mesh.geometry = distantGeometry ? this.distantCloudGeometry : this.cloudGeometry;
      shell.mesh.visible = this.cloudFade > 0.005;
      const uniforms = shell.mesh.material.uniforms;
      uniforms.uTime.value = elapsed;
      uniforms.uQuality.value = this.mobile || lowQuality ? 0 : 1;
      uniforms.uOpacity.value = shell.baseOpacity * this.cloudFade * (lowQuality ? 0.86 : 1);
    }
  }

  getDiagnostics() {
    return {
      enabled: this.enabled,
      nearFade: Number(this.nearFade.toFixed(3)),
      referenceFrame: "earth-rotating; relative u/v/w only, no duplicate spin",
      displayTimeScale: ATMOSPHERE_TIME_SCALE,
      layers: ATMOSPHERE_LAYERS.map((layer) => ({
        id: layer.id, minKm: layer.minKm, maxKm: layer.maxKm,
        topSceneRadius: Number((EARTH_GEODESY.sceneRadius + altitudeToScene(layer.maxKm)).toFixed(6)),
        opacity: layer.opacity, representativeWindMs: layer.representativeWindMs,
        angularSpeedDegreesPerDisplaySecond: Number(THREE.MathUtils.radToDeg(
          layer.representativeWindMs / ((EARTH_GEODESY.equatorialRadiusMeters + layer.representativeKm * 1000) * Math.cos(Math.PI / 4)) * ATMOSPHERE_TIME_SCALE,
        ).toFixed(6)),
      })),
      aurora: {
        kp: Number(this.auroraKp.toFixed(3)),
        kpRole: "procedural emission modulation only; Kp does not move the OVATION probability field",
        emissionAltitudeKm: [77, 413],
        volumeLayers: 29,
        lowQualityVolumeLayers: 15,
        opticalThermosphereAurora: false,
        northernPalette: "pale aurora green; sparse dim red beads in wave gaps; dark purple only with high-altitude sunlight and face-on overlap",
        southernPalette: "pale aurora green with dim purple upper edge and sparse red beads; dark red face-on composite",
        southernDistribution: "NOAA southern geographic probability grid, including its Southern Ocean and Antarctica structure; not a mirrored northern oval",
        spectralComposition: "Target-image palette: green (.35,.68,.28) at 112±15 km; sparse red beads (.50,.10,.12) at 180±22 km; upper 330±29 km dark purple (.20,.06,.36) or dark red (.38,.075,.09) by hemisphere and facing",
        displayGain: .85,
        blending: "banded emissive layers with sparse red-bead gaps and view-dependent dark purple/red composites; no full yellow or red curtain",
        transitionModel: "12x continuous motion time; along-arc drift plus smooth 180 s poleward expansion; 0.7 s green response and 110 s red afterglow; no playback reset or art-texture swap",
        texturesLoaded: Boolean(this.auroraOvationTexture),
        ovation: {
          loaded: Boolean(this.auroraOvationTexture && this.auroraOvationMetadata),
          source: "NOAA SWPC OVATION 30-90 minute forecast; not a direct observation",
          observationTimeUtc: this.auroraOvationMetadata?.observationTimeUtc ?? null,
          forecastTimeUtc: this.auroraOvationMetadata?.forecastTimeUtc ?? null,
          dataKind: this.auroraOvationMetadata?.dataKind ?? null,
          grid: this.auroraOvationMetadata?.grid ?? null,
          statistics: this.auroraOvationMetadata?.statistics ?? null,
        },
        model: "Supplied 29-layer ray-marched CIE emission model; NOAA activity field, continuous along-arc and poleward motion, ground-occluded front and back intersections",
      },
      atmosphericGasLayers: 5,
      gasShellCount: this.gasShells.length,
      visibleGasShells: this.gasShells.filter((shell) => shell.mesh.visible).length,
      visibleAtmosphericGasLayers: ATMOSPHERE_LAYERS.filter((_, layerIndex) => this.gasShells.some((shell) => shell.layerIndex === layerIndex && shell.mesh.visible)).length,
      gasMotionModel: "one enclosing mesh with 29 altitude samples per ray; no clouds, art textures or runtime weather transport",
      upperGasAltitudesKm: [77, 413],
      cloudModel: { status: "disabled", genera: [], instances: 0, visibleInstances: 0, drawCallsPerFrame: 0 },
      gasLayers: ATMOSPHERE_LAYERS.map((layer, layerIndex) => {
        const shells = this.gasShells.filter((shell) => shell.layerIndex === layerIndex);
        const representation = [
          "optical tropospheric gas only; no clouds",
          "optical stratospheric gas only; no clouds",
          "optical mesospheric gas only; no clouds",
          "29-layer 77–413 km green/red/blue-violet volumetric auroral emission; no clouds",
          "extremely faint hydrogen/helium geocorona; no clouds",
        ][layerIndex];
        return {
          id: layer.id, representation,
          altitudesKm: shells.map((shell) => shell.altitudeKm),
          visibleShells: shells.filter((shell) => shell.mesh.visible).length,
          shellCount: shells.length,
          opacity: shells.map((shell) => Number((shell.mesh.material.uniforms.uOpacity.value as number).toFixed(4))),
        };
      }),
      independentCloudLayers: 0,
      visibleCloudLayers: 0,
      cloudOpacity: 0,
      windParticlePool: 0,
      activeWindParticles: 0,
      integratedWindParticles: 0,
      particleLayerSamples: ATMOSPHERE_LAYERS.map((layer) => ({
        id: layer.id, longitude: null, latitude: null, altitudeKm: null,
      })),
      windTimeSeconds: Number(this.currentWindTime.toFixed(2)),
      ionosphere: "overlaps mesosphere/thermosphere/exosphere; not a sixth temperature layer",
    };
  }
}
