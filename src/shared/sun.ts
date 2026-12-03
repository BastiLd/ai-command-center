/**
 * Sun position (simplified NOAA/SunCalc algorithm, accurate to ~0.1–0.5°), for geolocation
 * work: shadow direction and length at a given time and place.
 */
const rad = Math.PI / 180
const dayMs = 86_400_000
const J1970 = 2440588
const J2000 = 2451545
const e = rad * 23.4397

const toJulian = (d: Date) => d.valueOf() / dayMs - 0.5 + J1970
const toDays = (d: Date) => toJulian(d) - J2000
const rightAscension = (l: number, b: number) =>
  Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l))
const declination = (l: number, b: number) =>
  Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l))
const solarMeanAnomaly = (d: number) => rad * (357.5291 + 0.98560028 * d)
const eclipticLongitude = (M: number) => {
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M))
  return M + C + rad * 102.9372 + Math.PI
}
const siderealTime = (d: number, lw: number) => rad * (280.16 + 360.9856235 * d) - lw

export interface SunPosition {
  /** degrees clockwise from north (0 = N, 90 = E) */
  azimuth: number
  /** degrees above the horizon */
  altitude: number
  /** shadow direction, degrees clockwise from north */
  shadowAzimuth: number
  /** shadow length per 1 m object height (null when the sun is below the horizon) */
  shadowRatio: number | null
}

export function sunPosition(date: Date, lat: number, lon: number): SunPosition {
  const lw = rad * -lon
  const phi = rad * lat
  const d = toDays(date)
  const L = eclipticLongitude(solarMeanAnomaly(d))
  const dec = declination(L, 0)
  const ra = rightAscension(L, 0)
  const H = siderealTime(d, lw) - ra
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
  const azimuth = (az / rad + 180 + 360) % 360
  const altitude = alt / rad
  return {
    azimuth,
    altitude,
    shadowAzimuth: (azimuth + 180) % 360,
    shadowRatio: altitude > 0 ? 1 / Math.tan(alt) : null,
  }
}

/** Sunrise / sunset by scanning (robust, fine for UI use). */
export function sunTimes(
  date: Date,
  lat: number,
  lon: number,
): { rise: Date | null; set: Date | null; noon: Date } {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  let rise: Date | null = null
  let set: Date | null = null
  let noon = start
  let maxAlt = -90
  let prev = sunPosition(start, lat, lon).altitude
  for (let m = 2; m <= 1440; m += 2) {
    const t = new Date(start.valueOf() + m * 60_000)
    const a = sunPosition(t, lat, lon).altitude
    if (prev < -0.833 && a >= -0.833 && !rise) rise = t
    if (prev >= -0.833 && a < -0.833) set = t
    if (a > maxAlt) {
      maxAlt = a
      noon = t
    }
    prev = a
  }
  return { rise, set, noon }
}

export const compass = (deg: number) =>
  ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]!
