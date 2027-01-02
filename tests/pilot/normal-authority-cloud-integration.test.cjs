'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../..'),source=fs.readFileSync(path.join(root,'js/game.js'),'utf8');
const {create}=require('../../js/normal-authority.js'),{createAuthority}=require('../../js/owner-authority.js'),cloud=require('../../js/cloud-authority.js');
const copy=x=>JSON.parse(JSON.stringify(x));
function section(start,end){const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);return source.slice(a,b);}
async function fixture({canonicalRaw}={}){
 const map=new Map(),held=new Set();const initial={schemaVersion:7,saveOwner:'u',character:'nephros',difficulty:'normal',score:10,correctTotal:1,timestamp:1};
 map.set('nefroquest-save-v7',canonicalRaw===undefined?JSON.stringify(initial):canonicalRaw);map.set('unlockedArticles','[3]');map.set('nefroquest_total_accumulated_knowledge','5');
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const locks={async request(k,o,fn){if(held.has(k))return fn(null);held.add(k);try{return await fn({});}finally{held.delete(k);}}};
 const n=create({storage,locks,createAuthority,owner:'u',currentOwner:()=> 'u',validateSave:s=>s.character==='nephros',newJourneyId:()=> 'j'});await n.bootstrap();
 const counts={stopped:0,reloaded:0,refreshed:0,statsRendered:0};
 const ctx={console,clearTimeout,Date,JSON,Map,Set,Math,Number,NQNormalProgress:n,NQCloudAuthority:cloud,NQ_OWNER_CLOUD_GUARD_VERIFIED:true,
 NQQuestionRevisions:require('../../js/question-revisions.js'),localStorage:storage,authUser:{id:'u'},state:{gameStarted:true},_progressEpoch:1,_saveTimer:null,_autoSaveTimer:null,_saveCleanupBlocked:false,
 CANONICAL_SAVE_KEY:'nefroquest-save-v7',SAVE_KEY:'nefroquest-save',MASTERED_KEY:'mastered',STATS_KEY:'stats',STATS_STORAGE_KEY:'details',
 isCharacterPilot:()=>false,_currentSaveOwner:()=> 'u',_migrateSave:copy,_isSaveTombstone:r=>r===null||r?.save===null,_canonicalSaveRecord:()=>JSON.parse(storage.getItem('nefroquest-save-v7')),
 _cloudBindingCurrent:b=>b.owner==='u'&&b.progressEpoch===ctx._progressEpoch,_cloudStatus:()=>{},_readQuestionSaveExtras:()=>({}),
 getNormalGameStats:()=>({gamesPlayed:0}),getGameStats:()=>({}),_invalidateStatsCache:()=>{},_mergeDetailedStats:(a,b)=>({...a,...b}),
 _renderWelcomeStats(){counts.statsRendered++;},
 _stopLocalJourney(){counts.stopped++;ctx.state.gameStarted=false;ctx._progressEpoch++;},_reloadJourneyCollections(){counts.reloaded++;},refreshWelcomeSave(){counts.refreshed++;}};
 ctx.window=ctx;vm.createContext(ctx);
 for(const [start,end] of [
 ['    const _hardcoreCorrect =', '    function _persistHardcoreBest('],
 ['    function _cloudJourneyFingerprint(', '    async function _readCloudProgress('],
 ['    function _adoptFreshCloudProgress(', '    function _closeCloudProgressConflict('],
 ['    function _buildCloudProgress()', '    async function _commitCloudProgress('],
 ['    async function _commitCloudProgress(', '    async function _syncProgressToCloud('],
 ['    function _mergeCloudProgress(', '    window._mergeCloudProgress =']])vm.runInContext(section(start,end),ctx);
 const binding=()=>({owner:'u',progressEpoch:ctx._progressEpoch});
 return {map,storage,n,ctx,counts,initial,binding,build:()=>ctx._buildCloudProgress(),remember:remote=>ctx._rememberCloudProgress('u',remote),reconcile:remote=>ctx._reconcileCloudProgress(binding(),remote)};
}
test('revisões empatadas convergem nos dois sentidos sem reenvios após confirmar a agenda', async () => {
 const key = 'nefroquest-sr-data';
 const good = { reps: 1, last: 1704067200000, due: 1704240000000, S: 2.4, D: 4.93, interval: 2, lapses: 0 };
 const again = { ...good, due: 1704153600000, S: 0.4, D: 6.81, interval: 1, lapses: 1 };
 for (const [here, there] of [[good,again], [again,good]]) {
  const f = await fixture();
  try {
   const remote = { version: 3, progress: f.build() };
   f.remember(remote);
   f.map.set(key, JSON.stringify({ q: here }));
   remote.progress.srData = { q: there };
   remote.version++;
   assert.equal(f.reconcile(remote), true);
   const merged = f.build();
   assert.deepEqual(merged.srData, { q: again });
   assert.equal(f.ctx._cloudFingerprint(merged) === f.ctx._cloudCheckpoint('u').payload, there === again);
   assert.equal(f.reconcile({ version: 5, progress: merged }), true);
   assert.equal(f.ctx._cloudFingerprint(f.build()), f.ctx._cloudCheckpoint('u').payload);
   assert.equal(f.counts.stopped, 0);
   assert.equal(f.counts.statsRendered, 2);
  } finally { await f.n.release(); }
 }
});

