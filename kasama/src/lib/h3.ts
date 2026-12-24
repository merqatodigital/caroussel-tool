import { latLngToCell, gridDistance, gridDisk } from "h3-js";

/** Client-only: raw coordinates never leave the device. */
export const H3_RES = 8;

export function cellFromCoords(lat: number, lng: number): string {
  return latLngToCell(lat, lng, H3_RES);
}

export function ringCells(cell: string, k = 2): string[] {
  return gridDisk(cell, k);
}

export function distanceBucket(a: string, b: string): string {
  const d = gridDistance(a, b);
  if (d <= 0) return "0.5 km";
  if (d === 1) return "1 km";
  if (d === 2) return "2 km";
  return "3+ km";
}

/** Mock geolocation for dev (Malawi-ish coast) — replace by real getCurrentPosition. */
export function devCoords(): Promise<{ lat: number; lng: number }> {
  return Promise.resolve({ lat: 9.83, lng: 118.73 });
}
