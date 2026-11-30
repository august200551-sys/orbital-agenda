import * as THREE from "three";

// Adapted from likeak-lab/deep-earth-3d's procedural Milky Way model.
// The original project uses raw WebGL; this module keeps the data model but
// implements it with Three.js BufferGeometry and GLSL1-compatible shaders.

export const GALAXY_SUN_RADIUS = 9.2;
export const GALAXY_SUN_WAVE_AMP = 0.46;
export const GALAXY_SUN_WAVE_FREQ = 4.0;
export const GALAXY_SUN_PHASE0 = 0.92;
export const GALAXY_YEAR_MYR = 230.0;

interface GalaxyStarfield {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  omegas: Float32Array;
  kinds: Float32Array;
  phases: Float32Array;
  count: number;
}

interface GalaxyDustClouds {
  positions: Float32Array;
  sizes: Float32Array;
  omegas: Float32Array;
  alphas: Float32Array;
  count: number;
}

function makeRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: () => number): number {
  const u1 = Math.max(1e-6, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function omegaForR(radius: number): number {
  return 0.24 / Math.sqrt(Math.max(1.2, radius * 0.25 + 1));
}

export function computeSunGalacticPos(galYears = 0): { pos: [number, number, number]; theta: number } {
  const theta = GALAXY_SUN_PHASE0 - galYears * Math.PI * 2;
  const x = Math.cos(theta) * GALAXY_SUN_RADIUS;
  const z = -Math.sin(theta) * GALAXY_SUN_RADIUS;
  const y = GALAXY_SUN_WAVE_AMP * Math.sin(theta * GALAXY_SUN_WAVE_FREQ + 0.45);
  return { pos: [x, y, z], theta };
}

export function buildGalaxyStarfield(isMobile = false): GalaxyStarfield {
  const rand = makeRng(4207719);
  const totalStars = isMobile ? 16500 : 34000;
  const positions = new Float32Array(totalStars * 3);
  const colors = new Float32Array(totalStars * 3);
  const sizes = new Float32Array(totalStars);
  const omegas = new Float32Array(totalStars);
  const kinds = new Float32Array(totalStars);
  const phases = new Float32Array(totalStars);
  let off = 0;
  const push = (x: number, y: number, z: number, r: number, g: number, b: number, size: number, omega: number, kind: number, phase: number) => {
    const index = off / 10;
    if (index >= totalStars) return;
    positions[index * 3] = x;
    positions[index * 3 + 1] = y;
    positions[index * 3 + 2] = z;
    colors[index * 3] = r;
    colors[index * 3 + 1] = g;
    colors[index * 3 + 2] = b;
    sizes[index] = size;
    omegas[index] = omega;
    kinds[index] = kind;
    phases[index] = phase;
    off += 10;
  };

  const nBulge = Math.floor(totalStars * 0.24);
  const barCos = Math.cos(0.48), barSin = Math.sin(0.48);
  for (let i = 0; i < nBulge; i++) {
    const isBar = rand() < 0.56;
    let x: number, y: number, z: number;
    if (isBar) {
      const bx = gauss(rand) * 2.55;
      const bz = gauss(rand) * 0.88;
      x = bx * barCos + bz * barSin;
      z = -bx * barSin + bz * barCos;
      y = gauss(rand) * (0.52 * Math.exp(-Math.hypot(x, z) * 0.14) + 0.18);
    } else {
      const rad = Math.abs(gauss(rand)) * 1.95;
      const th = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      x = rad * Math.sin(phi) * Math.cos(th);
      z = rad * Math.sin(phi) * Math.sin(th);
      y = rad * Math.cos(phi) * 0.68;
    }
    const rad = Math.hypot(x, z);
    const warm = rand();
    const size = (0.14 + Math.pow(rand(), 3.2) * 0.42) * (rad < 1.8 ? 1.18 : 1);
    push(x, y, z, 0.96 + 0.04 * warm, 0.72 + 0.22 * warm, 0.36 + 0.36 * warm, size, omegaForR(rad), 0, rand() * 6.28);
  }

  const nSpiral = Math.floor(totalStars * 0.56);
  const armAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  const armWeights = [1, 0.72, 1, 0.72];
  for (let i = 0; i < nSpiral; i++) {
    const isOrionSpur = rand() < 0.085;
    let rad: number, theta: number, spread: number;
    if (isOrionSpur) {
      rad = 7.2 + rand() * 3.8;
      const logR = Math.log(Math.max(0.45, rad * 0.42));
      theta = -logR * 2.35 + 0.8 + gauss(rand) * 0.16;
      spread = 0.48;
    } else {
      const aIdx = Math.floor(rand() * 4);
      const u = Math.pow(rand(), 0.78);
      rad = 2 + u * 16.2;
      const logR = Math.log(Math.max(0.45, rad * 0.42));
      const baseTheta = armAngles[aIdx] - logR * 2.28;
      spread = (0.16 + 0.18 * (rad / 18)) / armWeights[aIdx];
      theta = baseTheta + gauss(rand) * spread;
    }
    const x = Math.cos(theta) * rad + gauss(rand) * 0.22;
    const z = Math.sin(theta) * rad + gauss(rand) * 0.22;
    const thick = 0.18 + 0.28 * Math.exp(-rad * 0.12) + 0.14 * (rad / 18);
    const y = gauss(rand) * thick;

    const pop = rand();
    let cr: number, cg: number, cb: number, size: number, kind = 0;
    if (pop < 0.032 && rad > 3.2 && rad < 15.2) {
      cr = 0.98;
      cg = 0.34 + rand() * 0.22;
      cb = 0.62 + rand() * 0.28;
      size = 0.85 + rand() * 1.45;
      kind = 1;
    } else if (pop < 0.42) {
      cr = 0.56 + rand() * 0.34;
      cg = 0.74 + rand() * 0.22;
      cb = 1;
      size = 0.12 + Math.pow(rand(), 3.6) * 0.48;
    } else if (pop < 0.78) {
      cr = 0.92 + rand() * 0.08;
      cg = 0.90 + rand() * 0.08;
      cb = 0.82 + rand() * 0.16;
      size = 0.10 + Math.pow(rand(), 3.2) * 0.34;
    } else {
      cr = 1;
      cg = 0.72 + rand() * 0.16;
      cb = 0.45 + rand() * 0.18;
      size = 0.12 + Math.pow(rand(), 3) * 0.36;
    }
    push(x, y, z, cr, cg, cb, size, omegaForR(rad), kind, rand() * 6.28);
  }

  const nHalo = Math.floor(totalStars * 0.13);
  for (let i = 0; i < nHalo; i++) {
    const isGlobular = i < 150;
    const rad = isGlobular ? 2.8 + Math.pow(rand(), 0.7) * 14.5 : 1.5 + Math.pow(rand(), 0.65) * 19.5;
    const th = rand() * Math.PI * 2;
    const cosPhi = isGlobular ? 2 * rand() - 1 : gauss(rand) * 0.26;
    const clampedCos = Math.max(-0.98, Math.min(0.98, cosPhi));
    const sinPhi = Math.sqrt(Math.max(0, 1 - clampedCos * clampedCos));
    const x = rad * sinPhi * Math.cos(th);
    const z = rad * sinPhi * Math.sin(th);
    const y = rad * clampedCos * (isGlobular ? 0.72 : 0.48);
    if (isGlobular) {
      push(x, y, z, 1, 0.86, 0.62, 0.44 + rand() * 0.32, omegaForR(rad) * 0.45, 2, rand() * 6.28);
    } else {
      const tint = rand();
      push(x, y, z, 0.78 + 0.22 * tint, 0.82 + 0.14 * tint, 0.92 - 0.18 * tint, 0.10 + rand() * 0.18, omegaForR(rad) * 0.8, 0, rand() * 6.28);
    }
  }

  const remaining = Math.max(0, totalStars - Math.floor(off / 10));
  const nM31 = Math.floor(remaining * 0.44);
  const nLMC = Math.floor(remaining * 0.30);
  const nSMC = Math.floor(remaining * 0.14);
  const nBg = remaining - nM31 - nLMC - nSMC;
  const m31C = [24, 12.5, -24.5];
  for (let i = 0; i < nM31; i++) {
    const rad = Math.pow(rand(), 1.35) * 4.4;
    const arm = (i & 1) * Math.PI;
    const th = arm + Math.log(Math.max(0.2, rad)) * 2.4 + gauss(rand) * 0.42;
    const lx = Math.cos(th) * rad;
    const lz = Math.sin(th) * rad;
    const ly = gauss(rand) * (0.28 * Math.exp(-rad * 0.5) + 0.06);
    const x = m31C[0] + lx * 0.82 - ly * 0.57;
    const y = m31C[1] + lx * 0.45 + ly * 0.76 + lz * 0.46;
    const z = m31C[2] - lx * 0.34 + lz * 0.88;
    const core = Math.exp(-rad * 0.85);
    push(x, y, z, 0.86 + 0.14 * core, 0.82 + 0.12 * core, 0.98 - 0.28 * core, 0.16 + core * 0.38, 0, 3, rand() * 6.28);
  }

  const lmcC = [-13.5, -10.8, 12.2];
  for (let i = 0; i < nLMC; i++) {
    const x = lmcC[0] + gauss(rand) * 1.55;
    const y = lmcC[1] + gauss(rand) * 0.85;
    const z = lmcC[2] + gauss(rand) * 1.15;
    const isH2 = rand() < 0.08;
    push(x, y, z, isH2 ? 0.98 : 0.72 + rand() * 0.25, isH2 ? 0.42 : 0.78 + rand() * 0.20, isH2 ? 0.72 : 1, isH2 ? 0.55 : 0.14 + rand() * 0.22, 0, 3, rand() * 6.28);
  }

  const smcC = [-8.6, -13.2, 14.8];
  for (let i = 0; i < nSMC; i++) {
    push(smcC[0] + gauss(rand) * 0.85, smcC[1] + gauss(rand) * 0.65, smcC[2] + gauss(rand) * 0.75, 0.78 + rand() * 0.20, 0.82 + rand() * 0.15, 1, 0.14 + rand() * 0.18, 0, 3, rand() * 6.28);
  }

  for (let i = 0; i < nBg; i++) {
    const th = rand() * Math.PI * 2;
    const u = 2 * rand() - 1;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const dist = 56 + rand() * 32;
    const tint = rand();
    push(dist * s * Math.cos(th), dist * u, dist * s * Math.sin(th), 0.76 + 0.24 * tint, 0.82 + 0.16 * tint, 0.94 - 0.14 * tint, 0.24 + rand() * 0.34, 0, 3, rand() * 6.28);
  }

  return { positions, colors, sizes, omegas, kinds, phases, count: Math.floor(off / 10) };
}

export function buildGalaxyDustClouds(isMobile = false): GalaxyDustClouds {
  const rand = makeRng(8842109);
  const count = isMobile ? 1400 : 3200;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const omegas = new Float32Array(count);
  const alphas = new Float32Array(count);
  const armAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (let i = 0; i < count; i++) {
    const aIdx = i % 4;
    const rad = 2.4 + Math.pow(rand(), 0.85) * 14.2;
    const logR = Math.log(Math.max(0.45, rad * 0.42));
    const theta = armAngles[aIdx] - logR * 2.28 + 0.26 + gauss(rand) * 0.13;
    const x = Math.cos(theta) * rad + gauss(rand) * 0.26;
    const z = Math.sin(theta) * rad + gauss(rand) * 0.26;
    const y = gauss(rand) * 0.14;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    sizes[i] = 1.05 + rand() * 1.85;
    omegas[i] = omegaForR(rad);
    alphas[i] = Math.max(0.05, (0.14 + rand() * 0.16) * (1 - Math.max(0, rad - 12) / 6));
  }
  return { positions, sizes, omegas, alphas, count };
}

const DISK_VERTEX = `
varying vec2 vDiskXZ;
varying vec3 vWorldPos;
void main() {
  vDiskXZ = position.xy;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const DISK_FRAGMENT = `
precision highp float;
varying vec2 vDiskXZ;
varying vec3 vWorldPos;
uniform vec3 uCamPos;
uniform float uGalAngle;
uniform float uSlabY;
uniform float uSlabWeight;
uniform float uOpacity;
const float PI = 3.14159265359;
float hash2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise2(p); p = p * 2.05 + vec2(3.1, 1.7); a *= 0.5; }
  return v;
}
void main() {
  float r = length(vDiskXZ);
  if (r > 20.5) discard;
  float rotAng = uGalAngle * (0.24 / sqrt(max(1.2, r * 0.25 + 1.0)));
  float cR = cos(rotAng), sR = sin(rotAng);
  vec2 p = vec2(vDiskXZ.x * cR + vDiskXZ.y * sR, -vDiskXZ.x * sR + vDiskXZ.y * cR);
  float theta = atan(p.y, p.x);
  float barAng = 0.48;
  vec2 bp = vec2(p.x * cos(barAng) - p.y * sin(barAng), p.x * sin(barAng) + p.y * cos(barAng));
  float barR = length(vec2(bp.x * 0.48, bp.y * 1.45));
  float barGlow = exp(-barR * 0.52) * 0.92;
  float coreGlow = exp(-r * 0.42) * 1.15 + exp(-r * r * 0.35) * 0.85;
  float logR = log(max(0.45, r * 0.42));
  float spiralPhase = theta * 2.0 + logR * 4.55;
  float majorArms = pow(0.5 + 0.5 * cos(spiralPhase), 2.4);
  float minorArms = pow(0.5 + 0.5 * cos(spiralPhase + PI), 3.4) * 0.62;
  float orionSpur = exp(-pow((r - 9.2) * 0.36, 2.0)) * pow(0.5 + 0.5 * cos(theta + logR * 2.35 - 0.8), 4.0) * 0.48;
  float turb = fbm(p * 0.32 + vec2(2.4, -1.9));
  float fine = fbm(p * 0.92 - vec2(turb * 1.8));
  float radialEnv = smoothstep(0.6, 3.8, r) * exp(-max(0.0, r - 3.0) * 0.145) * smoothstep(20.5, 14.5, r);
  float armDensity = (majorArms + minorArms + orionSpur) * radialEnv * (0.55 + 0.85 * turb);
  float dustRidge = pow(0.5 + 0.5 * cos(spiralPhase - 0.58), 5.0) * radialEnv * smoothstep(0.32, 0.72, fine);
  armDensity *= (1.0 - dustRidge * 0.42);
  float scaleH = mix(1.45, 0.38, smoothstep(1.5, 9.0, r));
  float vertFalloff = exp(-(uSlabY * uSlabY) / max(0.04, scaleH * scaleH));
  vec3 coreCol = vec3(1.0, 0.88, 0.66);
  vec3 barCol = vec3(0.96, 0.72, 0.42);
  vec3 armBlue = vec3(0.34, 0.58, 1.0);
  vec3 armCyan = vec3(0.56, 0.78, 1.0);
  vec3 h2Pink = vec3(0.96, 0.36, 0.64);
  float h2Mask = smoothstep(0.62, 0.88, fine * (0.45 + majorArms * 0.75)) * radialEnv;
  vec3 diskCol = mix(armBlue, armCyan, smoothstep(0.3, 0.85, turb));
  diskCol = mix(diskCol, h2Pink, h2Mask * 0.46);
  vec3 col = coreCol * (coreGlow * 0.42) + barCol * barGlow * 0.36 + diskCol * armDensity * 0.68;
  vec3 viewDir = normalize(uCamPos - vWorldPos);
  float grazing = 0.38 + 0.62 * smoothstep(0.02, 0.34, abs(viewDir.y));
  float intensity = vertFalloff * uSlabWeight * grazing * uOpacity;
  vec3 outCol = col * intensity;
  float alpha = clamp(length(outCol) * 0.75, 0.0, 0.85);
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(outCol, alpha);
}`;

const STAR_VERTEX = `
attribute vec3 starColor;
attribute float starSize;
attribute float starOmega;
attribute float starKind;
attribute float starPhase;
uniform float uGalAngle;
uniform float uTime;
uniform float uPixelRatio;
uniform float uFocalPx;
varying vec3 vColor;
varying float vKind;
varying float vTwinkle;
varying float vAtten;
void main() {
  float ang = uGalAngle * starOmega;
  float ca = cos(ang), sa = sin(ang);
  vec3 localPos = starKind > 2.5 ? position : vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
  vec4 mvPosition = modelViewMatrix * vec4(localPos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float d = max(0.8, -mvPosition.z);
  float isNebula = step(0.5, starKind) * (1.0 - step(1.5, starKind));
  float isGlobular = step(1.5, starKind) * (1.0 - step(2.5, starKind));
  float scale = isNebula > 0.5 ? 1.05 : (isGlobular > 0.5 ? 0.92 : 0.62);
  float minPx = (isNebula + isGlobular) > 0.5 ? 2.4 * uPixelRatio : 1.15 * uPixelRatio;
  float maxPx = isNebula > 0.5 ? 58.0 * uPixelRatio : 18.0 * uPixelRatio;
  gl_PointSize = clamp((starSize * scale * uFocalPx) / d, minPx, maxPx);
  vColor = starColor;
  vKind = starKind;
  vTwinkle = 0.84 + 0.16 * sin(uTime * 1.9 + starPhase);
  vAtten = starKind > 0.5 ? 1.0 : mix(0.28, 0.88, smoothstep(0.6, 5.2, length(localPos.xz)));
}`;

const STAR_FRAGMENT = `
precision highp float;
varying vec3 vColor;
varying float vKind;
varying float vTwinkle;
varying float vAtten;
uniform float uOpacity;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float intensity;
  vec3 col = vColor;
  if (vKind > 0.5 && vKind < 1.5) {
    intensity = pow(1.0 - r2, 2.3) * 0.26;
  } else if (vKind >= 1.5 && vKind < 2.5) {
    intensity = exp(-r2 * 5.2) * 0.85 + pow(1.0 - r2, 2.2) * 0.22;
  } else {
    float core = exp(-r2 * 12.5);
    float halo = pow(1.0 - r2, 3.0) * 0.28;
    intensity = (core + halo) * vTwinkle * vAtten;
    col = mix(vColor, vec3(1.0, 0.98, 0.95), core * 0.42);
  }
  gl_FragColor = vec4(col * intensity * uOpacity, intensity * uOpacity);
}`;

const DUST_VERTEX = `
attribute float dustSize;
attribute float dustOmega;
attribute float dustAlpha;
uniform float uGalAngle;
uniform float uPixelRatio;
uniform float uFocalPx;
varying float vAlpha;
void main() {
  float ang = uGalAngle * dustOmega;
  float ca = cos(ang), sa = sin(ang);
  vec3 pos = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca);
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float d = max(1.2, -mvPosition.z);
  gl_PointSize = clamp((dustSize * uFocalPx) / d, 3.0 * uPixelRatio, 92.0 * uPixelRatio);
  vAlpha = dustAlpha * smoothstep(1.2, 4.2, d);
}`;

const DUST_FRAGMENT = `
precision highp float;
varying float vAlpha;
uniform float uOpacity;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float soft = pow(1.0 - r2, 2.2);
  gl_FragColor = vec4(vec3(0.055, 0.032, 0.024), soft * vAlpha * uOpacity);
}`;

export interface SStarDefinition {
  key: string;
  name: string;
  a: number;
  e: number;
  incDeg: number;
  raanDeg: number;
  argDeg: number;
  periodSec: number;
  phase0: number;
  peakKmS: number;
  size: number;
  color: [number, number, number];
}

export const BH_S_STARS: SStarDefinition[] = [
  { key: "s2", name: "S2 (S0-2)", a: 2.35, e: 0.81, incDeg: 46, raanDeg: 28, argDeg: 62, periodSec: 8.8, phase0: 0.25, peakKmS: 7650, size: 0.14, color: [0.68, 0.90, 1.00] },
  { key: "s62", name: "S62", a: 2.05, e: 0.82, incDeg: 68, raanDeg: 145, argDeg: -38, periodSec: 6.4, phase0: 2.80, peakKmS: 24800, size: 0.11, color: [0.96, 0.95, 1.00] },
  { key: "s38", name: "S38", a: 2.75, e: 0.78, incDeg: 32, raanDeg: -72, argDeg: 118, periodSec: 11.4, phase0: 4.35, peakKmS: 6200, size: 0.11, color: [1.00, 0.86, 0.62] },
  { key: "s14", name: "S14", a: 3.10, e: 0.84, incDeg: 78, raanDeg: 215, argDeg: 22, periodSec: 13.8, phase0: 1.55, peakKmS: 8900, size: 0.10, color: [0.78, 0.84, 1.00] },
  { key: "s55", name: "S55", a: 2.55, e: 0.72, incDeg: 24, raanDeg: -148, argDeg: -85, periodSec: 9.8, phase0: 5.20, peakKmS: 5100, size: 0.10, color: [1.00, 0.74, 0.56] },
];

export function solveKeplerE(M: number, e: number): number {
  const twoPi = Math.PI * 2;
  const mWrap = ((M % twoPi) + twoPi) % twoPi;
  let E = mWrap + e * Math.sin(mWrap) * (1 + e * Math.cos(mWrap));
  for (let i = 0; i < 5; i++) {
    const f = E - e * Math.sin(E) - mWrap;
    const fp = 1 - e * Math.cos(E);
    E -= f / Math.max(1e-5, fp);
  }
  return E;
}

function sStarBasis(star: SStarDefinition): { P: [number, number, number]; Q: [number, number, number] } {
  const d2r = Math.PI / 180;
  const i = star.incDeg * d2r;
  const o = star.raanDeg * d2r;
  const w = star.argDeg * d2r;
  const ci = Math.cos(i), si = Math.sin(i);
  const co = Math.cos(o), so = Math.sin(o);
  const cw = Math.cos(w), sw = Math.sin(w);
  return {
    P: [co * cw - so * sw * ci, sw * si, so * cw + co * sw * ci],
    Q: [-co * sw - so * cw * ci, cw * si, -so * sw + co * cw * ci],
  };
}

export function computeSStarPosAtE(star: SStarDefinition, E: number): { pos: [number, number, number]; r: number } {
  const { P, Q } = sStarBasis(star);
  const xOrb = star.a * (Math.cos(E) - star.e);
  const yOrb = star.a * Math.sqrt(Math.max(0.01, 1 - star.e * star.e)) * Math.sin(E);
  const pos: [number, number, number] = [
    P[0] * xOrb + Q[0] * yOrb,
    P[1] * xOrb + Q[1] * yOrb,
    P[2] * xOrb + Q[2] * yOrb,
  ];
  return { pos, r: Math.hypot(...pos) };
}

export function computeSStarsLive(timeSec: number) {
  return BH_S_STARS.map((star) => {
    const M = star.phase0 + timeSec / star.periodSec * Math.PI * 2;
    const E = solveKeplerE(M, star.e);
    const { pos, r } = computeSStarPosAtE(star, E);
    const rPeri = star.a * (1 - star.e);
    const vNorm = Math.sqrt(Math.max(0.02, (2 / Math.max(0.1, r) - 1 / star.a) / (2 / rPeri - 1 / star.a)));
    const speedKmS = star.peakKmS * vNorm;
    return { ...star, E, M, pos, r, speedKmS, speedFracC: speedKmS / 299792.458 };
  });
}

export function buildSStarOrbitRing(star: SStarDefinition, segs = 72): Float32Array {
  const positions = new Float32Array((segs + 1) * 3);
  for (let i = 0; i <= segs; i++) {
    const E = i / segs * Math.PI * 2;
    const { pos } = computeSStarPosAtE(star, E);
    positions.set(pos, i * 3);
  }
  return positions;
}

export function buildSStarTrail(star: SStarDefinition, timeSec: number, segs = 36): Float32Array {
  const positions = new Float32Array((segs + 1) * 3);
  const spanM = 0.62;
  const M0 = star.phase0 + timeSec / star.periodSec * Math.PI * 2;
  for (let i = 0; i <= segs; i++) {
    const E = solveKeplerE(M0 - i / segs * spanM, star.e);
    const { pos } = computeSStarPosAtE(star, E);
    positions.set(pos, i * 3);
  }
  return positions;
}

const BLACK_HOLE_VERTEX = `
uniform vec3 uCenter;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform float uSize;
varying vec2 vUv;
void main() {
  vUv = position.xy;
  vec3 world = uCenter + uCamRight * (position.x * uSize) + uCamUp * (position.y * uSize);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
}`;

const BLACK_HOLE_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uTiltSin;
uniform float uOpacity;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float rShadow = 0.225;
  float absTilt = abs(uTiltSin);
  float tiltSign = uTiltSin >= 0.0 ? 1.0 : -1.0;
  float shadowMask = smoothstep(rShadow + 0.015, rShadow - 0.012, r);
  float photonR = rShadow * 1.055;
  float photonRing = exp(-pow((r - photonR) * 44.0, 2.0)) * 1.48;
  float pRot = -uTime * 0.72;
  vec2 pSpin = vec2(vUv.x * cos(pRot) - vUv.y * sin(pRot), vUv.x * sin(pRot) + vUv.y * cos(pRot));
  float ringNoise = 0.74 + 0.36 * (0.5 + 0.5 * sin(dot(pSpin, vec2(12.9898, 78.233)) * 43758.5453));
  float dopplerRing = 0.72 + 0.48 * clamp(-vUv.x / max(0.06, r), -1.0, 1.0);
  float photonI = photonRing * ringNoise * dopplerRing;
  float edgeWeight = 1.0 - smoothstep(0.15, 0.85, absTilt);
  float archBand = exp(-pow((r - (rShadow + 0.072)) * 16.5, 2.0)) * smoothstep(rShadow - 0.008, rShadow + 0.024, r);
  float polarMask = pow(abs(vUv.y) / max(0.06, r), 0.75);
  float archI = archBand * (0.28 + 0.82 * polarMask) * (0.35 + 0.95 * edgeWeight) * dopplerRing;
  float diskScaleY = mix(0.165, 0.92, pow(absTilt, 0.82));
  vec2 dPos = vec2(vUv.x, vUv.y / diskScaleY);
  float rDisk = length(dPos);
  float diskIn = smoothstep(rShadow * 1.06, rShadow * 1.48, rDisk);
  float diskOut = smoothstep(0.98, 0.42, rDisk);
  float diskRings = 0.62 + 0.38 * sin(rDisk * 38.0 - uTime * 1.8);
  float swirlAng = -uTime * 0.82 - 4.4 / max(0.28, rDisk);
  float cSw = cos(swirlAng), sSw = sin(swirlAng);
  vec2 dRot = vec2(dPos.x * cSw - dPos.y * sSw, dPos.x * sSw + dPos.y * cSw);
  float diskPlasma = 0.5 + 0.5 * sin(dot(dRot, vec2(12.9898, 78.233)) * 43758.5453);
  float diskSwirl = smoothstep(0.24, 0.84, diskPlasma) * diskRings;
  float dopplerDisk = mix(0.46, 1.62, smoothstep(-0.85, 0.85, -dPos.x / max(0.18, rDisk)));
  float isFrontHalf = smoothstep(0.055, -0.045, vUv.y * tiltSign);
  float shadowOcclude = mix(1.0 - shadowMask, 1.0, isFrontHalf);
  float diskI = diskIn * diskOut * (0.34 + 0.88 * diskSwirl) * dopplerDisk * shadowOcclude * (1.28 - 0.26 * absTilt);
  float outerHalo = exp(-max(0.0, r - rShadow) * 4.8) * 0.34 * (1.0 - shadowMask * 0.88);
  float totalLight = photonI + archI + diskI + outerHalo;
  vec3 colHot = vec3(1.00, 0.97, 0.88);
  vec3 colGold = vec3(1.00, 0.66, 0.20);
  vec3 colCrimson = vec3(0.92, 0.24, 0.05);
  float heat = clamp(totalLight * 0.62 + dopplerDisk * 0.22 - rDisk * 0.24, 0.0, 1.0);
  vec3 plasmaCol = mix(colCrimson, colGold, smoothstep(0.12, 0.56, heat));
  plasmaCol = mix(plasmaCol, colHot, smoothstep(0.56, 1.05, heat));
  vec3 glowRgb = (plasmaCol * totalLight) / (vec3(1.0) + plasmaCol * totalLight * 0.42);
  float glowAlpha = clamp(totalLight * 0.88, 0.0, 0.98);
  float finalAlpha = clamp(max(shadowMask, glowAlpha), 0.0, 1.0) * uOpacity;
  if (finalAlpha < 0.004) discard;
  float frontGlowOverShadow = clamp((diskI * isFrontHalf + photonI) * 1.15, 0.0, 1.0);
  vec3 shadowBase = mix(vec3(0.003, 0.004, 0.009), glowRgb, frontGlowOverShadow);
  vec3 finalRgb = mix(glowRgb, shadowBase, shadowMask);
  gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), finalAlpha);
}`;