test('pre-canonical recovery keeps progress local until the protected page reloads',async()=>{
 const context={NQ_LEGACY_SAVE_PROMOTION:true,authUser:{id:'u'},_supaClient:{},
  isCharacterPilot:()=>false,_saveCleanupBlocked:false,_normalJourneyStaging:null,_pilotAnswerTransaction:null,
  _cloudStatus:()=>{}};
 context.window=context;
 vm.createContext(context);
 vm.runInContext(section('    function _canSyncLocalProgress(', '    function _writeSaveTombstone('),context);
 vm.runInContext(section('    async function _loadProgressFromCloud(', '    function _renderWelcomeStats('),context);
 assert.equal(context._canSyncLocalProgress('u'),false);
 assert.equal(await context._loadProgressFromCloud(),false);
 assert.equal(await context._loadProgressFromCloud({forSync:true}),false);
});
test('real game reconciliation preserves newer local work when remote ancestor is unchanged, builds push',async()=>{const f=await fixture();try{const remote={version:1,progress:f.build()};f.remember(remote);const before=f.n.loadSave();f.n.save({...before,score:50});assert.equal(f.reconcile(remote),true);assert.equal(f.n.loadSave().score,50);assert.equal(f.counts.stopped,0);const push=f.build();assert.equal(push.ownerAuthority.state.save.score,50);assert.equal(push.ownerAuthority.base,cloud.fingerprint(remote.progress.ownerAuthority.state));assert.equal('save' in push,false);assert.equal('unlockedArticles' in push,false);}finally{await f.n.release();}});
test('a 17.34 tab can refresh its checkpoint while the protected journey keeps its verified ancestor',async()=>{
 const f=await fixture();
 try{
  const remote={version:3,progress:f.build()};
  f.remember(remote);
  const ancestor=cloud.fingerprint(remote.progress.ownerAuthority.state);
  f.n.save({...f.n.loadSave(),score:50});
  const legacy=JSON.stringify({version:3,journey:null,payload:'legacy-reader'});
  f.map.set('nefroquest-cloud:u',legacy);
  assert.equal(f.ctx._cloudCheckpoint('u').authorityBase,ancestor);
  assert.equal(f.reconcile(remote),true);
  assert.equal(f.build().ownerAuthority.base,ancestor);
  assert.equal(f.n.loadSave().score,50);
  assert.equal(f.map.get('nefroquest-cloud:u'),legacy);
 }finally{await f.n.release();}
});
test('real game reconciliation imports direct descendant and retires live memory',async()=>{const f=await fixture();try{const ancestor=f.build(),remote=copy(ancestor);remote.ownerAuthority.base=cloud.fingerprint(ancestor.ownerAuthority.state);remote.ownerAuthority.state.save.score=70;remote.ownerAuthority.state.collections.articles.push(4);assert.equal(f.reconcile({version:2,progress:remote}),true);assert.equal(f.n.loadSave().score,70);assert.deepEqual(f.n.envelope().collections.articles,[3,4]);assert.equal(f.counts.stopped,1);assert.equal(f.counts.reloaded,1);assert.equal(f.ctx.state.gameStarted,false);}finally{await f.n.release();}});
test('real game divergence refuses before legacy stats or collections side effects',async()=>{const f=await fixture();try{const ancestor=f.build();f.remember({version:1,progress:ancestor});f.n.save({...f.n.loadSave(),score:60});const remote=copy(ancestor);remote.ownerAuthority.base=cloud.fingerprint(ancestor.ownerAuthority.state);remote.ownerAuthority.state.save.score=80;remote.stats={gamesPlayed:999};remote.achievements=['injected'];const before=[...f.map];assert.equal(f.reconcile({version:2,progress:remote}),false);assert.deepEqual([...f.map],before);assert.equal(f.counts.stopped,0);}finally{await f.n.release();}});
test('real game identical legacy ancestor permits first authority migration push',async()=>{const f=await fixture();try{assert.equal(f.reconcile({version:4,progress:{save:copy(f.initial),unlockedArticles:[3]}}),true);assert.equal(f.build().ownerAuthority.state.save.journeyId,'j');assert.equal(f.n.loadSave().score,10);}finally{await f.n.release();}});
test('real game divergent legacy first migration is refused without effects',async()=>{const f=await fixture();try{const before=[...f.map];assert.equal(f.reconcile({version:4,progress:{save:{...f.initial,score:11},unlockedArticles:[3],stats:{gamesPlayed:999}}}),false);assert.deepEqual([...f.map],before);}finally{await f.n.release();}});
test('real game offers a legacy cloud journey on a cold page before the library has loaded', async () => {
 const f = await fixture();
 try {
  let shown = 0, review;
  const status = {appendChild(button){review=button;}};
  Object.assign(f.ctx, {document:{getElementById:id=>id==='cloudSyncStatus'?status:null, createElement:()=>({})},
   NQLegacyCloudDecision: require('../../js/legacy-cloud-decision.js'),
   _cloudConflict: null, _showCloudProgressConflict() { shown++; }});
  const save = {...f.initial, journeyId: 'existing-cloud-journey', score: 29};
  const before = [...f.map];
  assert.equal(f.reconcile({version: 4, progress: {save, unlockedArticles: [3, 12]}}), false);
  assert.equal(shown, 0, 'legacy data must not interrupt the running journey');
  assert.equal(review.textContent,'Ver detalhes');
  assert.deepEqual([...f.map],before);
  review.onclick();
  assert.equal(shown, 1, 'valid saved discovery indices do not depend on a loaded library');
  const token = f.ctx._cloudConflict.legacyToken;
  assert.equal(token.remote.save.journeyId, save.journeyId);
  assert.deepEqual(token.remote.collections, {articles: [3, 12], knowledge: 5});
  assert.deepEqual([...f.map], before, 'showing the choice must not migrate local or remote progress');
 } finally { await f.n.release(); }
});
test('real game cloud fingerprint ignores transport base and save timestamps',async()=>{const f=await fixture();try{const first=f.build(),second=copy(first);second.ownerAuthority.base='new-ancestor';second.ownerAuthority.state.save.timestamp=555;second.ownerAuthority.state.save.saveRevision='new';assert.equal(f.ctx._cloudFingerprint(first),f.ctx._cloudFingerprint(second));}finally{await f.n.release();}});

test('real game push reaches CAS write after reconciling unchanged remote ancestor',async()=>{const f=await fixture();try{
 const remote={version:2,progress:f.build()};f.remember(remote);f.n.save({...f.n.loadSave(),score:99});
 const writes=[];const client={from(){return {update(value){writes.push(value);return this;},eq(){return this;},select(){return this;},async maybeSingle(){return {data:{game_progress_version:3},error:null};}};}};
 Object.assign(f.ctx,{_authSessionEpoch:1,_characterCloudConflict:false,_canSyncLocalProgress:()=>true,_scheduleCloudSync:()=>{},
 _cloudBinding:()=>({...f.binding(),authEpoch:1,client}),_loadProgressFromCloud:async()=>f.reconcile(remote)});
 assert.equal(await f.ctx._pushCloudProgress({...f.binding(),authEpoch:1,client}),true);
 assert.equal(writes.length,1);assert.equal(writes[0].game_progress_version,3);assert.equal(writes[0].game_progress.ownerAuthority.state.save.score,99);
 }finally{await f.n.release();}});

