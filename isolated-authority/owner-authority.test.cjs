'use strict';const {test}=require('node:test'),a=require('node:assert/strict');const {createAuthority}=require('./owner-authority.cjs');
function fixture(version=9){const map=new Map(),held=new Set();const save={schemaVersion:version,saveOwner:'u',character:'nephros',gold:100,xp:177,correctTotal:5,queueIds:['a','b'],questionPresentation:{revision:'technical'},unknownFuture:{preserve:true}};const raw=JSON.stringify(save,null,2);map.set('nefroquest-save-v7',raw);map.set('unlockedArticles','[1,2]');map.set('nefroquest_total_accumulated_knowledge','17');
 const f={map,owner:'u',mode:'normal',reads:0};const storage={getItem(k){if(f.mode==='readfail')throw Error('read');return map.get(k)??null;},setItem(k,v){if(f.mode==='quota')throw Error('quota');if(f.mode==='drop')return;map.set(k,v);if(f.mode==='throwafter')throw Error('after');if(f.mode==='unreadableafter')f.mode='readfail';}};
 const locks={async request(k,_o,fn){if(held.has(k))return fn(null);held.add(k);try{return await fn({name:k});}finally{held.delete(k);}}};
 const make=()=>createAuthority({storage,locks,currentOwner:()=>f.owner,owner:'u',validateSave:s=>s.character==='nephros'&&Number.isFinite(s.xp)});return Object.assign(f,{make,raw,save});}
