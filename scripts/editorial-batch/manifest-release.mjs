// Read the published catalog's own version from the trusted Git revision.
// An interface-only release can be newer than its immutable catalog.
function single(values, source) {
  if (values.length !== 1) throw new Error('Expected a single question manifest in ' + source);
  return values[0];
}

function scriptRelease(html, source) {
  const scripts = [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b[^>]*\ssrc\s*=\s*(["'])([^"']+)\1[^>]*>/gi)];
  const path = single(scripts.map(m => m[2]).filter(url => url.includes('question-revision-manifest.js')), source);
  const match = /^\/?data\/question-revision-manifest\.js\?release=(\d+\.\d+)$/.exec(path);
  if (!match) throw new Error('Invalid question manifest URL in ' + source);
  return match[1];
}

export function trustedManifestRelease({ game, offline, sw, version }) {
  const release = scriptRelease(game, 'jogar/index.html');
  const map = single([...sw.matchAll(/\bconst\s+ASSET_VERSIONS\s*=\s*\{([^{}]*)\}/g)], 'ASSET_VERSIONS')[1];
  const worker = single([...map.matchAll(/['"]\/data\/question-revision-manifest\.js['"]\s*:\s*['"]([^'"]*)['"]/g)], 'sw.js')[1];
  if (release !== worker || release !== scriptRelease(offline, 'offline.html')) {
    throw new Error('Question manifest versions disagree across game, offline and worker');
  }
  if (typeof version !== 'string' || !/^\d+\.\d+$/.test(version)) throw new Error('Invalid application version');
  const [major, minor] = release.split('.').map(Number);
  const [appMajor, appMinor] = version.split('.').map(Number);
  if (![major, minor, appMajor, appMinor].every(Number.isSafeInteger) ||
      major > appMajor || (major === appMajor && minor > appMinor)) {
    throw new Error('Question manifest must not be newer than the application');
  }
  return release;
}