test('real game rereads the cloud checkpoint after PT409 before retrying local progress', async () => {
 const f = await fixture();
 try {
  const ancestor = f.build();
  f.remember({version: 2, progress: ancestor});
  f.n.save({...f.n.loadSave(), score: 99});
  const writes = [];
  const guards = [];
  let reads = 0;
  const client = {from() { return {
   update(value) { writes.push(value); return this; },
   eq(field, value) { if (field === 'game_progress_version') guards.push(value); return this; },
   select() { return this; },
   async maybeSingle() {
    return writes.length === 1
     ? {data: null, error: {code: 'PT409'}}
     : {data: {game_progress_version: 4}, error: null};
   },
  }; }};
  const binding = () => ({...f.binding(), authEpoch: 1, client});
  Object.assign(f.ctx, {_authSessionEpoch: 1, _characterCloudConflict: false, _canSyncLocalProgress: () => true,
   _scheduleCloudSync() {}, _cloudBinding: binding,
   async _loadProgressFromCloud() { return f.reconcile({version: 1 + ++reads, progress: ancestor}); },
  });
  assert.equal(await f.ctx._pushCloudProgress(binding()), true);
  assert.equal(reads, 2);
  assert.deepEqual(guards, [2, 3]);
  assert.deepEqual(writes.map(value => value.game_progress_version), [3, 4]);
  assert.deepEqual(writes.map(value => value.game_progress.ownerAuthority.state.save.score), [99, 99]);
  assert.equal(f.ctx._cloudCheckpoint('u').version, 4);
 } finally { await f.n.release(); }
});

test('a fresh account can upload its first journey after the empty cloud write outlives its binding', async () => {
 const f = await fixture({canonicalRaw: 'null'});
 try {
  let row = {game_progress_version: 0, game_progress: null};
  let confirmEmptyWrite;
  const guardedVersions = [];
  const writes = [];
  const statuses = [];
  let conflicts = 0;
  const client = {from(table) {
   assert.equal(table, 'profiles');
   let candidate, expectedVersion;
   return {
    update(value) { candidate = copy(value); return this; },
    eq(field, value) {
     if (field === 'id') assert.equal(value, 'u');
     else { assert.equal(field, 'game_progress_version'); expectedVersion = value; }
     return this;
    },
    select() { return this; },
    async single() { return {data: copy(row), error: null}; },
    maybeSingle() {
     assert.equal(expectedVersion, row.game_progress_version);
     assert.equal(candidate.game_progress_version, expectedVersion + 1);
     guardedVersions.push(expectedVersion);
     writes.push(candidate);
     row = candidate;
     const result = {data: {game_progress_version: candidate.game_progress_version}, error: null};
     return expectedVersion === 0 ? new Promise(resolve => { confirmEmptyWrite = () => resolve(result); }) : Promise.resolve(result);
    }
   };
  }};
  Object.assign(f.ctx, {_supaClient: client, _authSessionEpoch: 1, _normalJourneyStaging: false,
   _pilotAnswerTransaction: null, _characterCloudConflict: false, _cloudReadFlight: null, _cloudConflict: null,
   _authorityCloudDeferred: new Map(), _scheduleCloudSync() {}, _cloudStatus: text => statuses.push(text),
   _showCloudProgressConflict() { conflicts++; }, NQAuthorityCloudDecision: require('../../js/authority-cloud-decision.js')});
  for (const [start, end] of [
   ['    function _cloudBinding()', '    function _cloudStatus('],
   ['    function _canSyncLocalProgress(', '    function _writeSaveTombstone('],
   ['    async function _readCloudProgress(', '    function _reconcileCloudProgress('],
   ['    async function _loadProgressFromCloud(', '    function _renderWelcomeStats(']
  ]) vm.runInContext(section(start, end), f.ctx);

  assert.equal(await f.ctx._loadProgressFromCloud({forSync: true}), true);
  const firstWrite = f.ctx._commitCloudProgress(f.ctx._cloudBinding(), 0, f.build());
  assert.equal(row.game_progress.ownerAuthority.state.save, null);
  f.ctx._progressEpoch++;
  f.n.startJourney({...f.initial, journeyId: 'first-journey', difficulty: 'easy', correctTotal: 0, xp: 0});
  const continued = {...f.n.loadSave(), correctTotal: 1, xp: 31, gold: 44, currentQuestionId: 'next-question'};
  f.n.save(continued);
  confirmEmptyWrite();
  assert.equal(await firstWrite, 'obsolete');
  assert.equal(f.ctx._cloudCheckpoint('u').authorityBase, null);
  assert.doesNotMatch(statuses.join(' '), /Salvo na nuvem/);

  await f.n.release();
  await f.n.bootstrap();
  assert.equal(await f.ctx._pushCloudProgress(f.ctx._cloudBinding()), true);
  assert.equal(conflicts, 0);
  assert.deepEqual(guardedVersions, [0, 1]);
  const uploaded = writes[1].game_progress.ownerAuthority;
  const empty = writes[0].game_progress.ownerAuthority.state;
  assert.equal(uploaded.base, cloud.fingerprint(empty));
  assert.equal(cloud.fingerprint(uploaded.transitionPath[0]), cloud.fingerprint(empty));
  assert.deepEqual(uploaded.transitionPath.at(-1).save, continued);
  assert.deepEqual(f.n.loadSave(), continued);
  assert.equal(f.ctx._cloudCheckpoint('u').version, 2);
  assert.equal(statuses.at(-1), 'Salvo na nuvem');
 } finally { await f.n.release(); }
});

test('first journey recovery leaves distinct or previously synchronized branches untouched', async () => {
 const variants = [
  ['intentional reset', state => { state.resetEpoch = 1; state.tombstone = {reason: 'reset', epoch: 1}; }],
  ['another owner', state => { state.owner = 'other'; }],
  ['existing collection', state => { state.collections.articles = [3]; }],
  ['independent journey', (state, f) => {
   state.save = {...f.initial, journeyId: 'another-journey'};
   state.resetEpoch = 1;
   state.tombstone = {reason: 'journey', epoch: 1};
  }],
  ['a different known cloud ancestor', (_state, f) => f.remember({version: 1, progress: f.build()})]
 ];
 for (const [name, change] of variants) {
  const f = await fixture({canonicalRaw: 'null'});
  try {
   const remote = {version: 2, progress: f.build()};
   f.n.startJourney({...f.initial, journeyId: 'local-journey'});
   f.n.save({...f.n.loadSave(), xp: 31});
   change(remote.progress.ownerAuthority.state, f);
   const before = [...f.map];
   assert.equal(f.reconcile(remote), false, name);
   assert.deepEqual([...f.map], before, name);
  } finally { await f.n.release(); }
 }
});