for(const v of [7,9])test('schema'+v+' migration preserves full save/bytes and grants nothing',async()=>{const f=fixture(v),m=f.make();await m.acquire();const e=m.migrate({});a.deepEqual(e.save,f.save);a.equal(e.source.saveRaw,f.raw);a.equal(f.map.get('nefroquest-save-v7'),f.raw);a.deepEqual(e.receipts,[]);a.equal(e.collections.knowledge,17);await m.release();});
test('quota before activation preserves legacy and supports retry',async()=>{const f=fixture(),m=f.make();await m.acquire();f.mode='quota';a.throws(()=>m.migrate({}),e=>e.code==='REFUSED');a.equal(f.map.has(m.key),false);a.equal(f.map.get('nefroquest-save-v7'),f.raw);f.mode='normal';m.migrate({});await m.release();});
test('throw after persisted activation confirms rather than duplicating migration',async()=>{const f=fixture(),m=f.make();await m.acquire();f.mode='throwafter';const e=m.migrate({});a.equal(e.revision,0);a.deepEqual(m.migrate({}),e);await m.release();});
test('unknown commit pauses writes and fresh lease recovers actual consumed state',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});f.mode='unreadableafter';a.throws(()=>m.commit(e=>{e.save.gold+=10;e.receipts.push({id:'r1',journeyId:'j1',phase:'consumed',reward:{kind:'equipment'}});}),e=>e.code==='UNKNOWN');a.equal(m.writable,false);f.mode='normal';await m.release();await m.acquire();const e=m.load();a.equal(e.save.gold,110);a.equal(e.receipts.length,1);await m.release();});
test('second tab cannot acquire held lease',async()=>{const f=fixture(),one=f.make(),two=f.make();a.equal(await one.acquire(),true);a.equal(await two.acquire(),false);await one.release();a.equal(await two.acquire(),true);await two.release();});
test('account switch refuses writes',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});f.owner='other';a.throws(()=>m.commit(e=>e.save.gold++),e=>e.code==='UNAVAILABLE');await m.release();});
test('invalid migration owner leaves all source bytes untouched',async()=>{const f=fixture(),m=f.make();f.map.set('nefroquest-save-v7',JSON.stringify({...f.save,saveOwner:'other'}));const before=Array.from(f.map);await m.acquire();a.throws(()=>m.migrate({}));a.deepEqual(Array.from(f.map),before);await m.release();});
test('writer outside lease produces conflict, never overwrite',async()=>{const f=fixture(),m=f.make();await m.acquire();const e=m.migrate({});f.map.set(m.key,JSON.stringify({...e,revision:99}));a.throws(()=>m.commit(d=>d.save.gold++),e=>e.code==='CONFLICT');a.equal(JSON.parse(f.map.get(m.key)).revision,99);await m.release();});
test('failed reducer preserves all values and ledger',async()=>{const f=fixture(),m=f.make();await m.acquire();const e=m.migrate({});a.throws(()=>m.commit(d=>{d.save.gold+=10;d.collections.knowledge+=1;throw Error('bad choice');}));a.deepEqual(m.load(),e);await m.release();});
test('save updates preserve collection/receipt authority; source backup protected',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});m.commit(e=>e.receipts.push({id:'r',journeyId:'j',phase:'earned'}));const e=m.commit(d=>d.save.correctTotal++);a.equal(e.receipts.length,1);a.equal(e.collections.knowledge,17);a.throws(()=>m.commit(d=>d.source={}),e=>e.code==='INVALID');await m.release();});
test('consumed receipt cannot be removed or rewritten by later autosave',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});m.commit(e=>e.receipts.push({id:'r',journeyId:'j',phase:'consumed',reward:{id:3}}));a.throws(()=>m.commit(e=>e.receipts=[]),e=>e.code==='INVALID');a.throws(()=>m.commit(e=>e.receipts[0].reward.id=4),e=>e.code==='INVALID');await m.release();});
test('invalid legacy knowledge is not silently migrated as zero',async()=>{const f=fixture(),m=f.make();f.map.set('nefroquest_total_accumulated_knowledge','');await m.acquire();a.throws(()=>m.migrate({}),e=>e.code==='MIGRATION_REQUIRED');a.equal(f.map.has(m.key),false);await m.release();});
test('reset is atomic; legacy bytes cannot resurrect authority after reload',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});m.commit(d=>d.receipts.push({id:'r',journeyId:'j',phase:'earned'}));const before=m.load();f.mode='quota';a.throws(()=>m.resetProgress(),e=>e.code==='REFUSED');a.deepEqual(m.load(),before);f.mode='normal';const reset=m.resetProgress();a.equal(reset.resetEpoch,1);a.equal(reset.save,null);a.deepEqual(reset.collections,{articles:[],knowledge:0});a.deepEqual(reset.receipts,[]);a.equal(f.map.get('nefroquest-save-v7'),f.raw);await m.release();await m.acquire();a.deepEqual(m.migrate({}),reset);a.throws(()=>m.commit(d=>d.save=f.save),e=>e.code==='INVALID');await m.release();});
test('new journey preserves collections and invalidates old epoch, pending requires explicit discard',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});m.commit(d=>d.receipts.push({id:'r',journeyId:'old',phase:'earned'}));a.throws(()=>m.startJourney({...f.save,journeyId:'new'}),e=>e.code==='PENDING_RECEIPTS');const next=m.startJourney({...f.save,journeyId:'new'},{discardPending:true});a.equal(next.resetEpoch,1);a.deepEqual(next.collections,{articles:[1,2],knowledge:17});a.deepEqual(next.receipts,[]);await m.release();});
test('cloud export excludes raw migration backup',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});const payload=m.exportCloud();a.equal(payload.state.source,undefined);a.equal(payload.state.revision,undefined);a.equal(payload.base,null);await m.release();});
test('cloud descendant imports atomically and repeat import is idempotent',async()=>{const f=fixture(),m=f.make();await m.acquire();const original=m.migrate({}),base=m.fingerprint();const payload=m.exportCloud({base});payload.state.save.gold+=10;payload.state.collections.knowledge+=1;payload.state.receipts.push({id:'r',journeyId:'j',phase:'earned'});const result=m.importCloud(payload);a.equal(result.save.gold,110);a.deepEqual(result.source,original.source);a.deepEqual(m.importCloud(payload),result);await m.release();});
test('stale cloud cannot revive reset articles or receipts',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});m.commit(d=>d.receipts.push({id:'r',journeyId:'j',phase:'earned'}));const stale=m.exportCloud({base:m.fingerprint()});const reset=m.resetProgress();a.throws(()=>m.importCloud(stale),e=>e.code==='CLOUD_CONFLICT');a.deepEqual(m.load(),reset);stale.base=m.fingerprint();a.throws(()=>m.importCloud(stale),e=>e.code==='CLOUD_STALE');a.deepEqual(m.load(),reset);await m.release();});
test('cloud cannot downgrade prepared or consumed receipts or collections',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});m.commit(d=>d.receipts.push({id:'r',journeyId:'j',phase:'consumed',reward:{points:10},choice:'sell'}));for(const mutate of [d=>d.receipts=[],d=>d.receipts[0].phase='earned',d=>d.receipts[0].reward.points=99,d=>d.collections.articles=[],d=>d.collections.knowledge=0]){const p=m.exportCloud({base:m.fingerprint()});mutate(p.state);a.throws(()=>m.importCloud(p),e=>e.code==='CLOUD_CONFLICT');}await m.release();});
test('direct cloud reset accepted, wrong owner and old format rejected',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});const p=m.exportCloud({base:m.fingerprint()});p.state.resetEpoch++;p.state.save=null;p.state.collections={articles:[],knowledge:0};p.state.receipts=[];p.state.tombstone={reason:'reset',epoch:1};a.equal(m.importCloud(p).save,null);a.throws(()=>m.importCloud({save:f.save}),e=>e.code==='CLOUD_FORMAT');p.state.owner='other';a.throws(()=>m.importCloud(p),e=>e.code==='CLOUD_OWNER');await m.release();});
test('divergent cloud branches never use timestamp winner',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});const p=m.exportCloud({base:m.fingerprint()});p.state.save.gold+=90;p.state.save.timestamp=9999999999999;m.commit(d=>d.save.gold+=1);a.throws(()=>m.importCloud(p),e=>e.code==='CLOUD_CONFLICT');a.equal(m.load().save.gold,101);await m.release();});
test('fresh initialization never adopts anonymous collections by accident and refuses legacy saves',async()=>{const f=fixture(),m=f.make();await m.acquire();a.throws(()=>m.initialize(f.save),e=>e.code==='MIGRATION_REQUIRED');f.map.delete('nefroquest-save-v7');const result=m.initialize(f.save);a.deepEqual(result.collections,{articles:[],knowledge:0});a.equal(result.source.articlesRaw,'[1,2]');a.throws(()=>m.initialize(f.save),e=>e.code==='ALREADY_INITIALIZED');await m.release();});
test('autosave and cloud cannot replace journey identity without epoch transition',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});a.throws(()=>m.commit(d=>d.save.journeyId='another'),e=>e.code==='INVALID');const p=m.exportCloud({base:m.fingerprint()});p.state.save.journeyId='another';a.throws(()=>m.importCloud(p),e=>e.code==='CLOUD_CONFLICT');await m.release();});
test('cloud transition to next journey preserves collections and rejects resurrection payload',async()=>{const f=fixture(),m=f.make();await m.acquire();m.migrate({});const p=m.exportCloud({base:m.fingerprint()});p.state.resetEpoch=1;p.state.tombstone={reason:'journey',epoch:1};p.state.save.journeyId='next';const invalid=structuredClone(p);invalid.state.collections.articles.push(999);a.throws(()=>m.importCloud(invalid),e=>e.code==='CLOUD_CONFLICT');a.equal(m.importCloud(p).save.journeyId,'next');await m.release();});
test('migration binds explicit journey identity without changing source bytes',async()=>{const f=fixture(),m=f.make();await m.acquire();const result=m.migrate({journeyId:'stable'});a.equal(result.save.journeyId,'stable');a.equal(result.source.saveRaw,f.raw);a.equal(f.map.get('nefroquest-save-v7'),f.raw);await m.release();});
test('empty initialization reserves owner before character choice',async()=>{const f=fixture(),m=f.make();f.map.delete('nefroquest-save-v7');await m.acquire();const empty=m.initialize(null);a.equal(empty.save,null);a.deepEqual(empty.tombstone,{reason:'empty',epoch:0});const started=m.startJourney({...f.save,journeyId:'first'});a.equal(started.resetEpoch,1);a.equal(started.save.journeyId,'first');await m.release();});

