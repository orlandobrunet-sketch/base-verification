import test from 'node:test';
import assert from 'node:assert/strict';
import { trustedManifestRelease } from '../../scripts/editorial-batch/manifest-release.mjs';

const script = '<script defer src="data/question-revision-manifest.js?release=18.09"></script>';
const base = {
  game: script,
  offline: script.replace('src="', 'src="/'),
  version: '18.11',
  sw: "const ASSET_VERSIONS = { '/data/question-revision-manifest.js': '18.09' };",
};

test('catalog may precede the interface, including across a major release', () => {
  assert.equal(trustedManifestRelease(base), '18.09');
  assert.equal(trustedManifestRelease({ ...base, version: '19.00' }), '18.09');
  assert.equal(trustedManifestRelease({ ...base, version: '18.09' }), '18.09');
});

test('the published consumers must agree, without duplicates, invalid versions or future catalogs', () => {
  for (const change of [
    { game: '' }, { game: script.repeat(2) }, { game: '<!--' + script + '-->' },
    { game: script.replace('18.09', '18.10') }, { offline: script.replace('18.09', '18.10') },
    { sw: '' }, { sw: base.sw.repeat(2) }, { sw: base.sw.replace('18.09', '18.10') },
    { version: '18.08' }, { version: '17.99' }, { version: 'invalid' },
  ]) assert.throws(() => trustedManifestRelease({ ...base, ...change }));
});
