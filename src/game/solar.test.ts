import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { setSolarDirectionEcliptic, solarDeclination, solarEclipticLongitude } from "./solar";

const OBLIQUITY = THREE.MathUtils.degToRad(23.44);
const TILT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -OBLIQUITY);
const NORTH_AXIS = new THREE.Vector3(0, 1, 0).applyQuaternion(TILT).normalize();

function directionAt(day: number): { sun: THREE.Vector3; declination: number } {
  const declination = solarDeclination(day);
  const longitude = solarEclipticLongitude(day, declination, OBLIQUITY);
  return { sun: setSolarDirectionEcliptic(longitude, new THREE.Vector3()), declination };
}

describe("seasonal sunlight geometry", () => {
  it.each([0, 91.25, 182.5, 273.75, 364.999])("keeps the Sun in the ecliptic and matches declination at day %s", (day) => {
    const { sun, declination } = directionAt(day);
    expect(sun.y).toBeCloseTo(0, 12);
    expect(sun.length()).toBeCloseTo(1, 12);
    expect(NORTH_AXIS.dot(sun)).toBeCloseTo(Math.sin(declination), 12);
  });

  it("gives Antarctica summer polar day and winter polar night, not permanent daylight", () => {
    const summerSouthIllumination = NORTH_AXIS.clone().negate().dot(directionAt(0).sun);
    const winterSouthIllumination = NORTH_AXIS.clone().negate().dot(directionAt(182.5).sun);
    expect(summerSouthIllumination).toBeGreaterThan(0.35);
    expect(winterSouthIllumination).toBeLessThan(-0.35);
  });

  it("moves 60°S through day and night as Earth spins even in Antarctic summer", () => {
    const { sun } = directionAt(0);
    const latitude = THREE.MathUtils.degToRad(-60);
    const localNormal = new THREE.Vector3(Math.cos(latitude), Math.sin(latitude), 0);
    const illumination = [0, Math.PI].map((hourAngle) => localNormal.clone()
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), hourAngle)
      .applyQuaternion(TILT)
      .dot(sun));
    expect(Math.max(...illumination)).toBeGreaterThan(0);
    expect(Math.min(...illumination)).toBeLessThan(0);
  });
});