test('a migrated local journey uses the untouched protected cloud root without losing local progress', async () => {
 const legacySave = {schemaVersion:7, saveOwner:'u', journeyId:'migrated-journey', character:'nephros', difficulty:'easy',
  xp:31, correctTotal:1, gold:44, currentQuestionId:'next-question', answered:false};
 const originalBytes = JSON.stringify(legacySave);
 const local = await fixture({canonicalRaw:originalBytes});
 const fresh = await fixture({canonicalRaw:'null'});
 try {
  const remote = {version:1, progress:fresh.build()};
  assert.equal(local.n.envelope().resetEpoch, 0);
  assert.equal(local.n.envelope().source.transitionJournal, undefined);
  assert.equal(local.n.beginTransaction(), true);
  const receipt = local.n.stageChest();
  local.n.commit({...legacySave, xp:52, currentQuestionId:'later-question'});
  const before = local.n.envelope();
  const raw = [...local.map];

  assert.equal(local.reconcile({...remote, version:2}), false, 'a later empty cloud revision needs review');
  assert.deepEqual([...local.map], raw);
  const changedBase = copy(remote);
  changedBase.progress.ownerAuthority.base = 'another-known-state';
  assert.equal(local.reconcile(changedBase), false, 'the first protected root has no ancestor of its own');
  assert.deepEqual([...local.map], raw);

  const writes = [];
  const notices = [];
  const client = {from() { return {
   update(candidate) { writes.push(candidate); return this; },
   eq(field, value) { if (field === 'game_progress_version') assert.equal(value, 1); return this; },
   select() { return this; }, async maybeSingle() { return {data:{game_progress_version:2}, error:null}; }
  }; }};
  const binding = () => ({...local.binding(), authEpoch:1, client});
  Object.assign(local.ctx, {_authSessionEpoch:1, _characterCloudConflict:false, _canSyncLocalProgress:()=>true,
   _scheduleCloudSync() {}, _cloudBinding:binding, _loadProgressFromCloud:async () => local.reconcile(remote),
   _toast: message => notices.push(message)});
  assert.equal(await local.ctx._pushCloudProgress(binding()), true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].game_progress_version, 2);
  const uploaded = writes[0].game_progress.ownerAuthority;
  assert.equal(uploaded.base, cloud.fingerprint(remote.progress.ownerAuthority.state));
  assert.equal(uploaded.state.resetEpoch, 1);
  assert.deepEqual(uploaded.state.save, before.save);
  assert.deepEqual(uploaded.state.collections, before.collections);
  assert.deepEqual(uploaded.state.receipts, [receipt]);
  assert.equal(local.counts.stopped, 0, 'moving upload metadata does not close the live journey');
  assert.equal(local.n.envelope().source.saveRaw, originalBytes);
  assert.equal(local.storage.getItem('nefroquest-save-v7'), originalBytes);
  assert.deepEqual(local.n.envelope().save, before.save);
  assert.equal(local.ctx._cloudCheckpoint('u').version, 2);
  assert.deepEqual(notices, ['Jornada recuperada e salva na nuvem.']);
  assert.equal(local.reconcile({version:2, progress:writes[0].game_progress}), true);
  assert.equal(local.n.envelope().source.migratedFirstUpload, undefined);
  assert.deepEqual(notices, ['Jornada recuperada e salva na nuvem.']);
 } finally { await Promise.all([local.n.release(), fresh.n.release()]); }
});

test('a migrated first upload recognizes an identical empty root republished at revision two', async () => {
 const save = {schemaVersion:7, saveOwner:'u', journeyId:'migrated', character:'nephros', difficulty:'easy',
  xp:31, correctTotal:1, gold:44, currentQuestionId:'first'};
 const originalBytes = JSON.stringify(save);
 const local = await fixture({canonicalRaw:originalBytes});
 const fresh = await fixture({canonicalRaw:'null'});
 const otherCheckpoint = await fixture({canonicalRaw:originalBytes});
 try {
  const remote = {version:2, progress:fresh.build()};
  const root = remote.progress.ownerAuthority.state;
  remote.progress.ownerAuthority.base = JSON.stringify(root);
  otherCheckpoint.remember({version:1, progress:otherCheckpoint.build()});
  assert.equal(otherCheckpoint.reconcile(remote), false, 'a known different cloud ancestor must remain a conflict');
  assert.deepEqual(otherCheckpoint.n.loadSave(), save);

  const before = [...local.map];
  for (const change of [
   cloud => { cloud.base = null; },
   cloud => { cloud.base = 'not a JSON state'; },
   cloud => { cloud.base = JSON.stringify({...root, collections:{articles:[3], knowledge:0}}); },
   cloud => { cloud.transitionPath = []; }
  ]) {
   const incompatible = copy(remote);
   change(incompatible.progress.ownerAuthority);
   assert.equal(local.reconcile(incompatible), false);
   assert.deepEqual([...local.map], before);
  }
  const forgedFirstRoot = copy(remote);
  forgedFirstRoot.version = 1;
  forgedFirstRoot.progress.ownerAuthority.base = null;
  forgedFirstRoot.progress.ownerAuthority.transitionPath = [];
  assert.equal(local.reconcile(forgedFirstRoot), false, 'even a first publication must have no transition history');
  assert.deepEqual([...local.map], before);

  assert.equal(local.reconcile(remote), true);
  let accepted;
  const notices = [];
  const client = {from() { return {
   update(candidate) { accepted = {version:candidate.game_progress_version, progress:copy(candidate.game_progress)}; return this; },
   eq(field, value) { if (field === 'game_progress_version') assert.equal(value, 2); return this; },
   select() { return this; }, async maybeSingle() { throw new Error('response lost'); }
  }; }};
  Object.assign(local.ctx, {_canSyncLocalProgress:()=>true, _toast:message=>notices.push(message)});
  await assert.rejects(local.ctx._commitCloudProgress({...local.binding(),client}, 2, local.build()), /response lost/);
  assert.equal(accepted.version, 3);
  assert.equal(local.n.envelope().source.migratedFirstUpload.version, 3);
  assert.equal(accepted.progress.ownerAuthority.base, cloud.fingerprint(root));
  assert.deepEqual(accepted.progress.ownerAuthority.state.save, save);
  const newerSave = {...save, xp:52, correctTotal:2, currentQuestionId:'second'};
  local.n.save(newerSave);
  assert.equal(local.reconcile(accepted), true);
  assert.deepEqual(local.n.loadSave(), newerSave);
  assert.equal(local.n.envelope().source.saveRaw, originalBytes);
  assert.deepEqual(notices, ['Jornada recuperada e salva na nuvem.']);
 } finally { await Promise.all([local.n.release(), fresh.n.release(), otherCheckpoint.n.release()]); }
});

