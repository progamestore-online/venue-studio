import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, publish } from '../src/catalogue/data';
import { PublishButton } from '../src/catalogue/PublishButton';
import { defaultCamera, fixtures, undoVenue, redoVenue, resetCameraPosition, historyShortcut, validSceneLight } from '../src/editor/model';
import { deleteFromLibrary, loadDraft, loadLibrary, saveDraft, saveToLibrary } from '../src/editor/storage';
import { track } from '../src/metrics';
import manifest from '../src/venue-fixtures.json';
import { validateVenueAsset } from '../src/venue-assets.js';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', { get length() { return data.size; }, key: (index: number) => [...data.keys()][index] ?? null, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) });
});
describe('local editor scaffold', () => {
  it('saves and reloads a validated draft', () => {
    const draft = { fixtureId: fixtures[0].id, camera: defaultCamera, objects: fixtures[0].objects, timestamp: 123 };
    saveDraft(draft); expect(loadDraft()).toEqual(draft);
    localStorage.setItem('pgs:venue:drafts', JSON.stringify({ ...draft, objects: [] }));
    expect(loadDraft()).toBeNull();
  });
  it('records metrics only locally', () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    track('draft_saved', { fixtureId: fixtures[0].id });
    expect(JSON.parse(localStorage.getItem('pgs:venue:metrics') || '[]')[0]).toMatchObject({ event: 'draft_saved', payload: { fixtureId: fixtures[0].id } });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('rejects an invalid fixture', () => {
    expect(validateVenueAsset(fixtures[0])).toBe(true);
    expect(validateVenueAsset({ ...fixtures[0], objects: [] })).toBe(false);
  });
  it('locks publishing in both the UI and direct call', () => {
    const html = renderToStaticMarkup(<PublishButton />);
    expect(html).toContain('disabled'); expect(html).toContain('Send for review');
    expect(() => publish()).toThrow('platform #55');
  });
  it('lists exactly the fixtures in the bundled manifest', () => {
    expect(catalogue).toHaveLength(5);
    expect(catalogue.map(item => item.id)).toEqual(manifest.assets.map(item => item.id));
  });
});


describe('private draft library', () => {
  it('keeps two independent drafts and removes only the requested draft', () => {
    const original = { fixtureId: fixtures[0].id, camera: defaultCamera, objects: fixtures[0].objects, timestamp: 123 };
    saveDraft(original);
    saveToLibrary({ ...original, id: 'draft-one', name: 'First' });
    saveToLibrary({ ...original, id: 'draft-two', name: 'Second', objects: fixtures[1].objects });
    expect(loadLibrary().map(d => d.id)).toEqual(['draft-one', 'draft-two']);
    deleteFromLibrary('draft-one');
    expect(loadLibrary().map(d => d.id)).toEqual(['draft-two']);
    expect(loadDraft()).toEqual(original);
  });
  it('rejects out-of-bounds objects and lights', () => {
    const draft = { id: 'test', name: 'Test', fixtureId: fixtures[0].id, camera: defaultCamera, objects: fixtures[0].objects, timestamp: 1 };
    expect(() => saveToLibrary({ ...draft, objects: [{ ...draft.objects[0], at: [16, 0, 0] }] })).toThrow();
    expect(() => saveToLibrary({ ...draft, lighting: [{ at: [0, 0, 0], color: '#ffffff', intensity: 7, distance: 5 }] })).toThrow();
    expect(loadLibrary()).toEqual([]);
  });
});

it('undoes and redoes adding an object', () => {
  const before = structuredClone(fixtures[0]);
  const after = { ...before, objects: [...before.objects, structuredClone(before.objects[0])] };
  const undone = undoVenue(after, [before], []);
  expect(undone.current.objects).toHaveLength(before.objects.length);
  expect(redoVenue(undone.current, undone.past, undone.future).current.objects).toHaveLength(after.objects.length);
});
it('rejects blank draft names and empty scenes', () => {
  const draft = { id: 'draft', name: 'Valid', fixtureId: fixtures[0].id, camera: defaultCamera, objects: fixtures[0].objects, timestamp: 1 };
  expect(() => saveToLibrary({ ...draft, name: '  ' })).toThrow();
  expect(() => saveToLibrary({ ...draft, objects: [] })).toThrow();
});

describe('editor state and layout contracts', () => {
  it('maps undo and redo shortcuts to history operations', () => {
    const event = { key: 'z', ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
    expect(historyShortcut(event)).toBe('undo');
    expect(historyShortcut({ ...event, key: 'y' })).toBe('redo');
    expect(historyShortcut({ ...event, shiftKey: true })).toBe('redo');
    expect(historyShortcut({ ...event, ctrlKey: false, metaKey: true })).toBe('undo');
    expect(historyShortcut({ ...event, altKey: true })).toBeNull();
  });
  it('defines the camera reset position', () => { expect(resetCameraPosition).toEqual([0, 5, 10]); });
  it('validates a palette object added and removed', () => {
    const base = fixtures[0];
    const next = { ...base, objects: [...base.objects, { shape: 'box', at: [0, 0, 0], size: [1, 1, 1], color: '#ffffff', finish: 'matte' }] };
    expect(validateVenueAsset(next)).toBe(true); expect(next.objects).toHaveLength(base.objects.length + 1);
    expect({ ...next, objects: next.objects.slice(0, -1) }).toEqual(base);
  });
  it('validates material and position changes and rejects invalid transforms', () => {
    const base = fixtures[0];
    const first = { ...base.objects[0], color: '#123456', finish: 'metal', at: [1, 2, 3] };
    expect(validateVenueAsset({ ...base, objects: [first, ...base.objects.slice(1)] })).toBe(true);
    expect(validateVenueAsset({ ...base, objects: [{ ...first, at: [16, 2, 3] }] })).toBe(false);
  });
  it('validates light slider boundaries', () => {
    expect(validSceneLight({ ambient: 0, directional: 0, azimuth: 0 })).toBe(true);
    expect(validSceneLight({ ambient: 2, directional: 6, azimuth: 360 })).toBe(true);
    expect(validSceneLight({ ambient: 2.1, directional: 0, azimuth: 0 })).toBe(false);
  });
  it('declares a fixed overlay and wrapping toolbar in CSS', () => {
    const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.app\{position:fixed;inset:0/);
    expect(css).toMatch(/\.actions\{overflow-x:visible;flex-wrap:wrap/);
  });
  it('stores independent named drafts under v2 keys', () => {
    const base = { fixtureId: fixtures[0].id, camera: defaultCamera, objects: fixtures[0].objects, timestamp: 1 };
    saveToLibrary({ ...base, id: 'one', name: 'One' });
    saveToLibrary({ ...base, id: 'two', name: 'Two', objects: fixtures[1].objects });
    expect(JSON.parse(localStorage.getItem('pgs:venue:drafts:v2:One') || 'null').id).toBe('one');
    expect(loadLibrary().find(d => d.name === 'Two')?.objects).toEqual(fixtures[1].objects);
    deleteFromLibrary('one'); expect(loadLibrary().map(d => d.name)).toEqual(['Two']);
  });
});
