import { catalogue } from './data';
export function Catalogue({ select, back }: { select: (id: string) => void; back: () => void }) {
  return <main className="catalogue"><header><div><span className="eyebrow">VENUE STUDIO</span><h1>Starter spaces</h1><p>Choose a private starting point for your venue.</p></div><button onClick={back}>Close</button></header><div className="cards">{catalogue.map(item => <button className="card" key={item.id} onClick={() => select(item.id)}><span className="thumbnail" aria-hidden="true">â—‡</span><strong>{item.name}</strong><small>{item.description}</small><span>Open in editor â†’</span></button>)}</div></main>;
}

