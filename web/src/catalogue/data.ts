import { fixtures } from '../editor/model';
export const catalogue = fixtures.map(({ id, theme, kind }) => ({ id, name: `${theme} ${kind}`, description: `${theme} · ${kind}` }));
export function publish(): never { throw new Error('Publishing requires verified platform #55'); }
