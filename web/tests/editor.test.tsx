import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, publish } from '../src/catalogue/data';
import { PublishButton } from '../src/catalogue/PublishButton';
import { defaultCamera, fixtures } from '../src/editor/model';
import { loadDraft, saveDraft } from '../src/editor/storage';
import { track } from '../src/metrics';
import manifest from '../src/venue-fixtures.json';
import { validateVenueAsset } from '../src/venue-assets.js';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) });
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
    expect(html).toContain('disabled'); expect(html).toContain('Publish (platform #55 required)');
    expect(() => publish()).toThrow('platform #55');
  });
  it('lists exactly the fixtures in the bundled manifest', () => {
    expect(catalogue).toHaveLength(5);
    expect(catalogue.map(item => item.id)).toEqual(manifest.assets.map(item => item.id));
  });
});

