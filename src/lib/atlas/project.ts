const R = 6378.137; // km, WGS84 equatorial radius
const RAD = Math.PI / 180;
export const project = (lon: number, lat: number) => ({
  x: R * lon * RAD,
  y: R * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)),
});
export const unproject = (x: number, y: number) => ({
  lon: x / R / RAD,
  lat: (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / RAD,
});
export const scaleAt = (lat: number) => 1 / Math.cos(lat * RAD);