test('a lost first upload confirmation does not turn a later answer into a cloud conflict', async () => {
 const save = {schemaVersion:7, saveOwner:'u', journeyId:'migrated', character:'nephros', difficulty:'easy',
  xp:31, correctTotal:1, gold:44, currentQuestionId:'first'};
 const local = await fixture({canonicalRaw:JSON.stringify(save)});
 const fresh = await fixture({canonicalRaw:'null'});
 try {
  const empty = {version:1, progress:fresh.build()};
  assert.equal(local.reconcile(empty), true);
  let cloudRow;
  const notices = [];
  const client = {from() { return {
   update(candidate) {
    cloudRow = {version:candidate.game_progress_version, progress:copy(candidate.game_progress)};
    return this;
   },
   eq() { return this; }, select() { return this; },
   async maybeSingle() { throw new Error('lost confirmation after commit'); }
  }; }};
  Object.assign(local.ctx, {_canSyncLocalProgress:()=>true, _toast:message=>notices.push(message)});
  await assert.rejects(local.ctx._commitCloudProgress({...local.binding(),client}, 1, local.build()), /lost confirmation/);
  assert.equal(local.ctx._cloudCheckpoint('u').version, 1);
  const advanced = {...save, xp:52, correctTotal:2, currentQuestionId:'second'};
  local.n.save(advanced);
  await local.n.release();
  await local.n.bootstrap();

  const variants = [
   {...cloudRow, version:3},
   {...cloudRow, progress:copy(cloudRow.progress)},
   {...cloudRow, progress:copy(cloudRow.progress)}
  ];
  variants[1].progress.ownerAuthority.state.receipts.push({id:'different-receipt', journeyId:'migrated', phase:'earned'});
  variants[1].progress.ownerAuthority.transitionPath.at(-1).receipts = variants[1].progress.ownerAuthority.state.receipts;
  variants[2].progress.ownerAuthority.state.save.journeyId = 'independent';
  variants[2].progress.ownerAuthority.transitionPath.at(-1).save.journeyId = 'independent';
  const before = [...local.map];
  for (const variant of variants) {
   assert.equal(local.reconcile(variant), false);
   assert.deepEqual([...local.map], before);
  }

  assert.equal(local.reconcile(cloudRow), true);
  const receipt = local.n.envelope().source.migratedFirstUpload;
  assert.equal(receipt.version, 2);
  assert.equal(receipt.digest, local.ctx.NQQuestionRevisions.digest(cloudRow.progress.ownerAuthority));
  assert.deepEqual(local.n.loadSave(), advanced);
  assert.equal(local.ctx._cloudCheckpoint('u').version, 2);
  assert.equal(local.build().ownerAuthority.base, cloud.fingerprint(cloudRow.progress.ownerAuthority.state));
  assert.deepEqual(local.build().ownerAuthority.state.save, advanced);
  assert.equal(local.counts.stopped, 0);
  assert.deepEqual(notices, ['Jornada recuperada e salva na nuvem.']);
  assert.equal(local.reconcile(cloudRow), true);
  assert.deepEqual(notices, ['Jornada recuperada e salva na nuvem.']);
 } finally { await Promise.all([local.n.release(), fresh.n.release()]); }
});

test('the migrated first upload stays retryable after repeated network failures and a newer empty checkpoint', async () => {
 const save = {schemaVersion:7, saveOwner:'u', journeyId:'migrated', character:'nephros', difficulty:'easy',
  xp:31, correctTotal:1, currentQuestionId:'first'};
 const local = await fixture({canonicalRaw:JSON.stringify(save)});
 const fresh = await fixture({canonicalRaw:'null'});
 try {
  let cloudRow = {version:1, progress:fresh.build()};
  assert.equal(local.reconcile(cloudRow), true);
  const attempts = [], notices = [];
  let shouldCommit = false, loseConfirmation = false;
  const client = {from() {
   let request;
   return {
    update(candidate) { request = copy(candidate); attempts.push(request); return this; },
    eq(field, value) { if (field === 'game_progress_version') assert.equal(value, cloudRow.version); return this; },
    select() { return this; },
    async maybeSingle() {
     if (!shouldCommit) throw new Error('network failed before commit');
     cloudRow = {version:request.game_progress_version, progress:request.game_progress};
     if (loseConfirmation) throw new Error('confirmation lost');
     return {data:{game_progress_version:cloudRow.version}, error:null};
    }
   };
  }};
  const send = () => local.ctx._commitCloudProgress({...local.binding(),client}, cloudRow.version, local.build());
  Object.assign(local.ctx, {_canSyncLocalProgress:()=>true, _scheduleCloudSync() {}, _toast:message=>notices.push(message)});
  for (let index=0; index<6; index++) {
   await assert.rejects(send(), /network failed before commit/);
   local.n.save({...save, xp:52+index, correctTotal:2+index, currentQuestionId:`later-${index}`});
  }
  await local.n.release();
  await local.n.bootstrap();
  const newest = local.n.loadSave();
  cloudRow.version = 2;
  assert.equal(local.reconcile(cloudRow), true);
  shouldCommit = true;
  loseConfirmation = true;
  await assert.rejects(send(), /confirmation lost/);
  assert.equal(cloudRow.version, 3);
  assert.equal(local.reconcile(cloudRow), true);
  assert.deepEqual(local.n.loadSave(), newest);
  assert.equal(notices.length, 1);
  assert.equal(attempts.length, 7);
  for (const attempt of attempts) assert.deepEqual(attempt.game_progress.ownerAuthority, attempts[0].game_progress.ownerAuthority);
  assert.equal(cloudRow.progress.ownerAuthority.state.save.xp, 31);

  loseConfirmation = false;
  assert.equal(await send(), 'saved');
  assert.equal(cloudRow.version, 4);
  assert.deepEqual(cloudRow.progress.ownerAuthority.state.save, newest);
  assert.equal(notices.length, 1);
 } finally { await Promise.all([local.n.release(), fresh.n.release()]); }
});

