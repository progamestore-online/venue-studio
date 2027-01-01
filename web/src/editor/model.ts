import manifest from '../venue-fixtures.json';
import { validateVenueAsset, validateVenueManifest } from '../venue-assets.js';

export type Vec3 = [number, number, number];
export type VenueObject = { shape: string; at: Vec3; size: Vec3; rotation?: Vec3; color: string; finish: string; vertices?: number[]; triangles?: number[] };
export type Venue = { schema: number; id: string; revision: number; theme: string; kind: string; background: string; objects: VenueObject[]; lighting?: { at: Vec3; color: string; intensity: number; distance: number }[] };
export type CameraState = { position: Vec3; target: Vec3 };
export type Draft = { fixtureId: string; camera: CameraState; objects: VenueObject[]; timestamp: number };
export const defaultCamera: CameraState = { position: [9, 8, 13], target: [0, 1, 0] };
export const fixtures: Venue[] = validateVenueManifest(manifest) ? manifest.assets as Venue[] : [];
export const fixtureError = fixtures.length !== 5 ? 'Venue fixtures failed validation. The scene cannot be displayed.' : '';
export function getFixture(id: string): Venue | undefined {
  const venue = fixtures.find(item => item.id === id);
  return venue && validateVenueAsset(venue) ? venue : undefined;
}
export function validDraft(value: unknown): value is Draft {
  if (!value || typeof value !== 'object') return false;
  const d = value as Draft;
  const fixture = getFixture(d.fixtureId);
  const vec = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 100);
  return !!fixture && !!d.camera && vec(d.camera.position) && vec(d.camera.target) && Number.isFinite(d.timestamp) && validateVenueAsset({ ...fixture, objects: d.objects });
}
