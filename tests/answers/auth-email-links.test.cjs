const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const read = file => readFileSync(resolve(__dirname, '../..', file), 'utf8');

for (const [template, action] of [['confirmation', 'cadastro'], ['reset', 'senha']]) {
  test('e-mail de ' + action + ' tem um único destino e nenhum recurso de terceiros', () => {
    const html = read('email-template-' + template + '.html');
    const links = [...html.matchAll(/\bhref="([^"]+)"/gi)].map(match => match[1]);
    assert.deepEqual(links, ['https://nefroquest.com/confirmar/#' + action + '={{ .TokenHash }}']);
    assert.deepEqual(html.match(/{{[^}]+}}/g), ['{{ .TokenHash }}']);
    assert.doesNotMatch(html, /<script|<img|<form|\bsrc=|url\(/i);
    assert.match(html, /lang="pt-BR"/);
  });
}
