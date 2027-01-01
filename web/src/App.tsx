// VENUE_EDITOR_READY
import { useCallback, useEffect, useRef, useState } from 'react';
import { Catalogue } from './catalogue/Catalogue';
import { PublishButton } from './catalogue/PublishButton';
import { Scene, renderThumbnail } from './editor/Scene';
import { defaultCamera, defaultSceneLight, fixtureError, fixtures, getFixture, undoVenue, redoVenue, historyShortcut, type CameraState, type Venue, type VenueObject, type Vec3 } from './editor/model';
import { deleteFromLibrary, loadDraft, loadLibrary, saveToLibrary, type SavedDraft } from './editor/storage';
import { validateVenueAsset } from './venue-assets.js';

const palette = ['box', 'sphere', 'cylinder', 'torus', 'arch', 'column', 'sofa', 'chandelier', 'plant', 'rug', 'window', 'table', 'lamp'];
const finishes = ['matte', 'wood', 'marble', 'metal', 'velvet', 'glass'];
const objectFor = (shape: string): VenueObject => ({ shape, at: [0, 0.5, 0], size: [1, 1, 1], color: '#c8aa88', finish: 'matte' });
const id = (): string => crypto.randomUUID();
function route() { return location.hash === '#catalogue' ? 'catalogue' : location.hash === '#preview' ? 'preview' : 'editor'; }
function go(path: string) { location.hash = path; }
export default function App() {
  const [page, setPage] = useState(route);
  const [venue, setVenue] = useState<Venue>(() => structuredClone(fixtures[0]));
  const [past, setPast] = useState<Venue[]>([]); const [future, setFuture] = useState<Venue[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [draftId, setDraftId] = useState(id); const [draftName, setDraftName] = useState(''); const [sceneLight, setSceneLight] = useState(defaultSceneLight); const [saved, setSaved] = useState(loadLibrary);
  const [legacy] = useState(loadDraft); const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState('Place'); const [message, setMessage] = useState('');
  const camera = useRef<CameraState>(structuredClone(defaultCamera));
  const resetCamera = useRef<() => void>(() => {});
  const selectObject = useCallback((index: number) => setSelected(index), []);
  useEffect(() => { const update = () => setPage(route()); const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && route() !== 'editor') go('editor'); }; window.addEventListener('hashchange', update); window.addEventListener('keydown', key); return () => { window.removeEventListener('hashchange', update); window.removeEventListener('keydown', key); }; }, []);
  useEffect(() => { const guard = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); }; window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard); }, [dirty]);
  const discard = () => !dirty || window.confirm('Discard unsaved changes?');
  const open = (next: Venue, nextId = id(), nextCamera = defaultCamera, confirmed = false) => { if (!confirmed && !discard()) return; setVenue(structuredClone(next)); setDraftId(nextId); setDraftName(''); setSceneLight(defaultSceneLight); camera.current = structuredClone(nextCamera); setPast([]); setFuture([]); setSelected(null); setDirty(false); go('editor'); };
  const choose = (fixtureId: string) => { const next = getFixture(fixtureId); if (next) open(next); };
  const edit = (next: Venue) => { if (!validateVenueAsset(next)) { setMessage('Change is outside the allowed scene limits.'); return; } setPast(h => [...h.slice(-49), structuredClone(venue)]); setFuture([]); setVenue(next); setDirty(true); };
  const changeSelected = (fn: (o: VenueObject) => VenueObject) => { if (selected === null) return; edit({ ...venue, objects: venue.objects.map((o, i) => i === selected ? fn(o) : o) }); };
  const undo = () => { if (!past.length) return; const next = undoVenue(venue, past, future); setFuture(next.future); setVenue(next.current); setPast(next.past); setSelected(null); setDirty(true); };
  const redo = () => { if (!future.length) return; const next = redoVenue(venue, past, future); setPast(next.past); setVenue(next.current); setFuture(next.future); setSelected(null); setDirty(true); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return; const action = historyShortcut(e); if (action) { e.preventDefault(); if (action === 'undo') undo(); else redo(); } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); });
  const save = () => { const name = window.prompt('Private draft name (1?80 characters)', draftName)?.trim(); if (!name) return; try { const thumbnail = renderThumbnail(venue); saveToLibrary({ id: draftId, name, thumbnail, sceneLight, fixtureId: venue.id, camera: camera.current, objects: venue.objects, lighting: venue.lighting, timestamp: Date.now() }); setSaved(loadLibrary()); setDraftName(name); setDirty(false); setMessage('Draft saved on this device.'); } catch { setMessage('Draft could not be saved.'); } };
  const restore = (draft: SavedDraft) => { const base = getFixture(draft.fixtureId); if (base && discard()) { open({ ...base, objects: draft.objects, lighting: draft.lighting ?? base.lighting }, draft.id, draft.camera, true); setDraftName(draft.name); setSceneLight(draft.sceneLight ?? defaultSceneLight); } };
  const transform = (field: 'at' | 'size' | 'rotation', axis: number, value: string) => { const number = Number(value); if (!Number.isFinite(number)) return; changeSelected(o => { const vector = [...(o[field] ?? [0, 0, 0])] as Vec3; vector[axis] = number; return { ...o, [field]: vector }; }); };
  const active = selected === null ? undefined : venue.objects[selected];
  return <div className="app">
    {venue && !fixtureError && <Scene resetCamera={resetCamera} sceneLight={sceneLight} venue={venue} camera={camera} preview={page === 'preview'} selected={selected} onSelect={selectObject} />}
    {fixtureError && <div className="error" role="alert">{fixtureError}</div>}
    {page === 'catalogue' ? <Catalogue select={choose} back={() => go('editor')} /> : page === 'preview' ? <button className="preview-back" onClick={() => go('editor')}>? Back to editor</button> : <>
      <header className="top"><strong>Private studio{dirty ? ' ?' : ''}</strong><button onClick={() => go('catalogue')}>Close to catalogue</button></header>
      {message && <div className="notice" role="status" onClick={() => setMessage('')}>{message}</div>}
      <section className="toolbar" aria-label="Editor tools">
        <div className="tabs">{['Place', 'Object', 'Finish', 'Lighting', 'Drafts'].map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div className="tool-content">
          {tab === 'Place' && <div className="controls"><label>Asset <select id="asset" defaultValue="sofa">{palette.map(shape => <option key={shape}>{shape}</option>)}</select></label><button onClick={() => { const shape = (document.getElementById('asset') as HTMLSelectElement).value; const objects = [...venue.objects, objectFor(shape)]; edit({ ...venue, objects }); if (objects.length <= 240) setSelected(objects.length - 1); }}>Add</button><button onClick={() => { const base = fixtures[0]; open({ ...base, objects: [{ shape: 'box', at: [0, -0.06, 0], size: [10, 0.12, 10], color: '#c9ad84', finish: 'wood' }], lighting: [] }); }}>New blank</button></div>}
          {tab === 'Object' && <>{active ? <><div className="controls"><strong>{active.shape}</strong><button onClick={() => { const objects = [...venue.objects, structuredClone(active)]; edit({ ...venue, objects }); if (objects.length <= 240) setSelected(objects.length - 1); }}>Duplicate</button><button onClick={() => { if (venue.objects.length === 1) { setMessage('A scene needs at least one object.'); return; } edit({ ...venue, objects: venue.objects.filter((_, i) => i !== selected) }); setSelected(null); }}>Delete</button><button onClick={() => { camera.current = { position: [active.at[0] + 4, active.at[1] + 3, active.at[2] + 5], target: [...active.at] }; setSelected(null); setTimeout(() => setSelected(selected), 0); }}>Focus</button></div><button onClick={() => changeSelected(o => ({ ...o, size: o.size.map(n => n * 1.1) as Vec3 }))}>Uniform scale +</button><button onClick={() => changeSelected(o => ({ ...o, size: o.size.map(n => n / 1.1) as Vec3 }))}>Uniform scale ?</button><div className="transform">{(['at', 'rotation', 'size'] as const).map(field => <fieldset key={field}><legend>{field === 'at' ? 'Move' : field === 'size' ? 'Scale' : 'Rotate'}</legend>{['X','Y','Z'].map((axis, i) => <label key={axis}>{axis}<input aria-label={`${field} ${axis}`} type="number" step={field === 'rotation' ? 15 : 0.1} min={field === 'at' ? -15 : field === 'size' ? 0.005 : -360} max={field === 'at' ? 15 : field === 'size' ? 20 : 360} value={(active[field] ?? [0,0,0])[i]} onChange={e => transform(field, i, e.target.value)} /></label>)}</fieldset>)}</div></> : <span>Tap an object in the scene to edit it.</span>}</>}
          {tab === 'Finish' && (active ? <div className="controls"><label>Color <input type="color" value={active.color} onChange={e => changeSelected(o => ({ ...o, color: e.target.value }))} /></label><label>Finish <select value={active.finish} onChange={e => changeSelected(o => ({ ...o, finish: e.target.value }))}>{finishes.map(f => <option key={f}>{f}</option>)}</select></label></div> : <span>Select an object first.</span>)}
          {tab === 'Lighting' && <div className="controls">{(['ambient', 'directional', 'azimuth'] as const).map(key => <label key={key}>{key}<input aria-label={key} type="range" min={key === 'azimuth' ? -360 : 0} max={key === 'azimuth' ? 360 : key === 'ambient' ? 2 : 6} step={key === 'azimuth' ? 15 : 0.1} value={sceneLight[key]} onChange={e => { const n = Number(e.target.value); const min = key === 'azimuth' ? -360 : 0, max = key === 'azimuth' ? 360 : key === 'ambient' ? 2 : 6; if (Number.isFinite(n) && n >= min && n <= max) { setSceneLight({ ...sceneLight, [key]: n }); setDirty(true); } }} /></label>)}<button disabled={(venue.lighting?.length ?? 0) >= 6} onClick={() => edit({ ...venue, lighting: [...(venue.lighting ?? []), { at: [0, 4, 0], color: '#fff4dd', intensity: 2, distance: 12 }] })}>Add light</button>{(venue.lighting ?? []).map((light, i) => <span className="light" key={i}><label>Light {i + 1} <input type="color" value={light.color} onChange={e => edit({ ...venue, lighting: venue.lighting?.map((l, n) => n === i ? { ...l, color: e.target.value } : l) })} /></label><label>Intensity <input type="number" min="0" max="6" step="0.5" value={light.intensity} onChange={e => edit({ ...venue, lighting: venue.lighting?.map((l, n) => n === i ? { ...l, intensity: Number(e.target.value) } : l) })} /></label><button onClick={() => edit({ ...venue, lighting: venue.lighting?.filter((_, n) => n !== i) })}>Remove</button></span>)}</div>}
          {tab === 'Drafts' && <div className="controls">{legacy && <button onClick={() => { const base = getFixture(legacy.fixtureId); if (base) { open({ ...base, objects: legacy.objects }, id(), legacy.camera); } }}>Open previous draft</button>}{saved.length === 0 && !legacy && <span>No saved drafts yet.</span>}{saved.map((draft, i) => <span className="draft" key={draft.id}><button onClick={() => restore(draft)}>{draft.name} ? {new Date(draft.timestamp).toLocaleDateString()}</button><button aria-label={`Delete draft ${i + 1}`} onClick={() => { if (window.confirm('Delete this saved draft?')) { deleteFromLibrary(draft.id); setSaved(loadLibrary()); } }}>?</button></span>)}</div>}
        </div>
        <div className="actions"><button onClick={save}>Save Draft</button><button onClick={() => resetCamera.current()}>Reset camera</button><button onClick={undo} disabled={!past.length}>Undo</button><button onClick={redo} disabled={!future.length}>Redo</button><button onClick={() => go('preview')}>Preview</button><PublishButton /></div>
      </section>
    </>}
  </div>;
}
