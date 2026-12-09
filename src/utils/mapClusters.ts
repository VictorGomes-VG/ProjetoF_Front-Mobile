import type { Region } from 'react-native-maps';

type Point = { id: string; latitude: number; longitude: number };
export type MapGroup<T> = { key: string; latitude: number; longitude: number; items: T[] };

/** Group already-loaded points at approximately one marker's size on screen. */
export function groupMapPoints<T extends Point>(points: T[], region: Region, width: number, height: number): MapGroup<T>[] {
  const latStep = Math.max(Math.abs(region.latitudeDelta) * 52 / Math.max(height, 1), 0.000001);
  const lngStep = Math.max(Math.abs(region.longitudeDelta) * 52 / Math.max(width, 1), 0.000001);
  const cells = new Map<string, MapGroup<T>[]>();
  const groups: MapGroup<T>[] = [];
  for (const point of points) {
    if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) continue;
    const row = Math.floor((point.latitude + 90) / latStep);
    const column = Math.floor((point.longitude + 180) / lngStep);
    let group: MapGroup<T> | undefined;
    for (let y = row - 1; y <= row + 1 && !group; y++) {
      for (let x = column - 1; x <= column + 1 && !group; x++) {
        group = cells.get(`${y}:${x}`)?.find((candidate) => Math.hypot((candidate.latitude - point.latitude) / latStep, (candidate.longitude - point.longitude) / lngStep) <= 1);
      }
    }
    if (group) {
      group.items.push(point);
      group.latitude += (point.latitude - group.latitude) / group.items.length;
      group.longitude += (point.longitude - group.longitude) / group.items.length;
    } else {
      group = { key: point.id, latitude: point.latitude, longitude: point.longitude, items: [point] };
      groups.push(group);
      const cell = `${row}:${column}`;
      cells.set(cell, [...(cells.get(cell) ?? []), group]);
    }
  }
  return groups;
}
