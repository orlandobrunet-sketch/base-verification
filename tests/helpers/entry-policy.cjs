'use strict';

// Candidata de homologação. Gere a partir do HTML final, depois do bump.
// O navegador normaliza as quebras de linha antes de verificar cada hash.
const { createHash } = require('node:crypto');
function entryPolicy(html, isGame) {
  const sources = ["'self'", 'https://www.googletagmanager.com',
    'https://js-de.sentry-cdn.com', 'https://browser.sentry-cdn.com'];
  if (isGame) sources.push('https://challenges.cloudflare.com');
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=|application\/ld\+json/i.test(attrs)) continue;
    const digest = createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64');
    sources.push("'sha256-" + digest + "'");
  }
  return [
    "base-uri 'self'", "object-src 'none'", "form-action 'self'",
    "script-src " + sources.join(' '), "script-src-attr 'none'",
    "worker-src 'self' blob:", "frame-src 'self' https://www.googletagmanager.com" +
      (isGame ? ' https://challenges.cloudflare.com' : ''),
  ].join('; ');
}
module.exports = { entryPolicy };

if (require.main === module) {
  const { readFileSync } = require('node:fs');
  for (const file of ['index.html', 'jogar/index.html']) {
    const html = readFileSync(require('node:path').resolve(__dirname, '../..', file), 'utf8');
    console.log(file + '\nContent-Security-Policy-Report-Only: ' + entryPolicy(html, file.startsWith('jogar/')));
  }
}
