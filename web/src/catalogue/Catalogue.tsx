import { useEffect, useState } from 'react';
import { catalogue } from './data';
import { getFixture } from '../editor/model';
import { renderThumbnail } from '../editor/Scene';
function Thumbnail({ id }: { id: string }) {
  const [image, setImage] = useState('');
  useEffect(() => { const venue = getFixture(id); if (venue) { try { setImage(renderThumbnail(venue)); } catch { setImage(''); } } }, [id]);
  return image ? <img className="thumbnail" src={image} alt="" /> : <span className="thumbnail">Preview unavailable</span>;
}
export function Catalogue({ select, back }: { select: (id: string) => void; back: () => void }) {
  return <main className="catalogue"><header><div><span className="eyebrow">VENUE STUDIO</span><h1>Starter spaces</h1><p>Choose a private starting point for your venue.</p></div><button onClick={back}>Close</button></header><div className="cards">{catalogue.map(item => <button className="card" key={item.id} onClick={() => select(item.id)}><Thumbnail id={item.id}/><strong>{item.name}</strong><small>{item.description}</small><span>Open in editor ?</span></button>)}</div></main>;
}
