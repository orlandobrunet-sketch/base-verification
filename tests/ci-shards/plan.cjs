const fs = require('node:fs');
const path = require('node:path');
const seconds = require('./general-seconds.json');

// Peso total dos dois projetos. A tabela estima custo, nunca decide a cobertura.
function distribute(files, count, weights = seconds) {
  const bins = Array.from({ length: count }, () => ({ seconds: 0, files: [] }));
  // Arquivos ainda sem medição recebem a mediana da rodada inicial.
  const cost = file => Object.hasOwn(weights, file) ? weights[file] : 41;
  // Empates por caminho e, entre grupos, pelo menor índice. Não depende do locale.
  const ordered = [...files].sort().sort((a, b) => cost(b) - cost(a));
  for (const file of ordered) {
    const lightest = bins.reduce((a, b) => a.seconds <= b.seconds ? a : b);
    lightest.files.push(file);
    lightest.seconds += cost(file);
  }
  return bins;
}

function ignoreOtherShards(shard, root = path.resolve(__dirname, '../specs')) {
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(shard);
  if (!match || +match[1] > +match[2]) throw new Error('Invalid NQ_GENERAL_SHARD: ' + shard);
  const current = Number(match[1]), count = Number(match[2]);
  // Preservar o testMatch nativo e os filtros de tags. Um cenário novo, inclusive
  // em subpasta, pertence a um grupo mesmo sem medição ou com peso zero.
  const files = fs.readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  if (count > files.length) throw new Error('Too many groups for ' + files.length + ' files');
  const bins = distribute(files, count);
  return bins.flatMap((bin, index) => index + 1 === current ? [] : bin.files.map(file => {
    const escaped = path.join(root, file).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('^' + escaped + '$');
  }));
}

module.exports = { distribute, ignoreOtherShards };
