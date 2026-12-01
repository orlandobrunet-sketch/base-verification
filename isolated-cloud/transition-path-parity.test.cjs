'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require('../tests/payments/node_modules/@electric-sql/pglite');
const {createAuthority}=require('../js/owner-authority.js');
async function authority(){const map=new Map(),m=createAuthority({storage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},locks:{request:async(k,o,fn)=>fn({})},owner:'u',currentOwner:()=> 'u',validateSave:s=>s.saveOwner==='u'&&!!s.journeyId});await m.acquire();m.initialize({saveOwner:'u',journeyId:'a',score:0});return m;}
test('actual browser authority export is accepted identically by SQL and another client, once only',async()=>{
 const db=new PGlite(),local=await authority(),other=await authority();try{
  await db.exec("CREATE ROLE anon;CREATE ROLE authenticated;CREATE TABLE profiles(id text PRIMARY KEY,game_progress jsonb DEFAULT '{}');INSERT INTO profiles VALUES('u','{}');");
  for(const file of ['20261111143230_protect_cloud_progress_version.sql','20261115150000_guard_owner_authority_progress.sql'])await db.exec(fs.readFileSync(require.resolve('../supabase/migrations/'+file),'utf8'));
  const initial=local.exportCloud();await db.query("UPDATE profiles SET game_progress=$1,game_progress_version=1 WHERE id='u'",[{ownerAuthority:initial}]);
  const base=local.fingerprint();
  local.startJourney({saveOwner:'u',journeyId:'b',score:0});
  local.commit(d=>{d.save.score=10;d.collections.knowledge=1;d.receipts.push({id:'b1',journeyId:'b',phase:'consumed',reward:{points:10}});});
  local.resetProgress();local.startJourney({saveOwner:'u',journeyId:'c',score:0});
  local.commit(d=>{d.save.score=20;d.collections.knowledge=2;d.receipts.push({id:'c1',journeyId:'c',phase:'consumed',reward:{points:20}});});
  const proof=local.exportCloud({base});a.equal(proof.transitionPath.length,7);
  for(const corrupt of [p=>p.transitionPath.splice(1,1),p=>p.transitionPath[1].owner='x',p=>p.transitionPath[p.transitionPath.length-1]=structuredClone(initial.state)]){
   const bad=structuredClone(proof);corrupt(bad);
   a.throws(()=>other.importCloud(bad));
   await a.rejects(db.query("UPDATE profiles SET game_progress=$1,game_progress_version=2 WHERE id='u'",[{ownerAuthority:bad}]));
  }
  await db.query("UPDATE profiles SET game_progress=$1,game_progress_version=2 WHERE id='u'",[{ownerAuthority:proof}]);
  other.importCloud(proof);a.deepEqual(other.exportCloud().state,proof.state);
  await db.query("UPDATE profiles SET game_progress=$1,game_progress_version=3 WHERE id='u'",[{ownerAuthority:proof}]);
  other.importCloud(proof);
  const row=(await db.query("SELECT game_progress FROM profiles WHERE id='u'")).rows[0];
  a.deepEqual(row.game_progress.ownerAuthority.state,other.exportCloud().state);
  a.equal(other.load().save.score,20);a.equal(other.load().collections.knowledge,2);a.equal(other.load().receipts.length,1);
 }finally{await local.release();await other.release();await db.close();}
});

test('a migrated save and its pending receipt can move from an untouched cloud root', async () => {
 const db = new PGlite();
 const save = {schemaVersion:7, saveOwner:'u', journeyId:'migrated', character:'nephros', difficulty:'easy',
  xp:31, currentQuestionId:'next-question', answered:false, gold:44};
 const source = JSON.stringify(save);
 const localStorage = new Map([['nefroquest-save-v7', source], ['unlockedArticles', '[3]'],
  ['nefroquest_total_accumulated_knowledge', '5']]);
 function owner(map) {
  return createAuthority({storage:{getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)},
   locks:{request:async (_key,_opts,fn)=>fn({})}, owner:'u', currentOwner:()=> 'u',
   validateSave:value=>value.saveOwner==='u'&&!!value.journeyId});
 }
 const local = owner(localStorage);
 const other = owner(new Map());
 try {
  await local.acquire();
  await other.acquire();
  local.migrate({});
  other.initialize(null);
  const receipt = {id:'migrated:chest:1', journeyId:'migrated', phase:'earned'};
  local.commit(draft=>draft.receipts.push(receipt));
  const original = local.exportCloud().state;
  const empty = other.exportCloud();
  a.equal(local.prepareMigratedJourneyUpload({...empty.state, tombstone:{reason:'reset',epoch:0}}), false);
  a.equal(local.prepareMigratedJourneyUpload({...empty.state, owner:'other'}), false);
  a.deepEqual(local.exportCloud().state, original);
  a.equal(local.prepareMigratedJourneyUpload(empty.state), true);
  const proof = local.exportCloud({base:other.fingerprint()});
  a.deepEqual(proof.transitionPath.map(step=>[step.resetEpoch, step.collections.knowledge, step.receipts.length]),
   [[0,0,0], [1,0,0], [1,5,1]]);
  a.equal(localStorage.get('nefroquest-save-v7'), source);
  a.equal(local.load().source.saveRaw, source);

  await db.exec("CREATE ROLE anon;CREATE ROLE authenticated;CREATE TABLE profiles(id text PRIMARY KEY,game_progress jsonb DEFAULT '{}');INSERT INTO profiles VALUES('u','{}');");
  for (const file of ['20261111143230_protect_cloud_progress_version.sql', '20261115150000_guard_owner_authority_progress.sql',
   '20261124220425_avoid_retry_on_progress_guard_conflicts.sql']) {
   await db.exec(fs.readFileSync(require.resolve('../supabase/migrations/'+file),'utf8'));
  }
  await db.query("UPDATE profiles SET game_progress=$1,game_progress_version=1 WHERE id='u'", [{ownerAuthority:empty}]);
  const skippedTransition = {...proof, transitionPath:[proof.state]};
  await a.rejects(db.query("UPDATE profiles SET game_progress=$1,game_progress_version=2 WHERE id='u'", [{ownerAuthority:skippedTransition}]), {code:'PT409'});
  const written = await db.query("UPDATE profiles SET game_progress=$1,game_progress_version=2 WHERE id='u' AND game_progress_version=1 RETURNING game_progress", [{ownerAuthority:proof}]);
  other.importCloud(written.rows[0].game_progress.ownerAuthority);
  a.deepEqual(other.load().save, original.save);
  a.deepEqual(other.load().collections, original.collections);
  a.deepEqual(other.load().receipts, [receipt]);
 } finally { await Promise.all([local.release(), other.release(), db.close()]); }
});