test('raw-null migration cannot use unowned source collections to overwrite legacy cloud',async()=>{const f=await fixture({canonicalRaw:'null'});try{const before=[...f.map];assert.equal(f.reconcile({version:4,progress:{save:null,unlockedArticles:[3]}}),false,'Unowned source articles are not proof of an identical cloud ancestor');assert.deepEqual([...f.map],before);}finally{await f.n.release();}});
test('real game cloud guard remains fail-closed when deployment gate is off',async()=>{const f=await fixture();try{const remote=f.build(),before=[...f.map];f.ctx.NQ_OWNER_CLOUD_GUARD_VERIFIED=false;assert.throws(()=>f.build(),e=>e.code==='CLOUD_GUARD_REQUIRED');assert.equal(f.reconcile({version:1,progress:remote}),false);assert.deepEqual([...f.map],before);}finally{await f.n.release();}});
test('real cloud loader acquires retired authority before any legacy reconcile or empty marker write',async()=>{
 const f=await fixture();let resumed;
 try {
  f.n.retireLegacySources();await f.n.release();delete f.ctx.NQNormalProgress;
  let acquired=0,remoteReads=0;
  Object.assign(f.ctx,{NQ_DURABLE_PROGRESS:true,NQ_OWNER_CLOUD_GUARD_VERIFIED:false,_supaClient:{},_authSessionEpoch:1,_normalJourneyStaging:false,_pilotAnswerTransaction:null,
   async _ensureNormalAuthority(){acquired++;resumed=create({storage:f.storage,locks:{request:async(k,o,fn)=>fn({})},createAuthority,owner:'u',currentOwner:()=> 'u',validateSave:s=>s.character==='nephros',newJourneyId:()=> 'j'});await resumed.bootstrap();f.ctx.NQNormalProgress=resumed;return true;},
   async _readCloudProgress(){remoteReads++;throw Error('must not use legacy cloud');},_writeSaveTombstone(){throw Error('must not overwrite retired custody');}});
  vm.runInContext(section('    async function _loadProgressFromCloud(', '    function _renderWelcomeStats('),f.ctx);
  assert.equal(await f.ctx._loadProgressFromCloud(),false);assert.equal(acquired,1);assert.equal(remoteReads,0);
  assert.equal(resumed.loadSave().score,10);
  assert.equal(f.storage.getItem('nefroquest-save-v7'),resumed.envelope().source.guard.saveRaw);
  assert.equal(JSON.parse(f.storage.getItem('nefroquest-save-v7')).saveRevision,undefined);
 } finally {if(resumed)await resumed.release();else await f.n.release();}
});

async function atriumPair(retainJournal=false) {
 const f=await fixture();
 f.n.startJourney({...f.n.loadSave(),journeyId:'stable',level:2,xp:31,chestsOpened:1,lives:4});
 f.n.mutate(e=>{e.receipts.push({id:'stable:chest:1',journeyId:'stable',phase:'consumed',reward:{points:10}});});
 const initial=f.build();
 f.remember({version:7,progress:initial});
 if(!retainJournal)f.n.authority.acknowledgeCloud(initial.ownerAuthority.state);
 prepareAtrium(f);
 const prior=copy(initial.ownerAuthority.state);
 prior.save.currentQuestionId='next';
 prior.save.questionPresentation={id:'next'};
 prior.save.answered=false;
 const progress=copy(initial);
 const remote=progress.ownerAuthority.state;
 Object.assign(remote.save,{currentQuestionId:'next',questionPresentation:{id:'next'},answered:true,correctTotal:2,xp:44,score:20});
 progress.ownerAuthority.base=cloud.fingerprint(prior);
 return {f,prior,row:{version:9,progress},remote};
}
function prepareAtrium(f){
 Object.assign(f.ctx,{
  _cloudConflict:null,_authorityCloudDeferred:new Map(),_continueGamePending:false,_normalJourneyStaging:false,
  _pilotAnswerTransaction:null,_loadingNextQuestion:false,_forja:null,
  document:{getElementById:id=>({classList:{contains:name=>name==='hidden'&&id==='mainApp'}})},
  _readQuestionSaveExtras:save=>save.currentQuestionId!=='bad'
 });
 f.ctx.state.gameStarted=false;
}

test('the Atrium verifies two successive cloud writes and persists only the final state',async()=>{
 for(const correct of [true,false]){
  const {f,prior,row,remote}=await atriumPair();
  try{
   if(!correct){remote.save.correctTotal=1;remote.save.lives--;}
   assert.throws(()=>f.n.importCloud(row.progress.ownerAuthority),{code:'CLOUD_CONFLICT'});
   const original=f.n.envelope();
   assert.equal(f.reconcile(row),true);
   assert.deepEqual(f.n.loadSave(),remote.save);
   assert.deepEqual(f.n.chestReceipts(),original.receipts);
   assert.equal(f.n.envelope().revision,original.revision+1);
   assert.equal(f.ctx._cloudCheckpoint('u').version,row.version);
   assert.equal(f.ctx._cloudCheckpoint('u').authorityBase,cloud.fingerprint(remote));
   assert.equal(row.progress.ownerAuthority.base,cloud.fingerprint(prior));
   assert.equal(f.reconcile(row),true);
   assert.equal(f.n.envelope().revision,original.revision+1);
   assert.equal(f.counts.stopped,1);
  }finally{await f.n.release();}
 }
});

test('a confirmed initial write can retain its startup journal until the next verified read',async()=>{
 const {f,row,remote}=await atriumPair(true);
 try{
  const journal=f.n.envelope().source.transitionJournal;
  assert.ok(journal.length);
  assert.equal(f.reconcile(row),true);
  assert.deepEqual(f.n.loadSave(),remote.save);
  assert.equal(f.n.envelope().source.transitionJournal.length,0);
  assert.equal(f.ctx._cloudCheckpoint('u').version,row.version);
 }finally{await f.n.release();}
});

