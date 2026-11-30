import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  GALAXY_SUN_RADIUS,
  ProceduralGalaxy,
  BH_S_STARS,
  buildGalaxyDustClouds,
  buildGalaxyStarfield,
  computeSStarsLive,
  computeSunGalacticPos,
  solveKeplerE,
} from "./procedural-galaxy";

const allFinite = (values: Float32Array) => Array.from(values).every((value) => Number.isFinite(value));

describe("procedural galaxy data", () => {
  it("builds deterministic desktop and mobile star populations", () => {
    const desktop = buildGalaxyStarfield(false);
    const mobile = buildGalaxyStarfield(true);
    const desktopAgain = buildGalaxyStarfield(false);
    expect(desktop.count).toBe(34000);
    expect(mobile.count).toBe(16500);
    expect(allFinite(desktop.positions)).toBe(true);
    expect(allFinite(desktop.colors)).toBe(true);
    expect(allFinite(desktop.sizes)).toBe(true);
    expect(allFinite(desktop.omegas)).toBe(true);
    expect(Array.from(desktop.kinds).filter((kind) => kind === 2)).toHaveLength(150);
    expect(new Set(desktop.kinds).size).toBe(4);
    expect(Array.from(desktop.positions.slice(0, 30))).toEqual(Array.from(desktopAgain.positions.slice(0, 30)));
  });

  it("builds bounded dust clouds with valid opacity", () => {
    const desktop = buildGalaxyDustClouds(false);
    const mobile = buildGalaxyDustClouds(true);
    expect(desktop.count).toBe(3200);
    expect(mobile.count).toBe(1400);
    expect(allFinite(desktop.positions)).toBe(true);
    expect(allFinite(desktop.alphas)).toBe(true);
    expect(Math.min(...desktop.alphas)).toBeGreaterThanOrEqual(0.05);
    expect(Math.max(...desktop.alphas)).toBeLessThanOrEqual(0.30);
  });

  it("keeps the Sun on its 9.2-unit orbit with a seamless vertical wave", () => {
    const start = computeSunGalacticPos(0);
    const quarter = computeSunGalacticPos(0.25);
    const later = computeSunGalacticPos(0.5);
    const radius = Math.hypot(start.pos[0], start.pos[2]);
    expect(radius).toBeCloseTo(GALAXY_SUN_RADIUS, 10);
    expect(start.pos[1]).toBeCloseTo(quarter.pos[1], 10);
    expect(later.theta).toBeLessThan(start.theta);
    expect(allFinite(new Float32Array(later.pos))).toBe(true);
  });

  it("animates a reduced mobile galaxy without a WebGL context", () => {
    const renderer = { getPixelRatio: () => 1 } as unknown as THREE.WebGLRenderer;
    const galaxy = new ProceduralGalaxy(true, renderer);
    expect(galaxy.group.visible).toBe(false);
    galaxy.setVisible(true);
    galaxy.resize(800, 44);
    galaxy.update(0.5);
    galaxy.updateCamera(new THREE.PerspectiveCamera());
    const stars = galaxy.group.children.find((child) => child instanceof THREE.Points) as THREE.Points;
    expect((stars.material as THREE.ShaderMaterial).uniforms.uTime.value).toBe(0.5);
    expect((stars.material as THREE.ShaderMaterial).uniforms.uFocalPx.value).toBeGreaterThan(0);
    expect(galaxy.starCount).toBe(16500);
    expect(galaxy.dustCount).toBe(1400);
    expect(() => galaxy.dispose()).not.toThrow();
  });

  it("solves Kepler's equation and computes finite S-star positions and speeds", () => {
    for (const star of BH_S_STARS) {
      const E = solveKeplerE(1.2, star.e);
      expect(E - star.e * Math.sin(E)).toBeCloseTo(1.2, 5);
    }
    const live = computeSStarsLive(2.4);
    expect(live).toHaveLength(5);
    for (const star of live) {
      expect(allFinite(new Float32Array(star.pos))).toBe(true);
      expect(star.speedKmS).toBeGreaterThan(0);
      expect(star.speedFracC).toBeGreaterThanOrEqual(0);
      expect(star.speedFracC).toBeLessThan(1);
    }
  });

  it("reveals the S-star cluster only near the galactic core", () => {
    const renderer = { getPixelRatio: () => 1 } as unknown as THREE.WebGLRenderer;
    const galaxy = new ProceduralGalaxy(true, renderer);
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 10, 32);
    galaxy.updateCamera(camera);
    expect(galaxy.isCoreClose()).toBe(false);
    camera.position.set(0, 1.8, 6.5);
    galaxy.updateCamera(camera);
    expect(galaxy.isCoreClose()).toBe(true);
    expect(galaxy.sStarCount).toBe(5);
    expect(() => galaxy.dispose()).not.toThrow();
  });
});
