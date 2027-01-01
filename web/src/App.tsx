import { useCallback, useEffect, useRef, useState } from 'react';
import { Catalogue } from './catalogue/Catalogue';
import { PublishButton } from './catalogue/PublishButton';
import { Scene } from './editor/Scene';
import { defaultCamera, fixtureError, fixtures, getFixture, type CameraState, type Venue, type VenueObject } from './editor/model';
import { loadDraft, saveDraft } from './editor/storage';
import { track } from './metrics';

function route() { return location.hash === '#catalogue' ? 'catalogue' : location.hash === '#preview' ? 'preview' : 'editor'; }
function go(path: string) { location.hash = path; }
export default function App() {
  const [page, setPage] = useState(route);
  const [venue, setVenue] = useState<Venue | undefined>(() => getFixture(fixtures[0]?.id));
  const [history, setHistory] = useState<VenueObject[][]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [restore, setRestore] = useState(() => loadDraft());
  const [message, setMessage] = useState('');
  const camera = useRef<CameraState>(structuredClone(defaultCamera));
  const selectObject = useCallback((index: number) => setSelected(index), []);
  useEffect(() => {
    const update = () => setPage(route());
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && route() !== 'editor') go('editor'); };
    window.addEventListener('hashchange', update); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('hashchange', update); window.removeEventListener('keydown', key); };
  }, []);
  const choose = (id: string) => { const next = getFixture(id); if (!next) { setVenue(undefined); return; } setVenue(structuredClone(next)); setHistory([]); setSelected(null); camera.current = structuredClone(defaultCamera); setRestore(null); track('fixture_selected', { fixtureId: id }); go('editor'); };
  const edit = (objects: VenueObject[]) => { if (!venue) return; setHistory(h => [...h.slice(-19), structuredClone(venue.objects)]); setVenue({ ...venue, objects }); };
  const changeSelected = (fn: (o: VenueObject) => VenueObject) => { if (!venue || selected === null) return; edit(venue.objects.map((o, i) => i === selected ? fn(o) : o)); };
  const save = () => { if (!venue) return; try { saveDraft({ fixtureId: venue.id, camera: camera.current, objects: venue.objects, timestamp: Date.now() }); track('draft_saved', { fixtureId: venue.id }); setRestore(null); setMessage('Draft saved on this device.'); } catch { setMessage('Draft could not be saved. Check device storage.'); } };
  const undo = () => { if (!venue || !history.length) return; setVenue({ ...venue, objects: history[history.length - 1] }); setHistory(history.slice(0, -1)); setSelected(null); };
  const restoreDraft = () => { if (!restore) return; const base = getFixture(restore.fixtureId); if (base) { camera.current = restore.camera; setVenue({ ...base, objects: restore.objects }); setHistory([]); setSelected(null); setMessage('Draft restored from this device.'); } setRestore(null); };
  return <div className="app">
    {venue && !fixtureError && <Scene venue={venue} camera={camera} preview={page === 'preview'} selected={selected} onSelect={selectObject} />}
    {(!venue || fixtureError) && <div className="error" role="alert">{fixtureError || 'This venue failed validation and cannot be displayed.'}</div>}
    {page === 'catalogue' ? <Catalogue select={choose} back={() => go('editor')} /> : page === 'preview' ? <button className="preview-back" onClick={() => go('editor')}>← Back to editor</button> : <>
      <header className="top"><div><span className="eyebrow">YOUR PRIVATE STUDIO</span><strong>{venue ? `${venue.theme} ${venue.kind}` : 'Venue Studio'}</strong></div><button onClick={() => go('catalogue')}>Browse fixtures</button></header>
      {restore && <div className="restore" role="status"><span>A saved draft is available on this device.</span><button onClick={restoreDraft}>Restore</button><button onClick={() => setRestore(null)}>Dismiss</button></div>}
      {message && <div className="notice" role="status" onClick={() => setMessage('')}>{message}</div>}
      <div className="hint">Drag to orbit · pinch to zoom · two fingers to pan · tap an object to edit</div>
      <section className="toolbar" aria-label="Editor tools">
        <div className="fixture-row"><label htmlFor="fixture">Starting space</label><select id="fixture" value={venue?.id || ''} onChange={e => choose(e.target.value)}>{fixtures.map(item => <option value={item.id} key={item.id}>{item.theme} {item.kind}</option>)}</select></div>
        <div className="actions"><button onClick={save} disabled={!venue}>Save Draft</button><button onClick={undo} disabled={!history.length}>Undo</button><button onClick={() => { track('preview_opened', { fixtureId: venue?.id }); go('preview'); }} disabled={!venue}>Preview</button><PublishButton /></div>
        <div className="actions edit-actions"><span>{selected === null ? 'Select an object in the scene' : `Object ${selected + 1} selected`}</span><button disabled={selected === null} onClick={() => changeSelected(o => ({ ...o, at: [Math.max(-15, o.at[0] - 0.25), o.at[1], o.at[2]] }))}>← Move</button><button disabled={selected === null} onClick={() => changeSelected(o => ({ ...o, at: [Math.min(15, o.at[0] + 0.25), o.at[1], o.at[2]] }))}>Move →</button><button disabled={selected === null} onClick={() => changeSelected(o => ({ ...o, rotation: [0, ((o.rotation?.[1] || 0) + 15) % 360, 0] }))}>Rotate</button><button disabled={selected === null} onClick={() => changeSelected(o => ({ ...o, size: o.size.map(n => Math.min(20, n * 1.1)) as VenueObject['size'] }))}>Scale +</button></div>
      </section>
    </>}
  </div>;
}