test('a migrated journal must match both the confirmed revision and the frozen first write',async()=>{
 for(const condition of ['confirmed','revision','digest','end','missing checkpoint']){
  const save={schemaVersion:7,saveOwner:'u',journeyId:'migrated',character:'nephros',difficulty:'easy',
   level:1,xp:31,correctTotal:1,currentQuestionId:'first'};
  const f=await fixture({canonicalRaw:JSON.stringify(save)}),fresh=await fixture({canonicalRaw:'null'});
  try{
   assert.equal(f.reconcile({version:1,progress:fresh.build()}),true);
   const progress=f.build();
   const upload=f.n.authority.freezeMigratedFirstUpload(2,progress.ownerAuthority,f.ctx.NQQuestionRevisions.digest);
   if(condition!=='missing checkpoint')f.remember({version:2,progress:{...progress,ownerAuthority:upload}});
   prepareAtrium(f);
   const current=f.n.envelope(),pending=current.source.migratedFirstUpload;
   if(condition==='revision')pending.version++;
   if(condition==='digest')pending.digest='sha256:'+'0'.repeat(64);
   if(condition==='end')pending.end={...upload.state,save:{...save,xp:21}};
   f.map.set(f.n.authority.key,JSON.stringify(current));
   const prior=copy(upload.state);
   Object.assign(prior.save,{currentQuestionId:'next',questionPresentation:{id:'next'},answered:false});
   const next=copy(prior);
   Object.assign(next.save,{answered:true,correctTotal:2,xp:45});
   const row={version:f.ctx._cloudCheckpoint('u').version+2,progress:{...progress,
    ownerAuthority:{format:upload.format,base:cloud.fingerprint(prior),state:next}}};
   const before=[...f.map];
   assert.equal(f.reconcile(row),condition==='confirmed',condition);
   if(condition==='confirmed'){
    assert.equal(f.n.loadSave().correctTotal,2);
    assert.equal(f.n.envelope().source.migratedFirstUpload,undefined);
   }else assert.deepEqual([...f.map],before,condition);
  }finally{await Promise.all([f.n.release(),fresh.n.release()]);}
 }
});

test('an unverified second write never replaces the local journey or imports statistics',async()=>{
 for(const [label,change] of [
  ['local answer',({f})=>f.n.save({...f.n.loadSave(),correctTotal:3})],
  ['local collection',({f})=>f.n.mutate(e=>{e.collections.knowledge++;})],
  ['local chest',({f})=>f.n.mutate(e=>{e.receipts.push({id:'new',journeyId:'stable',phase:'earned'});})],
  ['other account',({prior})=>{prior.owner='other';}],
  ['different journey',({prior})=>{prior.save.journeyId='other';}],
  ['different epoch',({remote})=>{remote.resetEpoch++;}],
  ['different character',({remote})=>{remote.save.character='aquaria';}],
  ['changed collection',({prior})=>{prior.collections.articles=[];}],
  ['missing receipt',({prior})=>{prior.receipts=[];}],
  ['receipt reverted',({remote})=>{remote.receipts[0].phase='earned';}],
  ['receipt changed',({prior})=>{prior.receipts[0].reward.points=90;}],
  ['level regression',({remote})=>{remote.save.level=1;}],
  ['XP regression',({remote})=>{remote.save.xp=0;}],
  ['missing XP',({remote})=>{delete remote.save.xp;}],
  ['two answers',({prior})=>{prior.save.answered=true;}],
  ['missing answer',({remote})=>{remote.save.answered=false;}],
  ['changed options',({remote})=>{remote.save.questionPresentation={id:'next',order:[1,2]};}],
  ['two successes',({remote})=>{remote.save.correctTotal=3;}],
  ['changed balance',({prior})=>{prior.save.gold=100;}],
  ['correct count regression',({prior})=>{prior.save.correctTotal=0;}],
  ['invalid presentation',({prior})=>{prior.save.currentQuestionId='bad';}],
  ['invalid answer',({remote})=>{remote.save.currentQuestionId='bad';}],
  ['pending forge',({prior})=>{prior.save.forjaPending={id:'pending'};}],
  ['no confirmed checkpoint',({f})=>f.map.delete('nefroquest-authority-cloud-v1:u')],
  ['one write',({row})=>{row.version=8;}],
  ['missing intermediate write',({row})=>{row.version=10;}],
  ['transition journal',({row,remote})=>{row.progress.ownerAuthority.transitionPath=[remote];}],
  ['active game',({f})=>{f.ctx.document.getElementById=()=>({classList:{contains:()=>false}});}],
  ['local decision',({f})=>f.ctx._authorityCloudDeferred.set('u','keep')],
  ['active transaction',({f})=>f.n.beginTransaction()],
  ['guard disabled',({f})=>{f.ctx.NQ_OWNER_CLOUD_GUARD_VERIFIED=false;}],
  ['noncanonical base',({row})=>{row.progress.ownerAuthority.base+=' ';}],
  ['malformed base',({row})=>{row.progress.ownerAuthority.base='{';}]
 ]){
  const pair=await atriumPair(),{f,prior,row}=pair;
  try{
   const base=row.progress.ownerAuthority.base;
   change(pair);
   if(row.progress.ownerAuthority.base===base)row.progress.ownerAuthority.base=cloud.fingerprint(prior);
   row.progress.achievements=['unverified'];row.progress.stats={gamesPlayed:999};
   const before=[...f.map];
   assert.equal(f.reconcile(row),false,label);
   assert.deepEqual([...f.map],before,label);
   assert.equal(f.counts.stopped,0,label);
  }finally{f.n.rollback();await f.n.release();}
 }
});