export class ProceduralGalaxy {
  readonly group = new THREE.Group();
  readonly starCount: number;
  readonly dustCount: number;
  readonly sStarCount = BH_S_STARS.length;
  private elapsed = 0;
  private materials: THREE.ShaderMaterial[] = [];
  private sun: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private sStarGroup = new THREE.Group();
  private sStarPoints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sStarTrails: { star: SStarDefinition; line: THREE.Line }[] = [];
  private blackHoleMaterial: THREE.ShaderMaterial;
  private coreClose = false;

  constructor(mobile: boolean, renderer: THREE.WebGLRenderer) {
    this.group.name = "procedural-galaxy";
    this.group.visible = false;
    const starfield = buildGalaxyStarfield(mobile);
    const dust = buildGalaxyDustClouds(mobile);
    this.starCount = starfield.count;
    this.dustCount = dust.count;
    const pixelRatio = renderer.getPixelRatio();

    const slabs = [
      { y: -0.95, weight: 0.10 },
      { y: -0.52, weight: 0.19 },
      { y: -0.22, weight: 0.27 },
      { y: 0, weight: 0.34 },
      { y: 0.22, weight: 0.27 },
      { y: 0.52, weight: 0.19 },
      { y: 0.95, weight: 0.10 },
    ];
    const diskGeometry = new THREE.PlaneGeometry(41, 41);
    for (const slab of slabs) {
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uCamPos: { value: new THREE.Vector3() },
          uGalAngle: { value: 0 },
          uSlabY: { value: slab.y },
          uSlabWeight: { value: slab.weight },
          uOpacity: { value: 0.95 },
        },
        vertexShader: DISK_VERTEX,
        fragmentShader: DISK_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(diskGeometry, material);
      mesh.position.y = slab.y;
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = -2;
      mesh.frustumCulled = false;
      this.materials.push(material);
      this.group.add(mesh);
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starfield.positions, 3));
    starGeometry.setAttribute("starColor", new THREE.BufferAttribute(starfield.colors, 3));
    starGeometry.setAttribute("starSize", new THREE.BufferAttribute(starfield.sizes, 1));
    starGeometry.setAttribute("starOmega", new THREE.BufferAttribute(starfield.omegas, 1));
    starGeometry.setAttribute("starKind", new THREE.BufferAttribute(starfield.kinds, 1));
    starGeometry.setAttribute("starPhase", new THREE.BufferAttribute(starfield.phases, 1));
    const starMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uGalAngle: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: pixelRatio },
        uFocalPx: { value: 500 }, uOpacity: { value: 1 },
      },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const stars = new THREE.Points(starGeometry, starMaterial);
    stars.frustumCulled = false;
    stars.renderOrder = 2;
    this.materials.push(starMaterial);
    this.group.add(stars);

    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dust.positions, 3));
    dustGeometry.setAttribute("dustSize", new THREE.BufferAttribute(dust.sizes, 1));
    dustGeometry.setAttribute("dustOmega", new THREE.BufferAttribute(dust.omegas, 1));
    dustGeometry.setAttribute("dustAlpha", new THREE.BufferAttribute(dust.alphas, 1));
    const dustMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uGalAngle: { value: 0 }, uPixelRatio: { value: pixelRatio },
        uFocalPx: { value: 500 }, uOpacity: { value: 0.92 },
      },
      vertexShader: DUST_VERTEX,
      fragmentShader: DUST_FRAGMENT,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const dustPoints = new THREE.Points(dustGeometry, dustMaterial);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 1;
    this.materials.push(dustMaterial);
    this.group.add(dustPoints);

    const orbitPositions: number[] = [];
    for (let i = 0; i <= 320; i++) {
      const theta = i / 320 * Math.PI * 2;
      orbitPositions.push(
        Math.cos(theta) * GALAXY_SUN_RADIUS,
        GALAXY_SUN_WAVE_AMP * Math.sin(theta * GALAXY_SUN_WAVE_FREQ + 0.45),
        -Math.sin(theta) * GALAXY_SUN_RADIUS,
      );
    }
    const orbitGeometry = new THREE.BufferGeometry();
    orbitGeometry.setAttribute("position", new THREE.Float32BufferAttribute(orbitPositions, 3));
    const orbit = new THREE.Line(orbitGeometry, new THREE.LineBasicMaterial({ color: 0xf0b84c, transparent: true, opacity: 0.64, depthWrite: false }));
    orbit.renderOrder = 3;
    this.group.add(orbit);

    this.sun = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }),
    );
    this.sun.renderOrder = 4;
    this.group.add(this.sun);

    this.sStarGroup.name = "sgr-a-s-stars";
    this.sStarGroup.visible = false;
    this.group.add(this.sStarGroup);
    const sStarPositions = new Float32Array(BH_S_STARS.length * 3);
    const sStarColors = new Float32Array(BH_S_STARS.length * 3);
    const sStarSizes = new Float32Array(BH_S_STARS.length);
    const sStarOmegas = new Float32Array(BH_S_STARS.length);
    const sStarKinds = new Float32Array(BH_S_STARS.length);
    const sStarPhases = new Float32Array(BH_S_STARS.length);
    BH_S_STARS.forEach((star, index) => {
      sStarColors.set(star.color, index * 3);
      sStarSizes[index] = star.size;
      sStarPhases[index] = star.phase0;
      const orbitGeometry = new THREE.BufferGeometry();
      orbitGeometry.setAttribute("position", new THREE.BufferAttribute(buildSStarOrbitRing(star), 3));
      const orbit = new THREE.Line(orbitGeometry, new THREE.LineBasicMaterial({
        color: new THREE.Color(...star.color), transparent: true, opacity: star.key === "s2" ? 0.32 : 0.20, depthWrite: false,
      }));
      this.sStarGroup.add(orbit);
      const trailGeometry = new THREE.BufferGeometry();
      trailGeometry.setAttribute("position", new THREE.BufferAttribute(buildSStarTrail(star, 0).slice(), 3).setUsage(THREE.DynamicDrawUsage));
      const trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({
        color: new THREE.Color(...star.color), transparent: true, opacity: star.key === "s2" ? 0.86 : 0.64, depthWrite: false,
      }));
      this.sStarTrails.push({ star, line: trail });
      this.sStarGroup.add(trail);
    });
    const sStarGeometry = new THREE.BufferGeometry();
    sStarGeometry.setAttribute("position", new THREE.BufferAttribute(sStarPositions, 3).setUsage(THREE.DynamicDrawUsage));
    sStarGeometry.setAttribute("starColor", new THREE.BufferAttribute(sStarColors, 3));
    sStarGeometry.setAttribute("starSize", new THREE.BufferAttribute(sStarSizes, 1).setUsage(THREE.DynamicDrawUsage));
    sStarGeometry.setAttribute("starOmega", new THREE.BufferAttribute(sStarOmegas, 1));
    sStarGeometry.setAttribute("starKind", new THREE.BufferAttribute(sStarKinds, 1));
    sStarGeometry.setAttribute("starPhase", new THREE.BufferAttribute(sStarPhases, 1));
    const sStarMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uGalAngle: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: pixelRatio },
        uFocalPx: { value: 500 }, uOpacity: { value: 1 },
      },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.sStarPoints = new THREE.Points(sStarGeometry, sStarMaterial);
    this.sStarPoints.frustumCulled = false;
    this.sStarPoints.renderOrder = 7;
    this.sStarGroup.add(this.sStarPoints);
    this.materials.push(sStarMaterial);

    this.blackHoleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCenter: { value: new THREE.Vector3() },
        uCamRight: { value: new THREE.Vector3(1, 0, 0) },
        uCamUp: { value: new THREE.Vector3(0, 1, 0) },
        uSize: { value: 2.4 }, uTime: { value: 0 }, uTiltSin: { value: 0.3 }, uOpacity: { value: 1 },
      },
      vertexShader: BLACK_HOLE_VERTEX,
      fragmentShader: BLACK_HOLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
    });
    const blackHole = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.blackHoleMaterial);
    blackHole.renderOrder = 6;
    blackHole.frustumCulled = false;
    this.group.add(blackHole);
    this.materials.push(this.blackHoleMaterial);
  }

  resize(height: number, fovDegrees: number): void {
    const focalPx = height / (2 * Math.tan(THREE.MathUtils.degToRad(fovDegrees / 2)));
    for (const material of this.materials) {
      if (material.uniforms.uFocalPx) material.uniforms.uFocalPx.value = focalPx;
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    const galAngle = this.elapsed * 0.045;
    for (const material of this.materials) {
      if (material.uniforms.uGalAngle) material.uniforms.uGalAngle.value = galAngle;
      if (material.uniforms.uTime) material.uniforms.uTime.value = this.elapsed;
    }
    const { pos } = computeSunGalacticPos(this.elapsed / 90);
    this.sun.position.set(pos[0], pos[1], pos[2]);
    const liveSStars = computeSStarsLive(this.elapsed);
    const positions = this.sStarPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
    const sizes = this.sStarPoints.geometry.getAttribute("starSize") as THREE.BufferAttribute;
    liveSStars.forEach((star, index) => {
      positions.setXYZ(index, star.pos[0], star.pos[1], star.pos[2]);
      sizes.setX(index, star.size * (1 + star.speedFracC * 4.5));
      const trail = this.sStarTrails[index].line.geometry.getAttribute("position") as THREE.BufferAttribute;
      trail.array.set(buildSStarTrail(this.sStarTrails[index].star, this.elapsed));
      trail.needsUpdate = true;
    });
    positions.needsUpdate = true;
    sizes.needsUpdate = true;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  updateCamera(camera: THREE.PerspectiveCamera): void {
    for (const material of this.materials) {
      if (material.uniforms.uCamPos) material.uniforms.uCamPos.value.copy(camera.position);
    }
    const distance = camera.position.length();
    this.coreClose = distance < 16;
    this.sStarGroup.visible = this.coreClose;
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    this.blackHoleMaterial.uniforms.uCamRight.value.copy(right);
    this.blackHoleMaterial.uniforms.uCamUp.value.copy(up);
    this.blackHoleMaterial.uniforms.uTiltSin.value = THREE.MathUtils.clamp(camera.position.y / Math.max(0.5, distance), -0.94, 0.94);
  }

  isCoreClose(): boolean {
    return this.coreClose;
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
  }
}
