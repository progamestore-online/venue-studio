import { validDraft, validSceneLight, type Draft, type SceneLight } from './model';
const KEY = 'pgs:venue:drafts';
const LIBRARY = 'pgs:venue:library:v1';
const PREFIX = 'pgs:venue:drafts:v2:';
export type SavedDraft = Draft & { id: string; name: string; thumbnail?: string; sceneLight?: SceneLight; lighting?: import('./model').Venue['lighting'] };
export function saveDraft(draft: Draft): void {
  if (!validDraft(draft)) throw new Error('Invalid venue draft');
  localStorage.setItem(KEY, JSON.stringify(draft));
}
export function loadDraft(): Draft | null {
  try { const value: unknown = JSON.parse(localStorage.getItem(KEY) || 'null'); return validDraft(value) ? value : null; } catch { return null; }
}
function validSaved(d: SavedDraft): boolean {
  return !!d && typeof d.id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(d.id) && typeof d.name === 'string' && d.name.trim().length > 0 && d.name.length <= 80 && (!d.sceneLight || validSceneLight(d.sceneLight)) && (d.thumbnail === undefined || (typeof d.thumbnail === 'string' && d.thumbnail.length <= 100000 && d.thumbnail.startsWith('data:image/png;base64,'))) && validDraft(d);
}
export function loadLibrary(): SavedDraft[] {
  try {
    const old: unknown = JSON.parse(localStorage.getItem(LIBRARY) || '[]');
    const items: SavedDraft[] = Array.isArray(old) ? old.filter(validSaved) : [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try { const d = JSON.parse(localStorage.getItem(key) || 'null') as SavedDraft; if (validSaved(d) && key === PREFIX + encodeURIComponent(d.name)) { const index = items.findIndex(item => item.id === d.id); if (index >= 0) items[index] = d; else items.push(d); } } catch { /* Ignore a corrupt item, without overwriting it. */ }
    }
    return items;
  } catch { return []; }
}
export function saveToLibrary(draft: SavedDraft): void {
  if (!validSaved(draft)) throw new Error('Invalid venue draft');
  const key = PREFIX + encodeURIComponent(draft.name);
  const existing = localStorage.getItem(key);
  if (existing) { const saved = JSON.parse(existing) as SavedDraft; if (!validSaved(saved) || saved.id !== draft.id) throw new Error('Draft name already in use'); }
  const previous = loadLibrary().find(d => d.id === draft.id);
  localStorage.setItem(key, JSON.stringify(draft));
  if (previous && previous.name !== draft.name) localStorage.removeItem(PREFIX + encodeURIComponent(previous.name));
}
export function deleteFromLibrary(id: string): void {
  const draft = loadLibrary().find(item => item.id === id);
  if (draft) localStorage.removeItem(PREFIX + encodeURIComponent(draft.name));
  const old = JSON.parse(localStorage.getItem(LIBRARY) || '[]');
  if (Array.isArray(old) && old.some((item: SavedDraft) => item.id === id)) localStorage.setItem(LIBRARY, JSON.stringify(old.filter((item: SavedDraft) => item.id !== id)));
}