// Offline transitions are deliberately conservative. These regressions must stay
// blocking until a versioned, server-verified epoch journal replaces rejection.
test('offline multiple journeys preserve local state after ancestor reads, reload and remote divergence',async()=>{
 const f=await fixture();try{
  const ancestor={version:3,progress:f.build()};f.remember(ancestor);
  f.n.startJourney({...f.n.loadSave(),journeyId:'offline-1'});
  f.n.startJourney({...f.n.loadSave(),journeyId:'offline-2'});
  const current=f.n.envelope(),before=[...f.map];
  assert.equal(current.resetEpoch,2);
  assert.equal(f.reconcile(ancestor),true,'unchanged remote ancestor leaves offline progress intact');
  assert.deepEqual(f.n.envelope(),current);
  const exported=f.build();assert.equal(exported.ownerAuthority.state.resetEpoch,2);
  assert.equal(exported.ownerAuthority.base,cloud.fingerprint(ancestor.progress.ownerAuthority.state));
  await f.n.release();await f.n.bootstrap();
  assert.deepEqual(f.n.envelope(),current,'reload preserves all offline epochs');
  const changed=copy(ancestor);changed.version++;changed.progress.ownerAuthority.base=cloud.fingerprint(ancestor.progress.ownerAuthority.state);
  changed.progress.ownerAuthority.state.save.score=999;
  assert.equal(f.reconcile(changed),false);assert.deepEqual(f.n.envelope(),current);
 }finally{await f.n.release();}
});
test('offline reset plus new journey remains owner-bound and stale cloud cannot restore discarded acervo',async()=>{
 const f=await fixture();try{
  const ancestor={version:5,progress:f.build()};f.remember(ancestor);
  const save=f.n.loadSave();f.n.reset();f.n.startJourney({...save,journeyId:'after-reset',score:0});
  const reset=f.n.envelope();assert.equal(reset.resetEpoch,2);assert.deepEqual(reset.collections,{articles:[],knowledge:0});
  assert.equal(f.reconcile(ancestor),true);assert.deepEqual(f.n.envelope(),reset);
  const changed=copy(ancestor);changed.version++;
  changed.progress.ownerAuthority.base=cloud.fingerprint(ancestor.progress.ownerAuthority.state);
  changed.progress.ownerAuthority.state.collections.articles.push(9);
  const before=[...f.map];assert.equal(f.reconcile(changed),false);assert.deepEqual([...f.map],before);
  await f.n.release();await f.n.bootstrap();
  assert.deepEqual(f.n.envelope(),reset);
 }finally{await f.n.release();}
});
test('multi-epoch remote and transition-with-reward fail before stats, collections or receipt effects',async()=>{
 for(const scenario of ['multiple-journeys','reset-and-journey','journey-and-reward']){
  const f=await fixture();try{
   const initial=f.build(),remote=copy(initial);remote.ownerAuthority.base=cloud.fingerprint(initial.ownerAuthority.state);
   const s=remote.ownerAuthority.state;s.resetEpoch=scenario==='journey-and-reward'?1:2;
   s.tombstone={reason:'journey',epoch:s.resetEpoch};s.save.journeyId='offline-next';
   if(scenario==='reset-and-journey')s.collections={articles:[],knowledge:0};
   if(scenario==='journey-and-reward'){s.receipts.push({id:'synthetic-pending',journeyId:'offline-next',phase:'earned'});s.collections.knowledge++;}
   remote.stats={gamesPlayed:999};remote.achievements=['must-not-import'];
   const before=[...f.map];assert.equal(f.reconcile({version:2,progress:remote}),false,scenario);
   assert.deepEqual([...f.map],before,scenario);assert.equal(f.counts.stopped,0);
  }finally{await f.n.release();}
 }
});

test('catch-up across multiple writes requires one unchanged journey and preserves its receipts',async()=>{
 for(const [label,change] of [
  ['valid',()=>{}],
  ['stale version',({row})=>{row.version=7;}],
  ['wrong owner',({remote})=>{remote.owner='other';}],
  ['other journey',({remote})=>{remote.save.journeyId='other';}],
  ['changed hero',({remote})=>{remote.save.character='other';}],
  ['missing receipt',({remote})=>{remote.receipts=[];}],
  ['altered reward',({prior})=>{prior.receipts[0].reward.points++;}],
  ['rollback',({remote})=>{remote.save.correctTotal=0;}],
  ['reset',({remote})=>{remote.resetEpoch++;}],
  ['forge',({prior})=>{prior.save.forjaPending={id:1};}],
  ['invalid benefit',({prior})=>{prior.save.classBenefits={creditedEvents:['invalid']};}],
  ['question',({remote})=>{remote.save.currentQuestionId='bad';}],
  ['local change',({f})=>{f.n.save({...f.n.loadSave(),score:90});}],
  ['invalid parent',({prior})=>{prior.owner='stale';}],
  ['unexpected state',({remote})=>{remote.source={};}]
 ]){
  const pair=await atriumPair(),{f,row,remote,prior}=pair;
  try{
   row.version=12;
   const checkpoint=f.ctx._cloudCheckpoint('u');
   change(pair);
   row.progress.ownerAuthority.base=cloud.fingerprint(prior);
   const before=[...f.map];
   let applied;
   try{applied=f.n.authority.catchUpJourney(row.progress.ownerAuthority,checkpoint,row.version,f.ctx._validCloudPresentation);}
   catch(e){assert.match(e.code||'',/^(CLOUD_OWNER|CLOUD_CONFLICT|CLOUD_STALE|INVALID)$/);applied=false;}
   assert.equal(applied,label==='valid',label);
   if(applied)assert.deepEqual(f.n.authority.exportCloud().state,remote);
   else assert.deepEqual([...f.map],before,label);
  }finally{await f.n.release();}
 }
});

test('a full alternative account branch must validate before any archive or adoption',async()=>{
 const {f,row}=await atriumPair();
 try{
  const check=payload=>f.n.authority.validAccountBranch(payload);
  const before=[...f.map],payload=row.progress.ownerAuthority;
  assert.equal(check(payload),true);
  assert.equal(check({...payload,base:null}),true);
  for(const change of [
   p=>{delete p.state.collections;},p=>{p.state.source={};},p=>{p.state.owner='wrong';},
   p=>{p.base='{}';},p=>{p.transitionPath=[];},p=>{p.transitionPath=[JSON.parse(p.base)];},
   p=>{p.state.receipts=[];},p=>{p.state.save.journeyId='swapped';}
  ]){
   const bad=copy(payload);
   change(bad);
   let accepted;
   try{accepted=check(bad);}catch{accepted=false;}
   assert.equal(accepted,false);
  }
  assert.deepEqual([...f.map],before);
 }finally{await f.n.release();}
});
