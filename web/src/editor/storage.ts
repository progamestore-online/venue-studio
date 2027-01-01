import { validDraft, type Draft } from './model';
const KEY = 'pgs:venue:drafts';
export function saveDraft(draft: Draft): void {
  if (!validDraft(draft)) throw new Error('Invalid venue draft');
  localStorage.setItem(KEY, JSON.stringify(draft));
}
export function loadDraft(): Draft | null {
  try { const value: unknown = JSON.parse(localStorage.getItem(KEY) || 'null'); return validDraft(value) ? value : null; } catch { return null; }
}
