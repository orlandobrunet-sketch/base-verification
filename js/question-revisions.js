/* Published question identity only. Content hashes are not signatures or reward authorization. */
(function (root) {
  'use strict';
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const profiles = ['main', 'exam', 'study', 'offline'];
  const hashPattern = /^sha256:[a-f0-9]{64}$/;
  function copy(value, ancestors = new Set()) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (!value || typeof value !== 'object' || ancestors.has(value)) throw new TypeError('JSON data required.');
    const tag = Object.prototype.toString.call(value);
    if (tag !== '[object Object]' && tag !== '[object Array]') throw new TypeError('JSON data required.');
    ancestors.add(value);
    const result = Array.isArray(value) ? [] : {};
    const keys = Object.keys(value);
    if (Array.isArray(value) && (keys.length !== value.length || keys.some((key, index) => key !== String(index)))) {
      throw new TypeError('Dense arrays required.');
    }
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !own(descriptor, 'value')) throw new TypeError('Accessors are not snapshots.');
      Object.defineProperty(result, key, {value: copy(descriptor.value, ancestors), enumerable: true,
        writable: true, configurable: true});
    }
    ancestors.delete(value);
    return result;
  }
  function canonical(value) {
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    if (object(value)) return '{' + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
    return JSON.stringify(value);
  }
  function digest(value) {
    return digestCanonical(canonical(copy(value)));
  }
  function digestCanonical(value) {
    const encoded = unescape(encodeURIComponent(value));
    // Reserva blocos inteiros, incluindo o delimitador e os oito bytes do tamanho.
    const words = new Uint32Array(Math.ceil((encoded.length + 9) / 64) * 16);
    for (let index = 0; index < encoded.length; index++) {
      words[index >> 2] |= encoded.charCodeAt(index) << (24 - (index % 4) * 8);
    }
    const bits = encoded.length * 8;
    words[bits >> 5] |= 0x80 << (24 - bits % 32);
    words[((bits + 64 >> 9) << 4) + 15] = bits;
    const constants = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
      0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74,
      0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
      0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
      0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138,
      0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1,
      0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
      0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb,
      0xbef9a3f7, 0xc67178f2];
    const hash = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const rotate = (value, count) => value >>> count | value << (32 - count);
    // Os 64 valores são preenchidos novamente a cada bloco.
    const schedule = new Int32Array(64);
    for (let block = 0; block < words.length; block += 16) {
      let [a, b, c, d, e, f, g, h] = hash;
      for (let index = 0; index < 64; index++) {
        if (index < 16) schedule[index] = words[block + index];
        else {
          const x = schedule[index - 15], y = schedule[index - 2];
          schedule[index] = (schedule[index - 16] + (rotate(x, 7) ^ rotate(x, 18) ^ x >>> 3) +
            schedule[index - 7] + (rotate(y, 17) ^ rotate(y, 19) ^ y >>> 10)) | 0;
        }
        const first = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) +
          (e & f ^ ~e & g) + constants[index] + schedule[index]) | 0;
        const second = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + (a & b ^ a & c ^ b & c)) | 0;
        h = g; g = f; f = e; e = (d + first) | 0; d = c; c = b; b = a; a = (first + second) | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((value, index) => { hash[index] = (hash[index] + value) | 0; });
    }
    return 'sha256:' + hash.map(value => (value >>> 0).toString(16).padStart(8, '0')).join('');
  }
  function constructionDigestScope() {
    const identities = new Map();
    const identityDigest = value => {
      // Validate and snapshot every value, even on a hit. Object identity or a
      // published hash cannot stand in for checking the actual runtime input.
      const snapshot = canonical(copy(value));
      if (!identities.has(snapshot)) identities.set(snapshot, digestCanonical(snapshot));
      return identities.get(snapshot);
    };
    return {digest: identityDigest, clear() { identities.clear(); }};
  }
  function constructionDigests(build) {
    const scope = constructionDigestScope();
    try { return build(scope.digest); }
    finally { scope.clear(); }
  }
  function drainSteps(iterator) {
    let step;
    do { step = iterator.next(); } while (!step.done);
    return step.value;
  }
  function referencesFor(author, references) {
    const result = {};
    for (const id of author.refs || author.r || []) {
      if (typeof id !== 'string') throw new TypeError('Reference IDs required.');
      Object.defineProperty(result, id, {value: own(references, id) ? copy(references[id]) : null,
        enumerable: true, writable: true, configurable: true});
    }
    return result;
  }
  function record(author, references, identityDigest = digest) {
    const authorRevision = identityDigest(author), referenceRevisions = {};
    for (const id of Object.keys(references)) {
      Object.defineProperty(referenceRevisions, id, {value: references[id] === null ? null : identityDigest(references[id]),
        enumerable: true, writable: true, configurable: true});
    }
    return {authorRevision, referenceRevisions, recordRevision: identityDigest({authorRevision, referenceRevisions})};
  }
  function helper() {
    const answers = root.window?.NQAnswers || root.NQAnswers;
    if (answers) return answers;
    if (typeof module === 'object' && module.exports) return require('./answer-presentation.js');
    throw new TypeError('NQAnswers unavailable.');
  }
  function bindingValid(binding, qid, profile) {
    return object(binding) && Object.keys(binding).length === 4 && binding.version === 1 &&
      binding.qid === qid && binding.profile === profile && hashPattern.test(binding.recordRevision);
  }
  function createVerifier(options = {}) {
    return drainSteps(verifierSteps(options, digest));
  }
  function* verifierSteps({manifest, history = []} = {}, identityDigest, isolated = false) {
    const answers = helper(), entries = new Map();
    if (!isolated) { manifest = copy(manifest); history = copy(history); }
    if (manifest?.version !== 1 || typeof manifest.release !== 'string' || !object(manifest.current) || !Array.isArray(history)) {
      throw new TypeError('Published manifest required.');
    }
    function add(entry) {
      const key = entry.qid + '\n' + entry.profile;
      const list = entries.get(key) || [];
      const duplicate = list.find(item => item.recordRevision === entry.recordRevision);
      if (duplicate) {
        if (duplicate.sourceRevision !== entry.sourceRevision) throw new TypeError('Conflicting source profile.');
        if (!entry.historical) list[list.indexOf(duplicate)] = entry;
      } else list.push(entry);
      entries.set(key, list);
    }
    for (const qid of Object.keys(manifest.current)) {
      const value = manifest.current[qid];
      if (!qid.trim() || !object(value) || !hashPattern.test(value.authorRevision) || !hashPattern.test(value.recordRevision) ||
          !object(value.referenceRevisions) || !object(value.sourceRevisions) ||
          Object.values(value.referenceRevisions).some(hash => hash !== null && !hashPattern.test(hash)) ||
          value.recordRevision !== identityDigest({authorRevision: value.authorRevision, referenceRevisions: value.referenceRevisions})) {
        throw new TypeError('Invalid published record.');
      }
      for (const profile of Object.keys(value.sourceRevisions)) {
        if (!profiles.includes(profile) || !hashPattern.test(value.sourceRevisions[profile])) throw new TypeError('Invalid published profile.');
        add({...value, qid, profile, sourceRevision: value.sourceRevisions[profile], release: manifest.release,
          historical: false, policy: {material: false, pending: 'current', answered: 'current'}});
      }
      yield;
    }
    for (const archived of history) {
      if (!object(archived) || typeof archived.qid !== 'string' || !object(archived.author) ||
          archived.author.qid !== archived.qid || typeof archived.release !== 'string' ||
          !object(archived.sources) || !object(archived.references) ||
          archived.policy?.material !== true || archived.policy.pending !== 'update-required') {
        throw new TypeError('Invalid published history.');
      }
      const refs = referencesFor(archived.author, archived.references), identity = record(archived.author, refs, identityDigest);
      for (const profile of Object.keys(archived.sources)) {
        const source = answers.restore(archived.sources[profile]);
        if (!profiles.includes(profile) || !source || source._answerPresentation || String(source.id) !== archived.qid ||
            !answers.present(source, {preserveOrder: true})) {
          throw new TypeError('Invalid archived profile.');
        }
        add({...identity, qid: archived.qid, profile, sourceRevision: identityDigest(source), source,
          author: archived.author, references: refs, release: archived.release, historical: true,
          policy: {material: true, pending: 'update-required', answered: 'historical'}});
        yield;
      }
    }
    // A different objective has a different identity. A declared successor is
    // available only for an explicit user choice; old bindings never alias it.
    const replacements = own(manifest, 'replacements') ? manifest.replacements : {};
    if (!object(replacements)) throw new TypeError('Invalid replacement policy.');
    for (const [previous, replacement] of Object.entries(replacements)) {
      const next = replacement?.qid;
      if (!previous.trim() || !object(replacement) || typeof next !== 'string' || !next.trim() || previous === next ||
          !hashPattern.test(replacement.recordRevision) || own(manifest.current, previous) || !own(manifest.current, next) ||
          !profiles.every(profile => (entries.get(previous + '\n' + profile) || []).some(entry => entry.historical &&
            entry.recordRevision === replacement.recordRevision) &&
            (entries.get(next + '\n' + profile) || []).some(entry => !entry.historical))) {
        throw new TypeError('Invalid replacement identity.');
      }
    }
    function result(entry, question) {
      return {...(question ? {question: copy(question)} : {}),
        ...(entry.source ? {source: copy(entry.source)} : {}),
        ...(entry.author ? {author: copy(entry.author)} : {}),
        ...(entry.references ? {references: copy(entry.references)} : {}),
        binding: {version: 1, qid: entry.qid, profile: entry.profile, recordRevision: entry.recordRevision},
        sourceRevision: entry.sourceRevision, release: entry.release, historical: entry.historical, policy: copy(entry.policy)};
    }
    function choose(list, binding, qid, profile, question) {
      if (binding !== undefined && !bindingValid(binding, qid, profile)) return {status: 'unknown', candidates: []};
      if (binding !== undefined) list = list.filter(entry => entry.recordRevision === binding.recordRevision);
      if (!list.length) return {status: 'unknown', candidates: []};
      if (list.length !== 1) return {status: 'ambiguous', candidates: list.map(entry => result(entry, question))};
      return {status: 'known', value: result(list[0], question), candidates: []};
    }
    function inspect(snapshot, {profile, binding} = {}) {
      try {
        if (!profiles.includes(profile)) return {status: 'unknown', candidates: []};
        const question = answers.restore(snapshot);
        if (!question) return {status: 'unknown', candidates: []};
        const source = question._answerPresentation?.sourceQuestion || question;
        const sourceRevision = question._answerPresentation?.sourceRevision || digest(source), qid = String(question.id);
        const candidates = (entries.get(qid + '\n' + profile) || []).filter(entry =>
          entry.sourceRevision === sourceRevision && (!entry.source || answers.restore(question, entry.source)));
        return choose(candidates, binding, qid, profile, question);
      } catch (_) { return {status: 'unknown', candidates: []}; }
    }
    function inspectLegacy(qid, {profile, binding} = {}) {
      if (!profiles.includes(profile)) return {status: 'unknown', candidates: []};
      return choose(entries.get(String(qid) + '\n' + profile) || [], binding, String(qid), profile);
    }
    function current(qid, profile) {
      const entry = (entries.get(String(qid) + '\n' + profile) || []).find(item => !item.historical);
      return entry ? result(entry) : null;
    }
    return Object.freeze({inspect, inspectLegacy,
      restoreKnown(snapshot, options) { const checked = inspect(snapshot, options); return checked.status === 'known' ? checked.value : null; },
      resolveLegacy(qid, options) { const checked = inspectLegacy(qid, options); return checked.status === 'known' ? checked.value : null; },
      current,
      replacement(qid, profile) { return own(replacements, String(qid)) ? current(replacements[String(qid)].qid, profile) : null; },
      retired(qid, profile) {
        const policy = own(replacements, String(qid)) ? replacements[String(qid)] : null;
        const entry = policy && (entries.get(String(qid) + '\n' + profile) || []).find(value =>
          value.historical && value.recordRevision === policy.recordRevision);
        return entry ? result(entry) : null;
      }});
  }
  function createCatalog(options = {}) {
    return constructionDigests(identityDigest => drainSteps(catalogSteps(options, identityDigest)));
  }
  function* catalogSteps({manifest, history = [], authors, sources, references} = {}, identityDigest, isolated = false) {
    // Só a fábrica assíncrona entrega dados privados, copiados antes da primeira pausa.
    // Na chamada síncrona as referências externas devem ser relidas a cada perfil.
    const verifier = yield* verifierSteps({manifest, history}, identityDigest, isolated), answers = helper();
    const checkedAuthors = isolated ? new Map() : null;
    const authorMap = new Map(), sourceMap = new Map();
    if (!Array.isArray(authors) || !object(sources)) throw new TypeError('Published runtime sources required.');
    if (own(sources, 'study') && !object(references)) throw new TypeError('Study reference registry required.');
    for (const author of isolated ? authors : copy(authors)) {
      if (typeof author.qid !== 'string' || authorMap.has(author.qid)) throw new TypeError('Unique stable authored IDs required.');
      authorMap.set(author.qid, author);
      yield;
    }
    for (const profile of Object.keys(sources)) {
      if (!profiles.includes(profile) || !Array.isArray(sources[profile])) throw new TypeError('Runtime profile required.');
      for (const input of sources[profile]) {
        const source = answers.restore(input), qid = String(source?.id), expected = verifier.current(qid, profile);
        const author = authorMap.get(qid), manifestRecord = manifest.current[qid];
        if (!source || source._answerPresentation || !expected || !author ||
            identityDigest(source) !== expected.sourceRevision ||
            sourceMap.has(qid + '\n' + profile)) throw new TypeError('Runtime source differs from published manifest.');
        let checked = checkedAuthors?.get(qid);
        if (!checked) {
          const refs = references === undefined ? undefined : referencesFor(author, references);
          const identity = refs ? record(author, refs, identityDigest) : { authorRevision: identityDigest(author) };
          if (identity.authorRevision !== manifestRecord.authorRevision) throw new TypeError('Runtime source differs from published manifest.');
          checked = { refs, revision: identity.recordRevision };
          checkedAuthors?.set(qid, checked);
        }
        const refs = checked.refs;
        if (refs && checked.revision !== expected.binding.recordRevision) throw new TypeError('Runtime reference cards differ from published manifest.');
        sourceMap.set(qid + '\n' + profile, {source, author, ...(refs ? {references: refs} : {})});
        yield;
      }
    }
    function hydrate(value, profile) {
      const runtime = value.historical ? value : {...value, ...copy(sourceMap.get(value.binding.qid + '\n' + profile) || null)};
      if (!runtime.author || !runtime.source) return null;
      return runtime;
    }
    function inspect(snapshot, options = {}) {
      const checked = verifier.inspect(snapshot, options);
      if (checked.status === 'known') {
        const value = hydrate(checked.value, options.profile);
        return value ? {...checked, value} : {status: 'unavailable', candidates: []};
      }
      if (checked.status === 'ambiguous') {
        const candidates = checked.candidates.map(value => hydrate(value, options.profile));
        if (candidates.some(value => !value)) return {status: 'unavailable', candidates: []};
        return {...checked, candidates};
      }
      return checked;
    }
    function current(qid, profile) { const value = verifier.current(qid, profile); return value ? hydrate(value, profile) : null; }
    function inspectLegacy(qid, options = {}) {
      const checked = verifier.inspectLegacy(qid, options);
      if (checked.status === 'known') {
        const value = hydrate(checked.value, options.profile);
        return value ? {...checked, value} : {status: 'unavailable', candidates: []};
      }
      if (checked.status === 'ambiguous') return {...checked, candidates: checked.candidates.map(value => hydrate(value, options.profile)).filter(Boolean)};
      return checked;
    }
    return Object.freeze({current, inspect, inspectLegacy,
      replacement(qid, profile) { const value = verifier.replacement(qid, profile); return value ? hydrate(value, profile) : null; },
      retired(qid, profile) { const value = verifier.retired(qid, profile); return value ? hydrate(value, profile) : null; },
      resolve(snapshot, options) { const checked = inspect(snapshot, options); return checked.status === 'known' ? checked.value : null; },
      restoreKnown(snapshot, options) { return verifier.restoreKnown(snapshot, options); },
      resolveLegacy(qid, options) { const checked = inspectLegacy(qid, options); return checked.status === 'known' ? checked.value : null; }});
  }
  async function createCatalogAsync(options = {}) {
    const {manifest, history = [], authors, sources, references} = options;
    // Nothing from the caller is retained across the first await. The async
    // factory accepts JSON snapshots, not getters that can change while paused.
    const snapshot = {manifest: copy(manifest), history: copy(history), authors: copy(authors),
      sources: copy(sources), ...(references === undefined ? {} : {references: copy(references)})};
    const scope = constructionDigestScope(), iterator = catalogSteps(snapshot, scope.digest, true);
    const now = () => root.performance?.now() ?? Date.now();
    const pause = () => new Promise(resolve => setTimeout(resolve, 0));
    // Navegadores sem scheduler.yield podem acrescentar um intervalo de tela
    // a cada timer encadeado. O canal é local e só sinaliza a próxima fatia.
    let channel = null;
    if (root.window && typeof root.scheduler?.yield !== 'function' && typeof root.MessageChannel === 'function') {
      try { channel = new root.MessageChannel(); } catch { /* Usar timers. */ }
    }
    const resumeTask = () => new Promise(resolve => {
      channel.port1.onmessage = resolve;
      channel.port2.postMessage(null);
    });
    const budget = channel ? 12 : 8;
    try {
      // A timer is a real task boundary; a resolved promise would not let the
      // browser handle input or paint while the catalog is being checked.
      await pause();
      let started = now(), slices = 0;
      while (true) {
        const step = iterator.next();
        if (step.done) return step.value;
        if (now() - started >= budget) {
          // As continuações prioritárias de scheduler.yield() podem adiar
          // todos os timers até o fim. A cada três fatias, devolva a vez
          // também à fila normal, inclusive em navegadores com scheduler.
          if (++slices % 3 === 0) await pause();
          else if (channel) await resumeTask();
          else if (typeof root.scheduler?.yield === 'function') await root.scheduler.yield();
          else await pause();
          started = now();
        }
      }
    } finally {
      channel?.port1.close();
      channel?.port2.close();
      try { iterator.return(); } finally { scope.clear(); }
    }
  }
  const api = Object.freeze({VERSION: 1, digest, createVerifier, createCatalog, createCatalogAsync});
  if (root.window) root.window.NQQuestionRevisions = api;
  else root.NQQuestionRevisions = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis === 'object' ? globalThis : this);
