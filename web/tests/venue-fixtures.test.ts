import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateVenueManifest } from '../src/venue-assets.js';

const bytes = readFileSync(new URL('../src/venue-fixtures.json', import.meta.url));
const manifest = JSON.parse(bytes.toString('utf8'));

describe('original venue fixtures', () => {
  it('preserves the requested Git blob and passes the approved v1 validator', () => {
    const header = Buffer.from(`blob ${bytes.length}\0`);
    expect(createHash('sha1').update(header).update(bytes).digest('hex')).toBe('a55b6b6398b77f697c515c28e77faa3ed028607b');
    expect(manifest.assets).toHaveLength(5);
    expect(validateVenueManifest(manifest)).toBe(true);
  });

  it('rejects additional fields and invalid dimensions', () => {
    const extra = structuredClone(manifest);
    extra.assets[0].objects[0].url = 'https://example.com';
    expect(validateVenueManifest(extra)).toBe(false);
    const invalid = structuredClone(manifest);
    invalid.assets[0].objects[0].size[0] = 0;
    expect(validateVenueManifest(invalid)).toBe(false);
  });
});
