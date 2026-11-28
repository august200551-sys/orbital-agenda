import * as THREE from "three";

/** NOAA's compact annual solar-declination approximation, in radians. */
export function solarDeclination(dayOfYear: number): number {
  const gamma = Math.PI * 2 / 365 * dayOfYear;
  return 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
}

/**
 * Recover a continuous ecliptic longitude whose declination matches NOAA.
 * cos(gamma) supplies the spring/summer versus autumn/winter half of the year.
 */
export function solarEclipticLongitude(dayOfYear: number, declination: number, obliquity: number): number {
  const gamma = Math.PI * 2 / 365 * dayOfYear;
  const sinLongitude = THREE.MathUtils.clamp(Math.sin(declination) / Math.sin(obliquity), -1, 1);
  const cosLongitude = Math.sign(Math.cos(gamma)) * Math.sqrt(Math.max(0, 1 - sinLongitude * sinLongitude));
  return Math.atan2(sinLongitude, cosLongitude);
}

/** The Sun remains in the world XZ ecliptic plane; Earth's axis alone is tilted. */
export function setSolarDirectionEcliptic(longitude: number, target: THREE.Vector3): THREE.Vector3 {
  return target.set(Math.sin(longitude), 0, -Math.cos(longitude)).normalize();
}
