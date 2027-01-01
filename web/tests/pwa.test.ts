import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync(resolve('public/manifest.json'), 'utf8'));
const html = readFileSync(resolve('index.html'), 'utf8');

function expectPng(path: string, size: number) {
  const png = readFileSync(resolve('public', path.replace(/^\//, '')));
  expect(png.subarray(0, 8)).toEqual(Buffer.from('89504e470d0a1a0a', 'hex'));
  expect(png.readUInt32BE(16)).toBe(size);
  expect(png.readUInt32BE(20)).toBe(size);
}

describe('install metadata', () => {
  it('defines the standalone app and its icons', () => {
    expect(manifest).toMatchObject({ name: 'APPNAME', short_name: 'APPNAME', start_url: '/', scope: '/', display: 'standalone', theme_color: '#111111', background_color: '#111111' });
    expect(manifest.icons).toEqual([
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ]);
    for (const icon of manifest.icons) expectPng(icon.src, Number.parseInt(icon.sizes));
  });

  it('links the manifest and configures iOS standalone status bar and icon', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.json" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Venue Studio" />');
    expect(html).toContain('viewport-fit=cover');
    expectPng('/apple-touch-icon.png', 180);
  });
});