test('guarded fresh-device adoption preserves cloud and rejects nonpristine or malformed input',async()=>{
 const {project}=require('../js/auxiliary-progress.js');
 const f=fixture(7);
 const opened=[];
 const empty=async(seed)=>{
  const d=fixture(7);d.map.clear();if(seed)seed(d.map);
  const m=d.make();await m.acquire();opened.push(m);m.initialize(null);return {m,map:d.map};
 };
 try{
  const sender=f.make();await sender.acquire();opened.push(sender);sender.migrate({});
  sender.startJourney({...f.save,journeyId:'fresh-device',correctTotal:1,xp:31});
  const parent=sender.fingerprint();
  sender.commit(d=>{d.save.correctTotal=2;d.save.xp=62;d.save.currentQuestionId='next-fixture';d.receipts.push({id:'r',journeyId:'fresh-device',phase:'earned'});});
  const payload=sender.exportCloud({base:parent});
  const projection=project({stats:{bestScore:22}});
  const fresh=await empty();
  a.throws(()=>fresh.m.importCloud(payload),{code:'CLOUD_CONFLICT'});
  for (const edit of [
   p=>p.state.owner='other',
   p=>p.state.tombstone.reason='reset',
   p=>p.state.source={cloudSyncHold:{reason:'bad'}},
   p=>p.state.save.journeyId='different',
   p=>p.state.collections.knowledge=0,
   p=>p.base='invalid',
   p=>p.transitionPath=[],
  ]) {
   const candidate=structuredClone(payload);edit(candidate);
   const before=[...fresh.map];
   try{a.equal(fresh.m.adoptFreshCloud(candidate,projection),false);}catch(e){if(e.code!=='CLOUD_CONFLICT')throw e;}
   a.deepEqual([...fresh.map],before);
  }
  for (const dirty of [
   async()=>{const x=await empty();x.m.startJourney({...f.save,journeyId:'other'});return x;},
   async()=>{const x=await empty();x.m.resetProgress();return x;},
   async()=>empty(map=>map.set('nefroquest-stats','{"bestScore":50}')),
   async()=>empty(map=>map.set('unlockedArticles','[3]')),
  ]) {
   const x=await dirty(),before=[...x.map];
   a.equal(x.m.adoptFreshCloud(payload,projection),false);
   a.deepEqual([...x.map],before);
  }
  const selected=fresh.m.adoptFreshCloud(payload,projection);
  a.deepEqual(fresh.m.exportCloud().state,payload.state);
  a.equal(selected.source.cloudSyncHold,undefined);
  a.equal(selected.source.authoritySelections,undefined);
  a.equal(fresh.m.writable,true);
  a.equal(JSON.parse(fresh.map.get('nefroquest-stats')).bestScore,22);
  a.equal(fresh.m.adoptFreshCloud(payload,projection),false);
 } finally {await Promise.all(opened.map(a=>a.release()));}
});
