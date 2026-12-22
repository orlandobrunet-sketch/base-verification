const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../js/leaderboard.js'), 'utf8');
const benefitsSource = fs.readFileSync(path.join(__dirname, '../../js/character-benefits.js'), 'utf8');
function fixture({pilot=false, online=true, user=null, benefitsModule=true}={}) {
  const values=new Map(), calls=[];
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
  const ctx={AbortController,window:{NQPilot:{active:pilot}},state:{character:'clerigo',score:10,level:1},characters:{clerigo:{name:'Dr. Nephros'},maga:{name:'Dra. Aquaria'},nephros:{name:'Dr. Nephros'},aquaria:{name:'Dra. Aquaria'},glomerulus:{name:'Dr. Glomerulus'}},authUser:user,SUPA_URL:'https://fixture.invalid',SUPA_KEY:'public-fixture',navigator:{onLine:online},localStorage:storage,document:{readyState:'loading',addEventListener(){},body:{classList:{contains:()=>false}}},console:{log(){},warn(){}},setTimeout:()=>1,clearTimeout(){},_track(){},_toast(){},fetch:async(url,options)=>{calls.push({url,options,payload:options?.body?JSON.parse(options.body):null});return {ok:true,json:async()=>[]};}};
  ctx._supaClient = {auth:{getSession: async () => ({data:{session:ctx.authUser
    ? {user:ctx.authUser,access_token:'session-' + ctx.authUser.id}
    : null}})}};
  vm.createContext(ctx);if(benefitsModule)vm.runInContext(benefitsSource,ctx);vm.runInContext(source,ctx);
  return {ctx,values,calls,storage};
}
function normalJourney(f,{character='nephros',difficulty='normal',owner=f.ctx.authUser?.id||null,journeyId='normal-benefits-1',expired=false}={}) {
  const ledger=f.ctx.window.NQCharacterBenefits.create({character,difficulty,owner,journeyId});
  if(expired){ledger.windowAnswers=20;ledger.seenQids=Array.from({length:20},(_,i)=>'q'+i);ledger.creditedEvents=ledger.seenQids.map((id,i)=>journeyId+':'+(i+1)+':'+id);}
  Object.assign(f.ctx.state,{character,difficulty,journeyDomain:'normal',classBenefits:ledger});
  return {domain:'normal',journeyId,character,difficulty,owner,classBenefits:JSON.parse(JSON.stringify(ledger))};
}
test('active pilot never posts or queues a score, preserving existing normal queue',async()=>{
  for(const online of [true,false]) {
    const f=fixture({pilot:true,online}), old='[{"score":5,"level":1}]';
    f.storage.setItem('nq-pending-leaderboard',old);
    await f.ctx.boardPush(30,2,'Synthetic');
    assert.equal(f.calls.length,0);assert.equal(f.storage.getItem('nq-pending-leaderboard'),old);
  }
});
test('permanent pilot origin blocks after leaving and after benefit expiry',async()=>{
  const f=fixture();
  await f.ctx.boardPush(30,2,'Synthetic',{domain:'pilot',journeyId:'expired-pilot'});
  f.ctx.state.journeyDomain='pilot';await f.ctx.boardPush(30,2,'Synthetic');
  delete f.ctx.state.journeyDomain;f.ctx.state.classBenefits={windowAnswers:20};await f.ctx.boardPush(30,2,'Synthetic');
  assert.equal(f.calls.length,0);assert.equal(f.storage.getItem('nq-pending-leaderboard'),null);
});
test('ordinary online score retains its public payload without local origin metadata',async()=>{
  const f=fixture();await f.ctx.boardPush(30,2,'Synthetic',{domain:'normal',journeyId:'normal-1'});
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload.score,30);
  assert.equal(f.calls[0].payload.player_name,'Synthetic');
  assert.equal(f.calls[0].payload._nqJourney,undefined);assert.equal(f.calls[0].payload.origin,undefined);
});
test('ordinary offline score captures origin and replay strips metadata',async()=>{
  const f=fixture({online:false});await f.ctx.boardPush(30,2,'Synthetic',{domain:'normal',journeyId:'normal-1'});
  const queued=JSON.parse(f.storage.getItem('nq-pending-leaderboard'));
  assert.deepEqual(queued[0]._nqJourney,{domain:'normal',journeyId:'normal-1'});
  f.ctx.navigator.onLine=true;await f.ctx.syncPendingLeaderboard();
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload._nqJourney,undefined);
});
test('replay accepts historical normal scores and rejects every assisted origin shape',async()=>{
  const f=fixture();
  f.storage.setItem('nq-pending-leaderboard',JSON.stringify([
    {score:1,level:1,player_name:'Legacy'},
    {score:2,level:1,player_name:'Pilot',_nqJourney:{domain:'pilot',journeyId:'p'}},
    {score:3,level:1,player_name:'Pilot',origin:{domain:'pilot'}},
    {score:4,level:1,player_name:'Pilot',journeyDomain:'pilot'},
    {score:5,level:1,player_name:'Pilot',classBenefits:{windowAnswers:20}},
    {score:6,level:1,player_name:'Normal',_nqJourney:{domain:'normal',journeyId:'n'}}]));
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c=>c.payload.score),[1,6]);
  assert.ok(f.calls.every(c=>!('_nqJourney' in c.payload)));
});
test('profile/account/nickname push uses normal persisted totals while pilot is active',async()=>{
  const f=fixture({pilot:true,user:{id:'synthetic-user'}});
  f.ctx.state.character='maga';f.ctx.state.journeyDomain='pilot';
  f.ctx.getDetailedStats=()=>({totalCorrect:999});f.ctx.getGameStats=()=>({gamesPlayed:999,bestLevel:99});
  f.storage.setItem('nefroquest-detailed-stats','{"totalCorrect":123}');
  f.storage.setItem('nefroquest-stats','{"gamesPlayed":7,"bestLevel":8}');
  f.storage.setItem('nefroquest-save-v7','{"character":"clerigo"}');
  const before=JSON.stringify([...f.values]);await f.ctx.profileStatsPush();
  assert.equal(f.calls.length,1);
  assert.deepEqual({correct:f.calls[0].payload.total_correct,games:f.calls[0].payload.total_games,level:f.calls[0].payload.best_level,character:f.calls[0].payload.character_name},{correct:123,games:7,level:8,character:'Dr. Nephros'});
  assert.equal(JSON.stringify([...f.values]),before);
});

test('each class in easy/normal/hard uses the ordinary ranking with a valid normal ledger',async()=>{
  for(const character of ['nephros','aquaria','glomerulus'])for(const difficulty of ['easy','normal','hard']){
    const f=fixture(),origin=normalJourney(f,{character,difficulty});
    await f.ctx.boardPush(30,2,'Normal character',origin);
    assert.equal(f.calls.length,1,character+'/'+difficulty);
    assert.equal(f.calls[0].payload.character_name,f.ctx.characters[character].name);
    assert.equal(f.calls[0].payload.score,30);
    for(const field of ['_nqJourney','origin','classBenefits','difficulty','owner','journeyDomain'])assert.equal(field in f.calls[0].payload,false);
    await f.ctx.boardPush(31,2,'Duplicate',origin);assert.equal(f.calls.length,1,'session rate limit preserved');
  }
});
test('normal benefits remain eligible after their 20-answer window ends',async()=>{
  const f=fixture(),origin=normalJourney(f,{character:'aquaria',expired:true});
  assert.equal(f.ctx.window.NQCharacterBenefits.valid(origin.classBenefits,{character:origin.character,difficulty:origin.difficulty,owner:null}),true);
  await f.ctx.boardPush(40,3,'Expired normal',origin);
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload.score,40);
});
test('pending normal dialog keeps its captured class and rejects a different owner',async()=>{
  const f=fixture({user:{id:'owner-a'}}),origin=normalJourney(f);
  f.ctx.state.character='maga';f.ctx.state.classBenefits=null;
  normalJourney(f,{character:'aquaria',journeyId:'normal-next-journey'});
  await f.ctx.boardPush(45,3,'Captured',origin);
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload.character_name,'Dr. Nephros');assert.equal(f.calls[0].payload.user_id,'owner-a');
  const other=fixture({user:{id:'owner-b'}});
  await other.ctx.boardPush(45,3,'Wrong owner',origin);
  assert.equal(other.calls.length,0);assert.equal(other.storage.getItem('nq-pending-leaderboard'),null);
});
test('invalid normal ledgers fail closed before POST or queue',async()=>{
  const mutations=[
    ledger=>{ledger.ruleset='character-benefits-pilot-v1';},
    ledger=>{ledger.version=99;},
    ledger=>{ledger.owner='other-owner';},
    ledger=>{ledger.lockedClass='aquaria';},
    ledger=>{ledger.difficulty='hard';},
    ledger=>{ledger.windowAnswers=21;},
    ledger=>{ledger.xpGranted=1;},
    ledger=>{ledger.goldGranted=2;},
    ledger=>{ledger.shieldSpent=true;},
    ledger=>{ledger.creditedEvents=['foreign:1:q1'];ledger.windowAnswers=1;ledger.seenQids=['q1'];},
    ledger=>{ledger.seenQids=['uncredited'];},
  ];
  for(const online of [true,false])for(const mutate of mutations){
    const f=fixture({online}),origin=normalJourney(f);mutate(f.ctx.state.classBenefits);
    const before=JSON.stringify([...f.values]);await f.ctx.boardPush(30,2,'Invalid normal',origin);
    assert.equal(f.calls.length,0);assert.equal(JSON.stringify([...f.values]),before);
  }
  for(const invalid of [false,0,'invalid',{}]){
    const f=fixture();f.ctx.state.journeyDomain='normal';f.ctx.state.classBenefits=invalid;
    await f.ctx.boardPush(30,2,'Malformed');assert.equal(f.calls.length,0);
  }
});
test('Hardcore remains eligible without benefits and rejects even structurally valid benefits',async()=>{
  const plain=fixture();plain.ctx.state.difficulty='hardcore';plain.ctx.state.journeyDomain='normal';
  await plain.ctx.boardPush(30,2,'Hardcore',{domain:'normal',journeyId:null,character:'clerigo',difficulty:'hardcore',owner:null,classBenefits:null});
  assert.equal(plain.calls.length,1);
  const forged=fixture(),origin=normalJourney(forged,{difficulty:'hardcore'});
  assert.equal(forged.ctx.window.NQCharacterBenefits.valid(origin.classBenefits,{character:origin.character,difficulty:'hardcore',owner:null}),true,'pure module is structural');
  await forged.ctx.boardPush(30,2,'Forged Hardcore',origin);assert.equal(forged.calls.length,0);
});
test('a missing benefits module blocks new ledgers while historical ordinary scores work',async()=>{
  const f=fixture(),origin=normalJourney(f);delete f.ctx.window.NQCharacterBenefits;
  await f.ctx.boardPush(30,2,'Missing validator',origin);assert.equal(f.calls.length,0);
  const legacy=fixture({benefitsModule:false});await legacy.ctx.boardPush(30,2,'Historical');
  assert.equal(legacy.calls.length,1);
});
test('captured new origin must retain its journey identity and ledger together',async()=>{
  for(const mutate of [origin=>{origin.journeyId=undefined;},origin=>{origin.journeyId='another';},origin=>{origin.classBenefits=null;}]){
    const f=fixture(),origin=normalJourney(f);mutate(origin);
    await f.ctx.boardPush(30,2,'Broken snapshot',origin);assert.equal(f.calls.length,0);
  }
});
test('sandbox, study and explicitly noncompetitive origins cannot POST or alter the queue',async()=>{
  const variants=[
    f=>{f.ctx.window.isProgressSandbox=()=>true;},
    f=>{f.ctx.studyModeActive=true;},
    f=>{f.ctx.document.body.classList.contains=name=>name==='nq-studying';},
    f=>{f.ctx.state.journeyDomain='practice';},
  ];
  for(const apply of variants){
    const f=fixture({online:false});f.storage.setItem('nq-pending-leaderboard','[{"score":5}]');apply(f);
    await f.ctx.boardPush(30,2,'Excluded');assert.equal(f.calls.length,0);assert.equal(f.storage.getItem('nq-pending-leaderboard'),'[{"score":5}]');
  }
  for(const domain of ['study','practice','exam','ritual','rapid','minigame','sandbox','demo']){
    const f=fixture();await f.ctx.boardPush(30,2,'Excluded',{domain});assert.equal(f.calls.length,0,domain);
  }
});
test('offline normal score captures a deep ledger snapshot and replay is independent of the active pilot',async()=>{
  const f=fixture({online:false,user:{id:'normal-owner'}}),origin=normalJourney(f,{character:'glomerulus'});
  await f.ctx.boardPush(55,4,'Offline normal',origin);
  const queued=JSON.parse(f.storage.getItem('nq-pending-leaderboard'));
  assert.deepEqual(queued[0]._nqJourney,origin);assert.equal(queued[0].user_id,'normal-owner');
  origin.classBenefits.goldGranted=99;f.ctx.state.classBenefits.goldGranted=99;
  assert.equal(queued[0]._nqJourney.classBenefits.goldGranted,0,'snapshot retained');
  f.ctx.window.NQPilot.active=true;f.ctx.state.journeyDomain='pilot';f.ctx.state.character='maga';f.ctx.navigator.onLine=true;
  await f.ctx.syncPendingLeaderboard();
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].payload.character_name,'Dr. Glomerulus');assert.equal(f.calls[0].payload.user_id,'normal-owner');
  for(const field of ['_nqJourney','origin','classBenefits','difficulty','owner','journeyDomain'])assert.equal(field in f.calls[0].payload,false);
});
test('offline direct normal call captures its validated state ledger when origin is historical',async()=>{
  const f=fixture({online:false});normalJourney(f);
  await f.ctx.boardPush(60,4,'Direct normal',{domain:'normal',journeyId:'normal-benefits-1'});
  const queued=JSON.parse(f.storage.getItem('nq-pending-leaderboard'));
  assert.equal(queued[0]._nqJourney.character,'nephros');assert.equal(queued[0]._nqJourney.difficulty,'normal');assert.equal(queued[0]._nqJourney.owner,null);
  assert.equal(queued[0]._nqJourney.classBenefits.ruleset,f.ctx.window.NQCharacterBenefits.RULESET);
  f.ctx.navigator.onLine=true;await f.ctx.syncPendingLeaderboard();assert.equal(f.calls.length,1);
});
test('replay rejects invalid new snapshots and noncompetitive tags but preserves historical normal entries',async()=>{
  const f=fixture(),good=normalJourney(f,{character:'aquaria'}),bad=JSON.parse(JSON.stringify(good)),wrongOwner=JSON.parse(JSON.stringify(good)),hardcore=normalJourney(f,{difficulty:'hardcore'});
  bad.classBenefits.windowAnswers=21;wrongOwner.owner='other';wrongOwner.classBenefits.owner='other';
  const incomplete={...good};delete incomplete.owner;
  f.storage.setItem('nq-pending-leaderboard',JSON.stringify([
    {score:1,level:1,player_name:'Historical'},
    {score:2,level:1,player_name:'Valid normal',_nqJourney:good},
    {score:3,level:1,player_name:'Tampered',_nqJourney:bad},
    {score:4,level:1,player_name:'Wrong owner',_nqJourney:wrongOwner},
    {score:5,level:1,player_name:'Incomplete',_nqJourney:incomplete},
    {score:6,level:1,player_name:'Hardcore forged',_nqJourney:hardcore},
    {score:7,level:1,player_name:'Malformed',_nqJourney:{domain:'normal',classBenefits:false}},
    {score:8,level:1,player_name:'Study',_nqJourney:{domain:'study'}},
    {score:9,level:1,player_name:'Practice',origin:{domain:'practice'}},
    {score:10,level:1,player_name:'Sandbox',journeyDomain:'sandbox'},
    {score:11,level:1,player_name:'Conflicting pilot origin',_nqJourney:good,origin:{domain:'pilot'}},
    {score:12,level:1,player_name:'Historical normal tagged',_nqJourney:{domain:'normal',journeyId:'old-normal'}},
    {score:13,level:1,player_name:'Top-level pilot domain',domain:'pilot'},
    {score:14,level:1,player_name:'Contradictory pilot tags',_nqJourney:{domain:'normal',journeyDomain:'pilot',journeyId:null,classBenefits:null}},
    {score:15,level:1,player_name:'Top-level historical normal',domain:'normal'},
  ]));
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c=>c.payload.score),[1,2,12,15]);
  assert.ok(f.calls.every(c=>!('_nqJourney' in c.payload)&&!('classBenefits' in c.payload)&&!('domain' in c.payload)));
});

test('public scores and totals use only the account nickname, never registration or guest names', async () => {
  for (const [nickname, confirmed, expected] of [
    [undefined, undefined, 'Anônimo'],
    ['  ', undefined, 'Anônimo'],
    ['  Lótus  ', undefined, 'Lótus'],
    ['Antigo', 'Novo', 'Novo'],
    ['Antigo', '', 'Anônimo'],
  ]) {
    const user = {id:'owner-a', email:'private@example.invalid', user_metadata:{full_name:'Private Name',nickname}};
    const f = fixture({user});
    f.ctx._authDisplayName = () => 'Private Name';
    f.ctx.state.lastSubmittedName = 'Last Guest';
    if (confirmed !== undefined) f.ctx.window._accountNickname = account => account.id === user.id ? confirmed : undefined;
    await f.ctx.boardPush(30,2,'private@example.invalid');
    await f.ctx.profileStatsPush();
    assert.ok(f.calls.every(c => c.options.headers.Authorization === 'Bearer session-owner-a'));
    assert.deepEqual(f.calls.map(c => [c.url.split('/').pop(), c.payload.player_name, c.payload.user_id]), [
      ['leaderboard', expected, user.id], ['profiles_stats', expected, user.id]
    ]);
  }
});

test('offline ranking keeps foreign scores and republishes only the owner’s current nickname', async () => {
  const user = {id:'owner-a',email:'private@example.invalid'};
  const f = fixture({online:false,user});
  const key = 'nq-pending-leaderboard';
  await f.ctx.boardPush(31,2,'Private Name',normalJourney(f));
  const [score] = JSON.parse(f.storage.getItem(key));
  assert.equal(score.player_name, 'Anônimo');
  score.player_name = 'Old private name';
  score.email = user.email;
  const guest = {score:10,level:2,player_name:'Visitante'};
  f.storage.setItem(key,JSON.stringify([score,guest]));
  f.ctx.navigator.onLine = true;
  f.ctx.authUser = {id:'owner-b',user_metadata:{nickname:'Outro'}};
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c => c.payload), [guest]);
  assert.equal(f.calls[0].options.headers.Authorization,'Bearer public-fixture');
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),[score]);
  f.ctx.authUser = null;
  await f.ctx.syncPendingLeaderboard();
  assert.equal(f.calls.length,1);
  f.ctx.authUser = user;
  f.ctx.window._accountNickname = () => 'Aurora';
  await Promise.all([f.ctx.syncPendingLeaderboard(),f.ctx.syncPendingLeaderboard()]);
  assert.equal(f.calls.length,2);
  assert.equal(f.calls[1].payload.player_name,'Aurora');
  assert.equal(f.calls[1].payload.user_id,user.id);
  assert.equal('email' in f.calls[1].payload,false);
  assert.equal(f.storage.getItem(key),null);
});

test('pending scores survive a failed POST without losing new entries or restoring a cleared queue', async () => {
  const user = {id:'owner-a'};
  const f = fixture({user});
  const key = 'nq-pending-leaderboard';
  const old = {score:12,level:1,user_id:user.id,player_name:'Old private name'};
  const added = {score:13,level:2,player_name:'Visitante'};
  f.storage.setItem(key,JSON.stringify([old]));
  f.ctx.fetch = async () => ({ok:false,status:503});
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),[old]);
  f.ctx.fetch = async (url,options) => {
    assert.equal(JSON.parse(options.body).player_name,'Anônimo');
    f.storage.setItem(key,JSON.stringify([old,added]));
    return {ok:true};
  };
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),[added]);
  f.ctx.fetch = async () => { f.storage.removeItem(key); throw new Error('Offline'); };
  await f.ctx.syncPendingLeaderboard();
  assert.equal(f.storage.getItem(key),null);
});

test('a changed or expired session cannot submit account scores, totals or pending entries', async () => {
  for (const changeOwner of [true,false]) {
    const user = {id:'owner-a',user_metadata:{nickname:'Aurora'}};
    const f = fixture({user});
    const key = 'nq-pending-leaderboard';
    const queue = JSON.stringify([{score:40,level:2,user_id:user.id,player_name:'Private Name'}]);
    f.storage.setItem(key,queue);
    f.ctx._supaClient = {auth:{getSession: async () => {
      if (changeOwner) f.ctx.authUser = {id:'owner-b'};
      return {data:{session:changeOwner ? {user,access_token:'fixture'} : null}};
    }}};
    for (const send of [() => f.ctx.boardPush(30,1,'Private Name'), f.ctx.profileStatsPush, f.ctx.syncPendingLeaderboard]) {
      f.ctx.authUser = user;
      await send();
      assert.equal(f.calls.length,0);
      assert.equal(f.storage.getItem(key),queue);
    }
  }
});

test('missing SDK or a foreign session never substitutes the public key for a player token', async () => {
  const user = {id:'owner-a'};
  for (const client of [null, {}, {auth:{getSession:async () => ({data:{session:{user:{id:'owner-b'},access_token:'foreign'}}})}}]) {
    const f = fixture({user,online:false});
    await f.ctx.boardPush(10,1,null);
    const key = 'nq-pending-leaderboard';
    const queued = f.storage.getItem(key);
    assert.ok(queued);
    f.ctx._supaClient = client;
    f.ctx.navigator.onLine = true;
    await f.ctx.boardPush(10,1,null);
    await f.ctx.profileStatsPush();
    await f.ctx.syncPendingLeaderboard();
    assert.equal(f.calls.length,0);
    assert.equal(f.storage.getItem(key),queued);
  }
});

test('same display name does not highlight other accounts or guest rows', () => {
  const f = fixture({user:{id:'owner-a'}});
  const rows = [];
  f.ctx.state.lastSubmittedName = 'Anônimo';
  f.ctx.document.createElement = () => ({appendChild(){},setAttribute(){}});
  f.ctx.ui = {boardBody:{appendChild:row => rows.push(row)}};
  f.ctx._renderBoardRows(['owner-b','owner-a',null].map(user_id => ({user_id, player_name:'Anônimo'})));
  assert.deepEqual(rows.map(r => r.className.includes('rank-me')),[false,true,false]);
  f.ctx.authUser = null;
  f.ctx._renderBoardRows(['owner-a',null].map(user_id => ({user_id, player_name:'Anônimo'})));
  assert.deepEqual(rows.slice(3).map(r => r.className.includes('rank-me')),[false,true]);
});

function recordRankingRequests(f, respond) {
  f.ctx.fetch = async (url, options) => {
    const call = {url:new URL(url),method:options.method,headers:options.headers,body:JSON.parse(options.body)};
    f.calls.push(call);
    return respond(call,f.calls.length);
  };
}
const rankingReply = (status, body) => ({ok:status>=200 && status<300,status,json:async()=>body});

test('an existing record is replaced atomically only for a higher score or a tie won by level', async () => {
  const user = {id:'owner-a',user_metadata:{nickname:'Aurora'}};
  for (const [score,level,better] of [[110,1,true],[100,4,true],[100,3,false],[100,2,false],[90,9,false]]) {
    const f = fixture({user});
    const before = {player_name:'Old',score:100,level:3,played_at:'original',character_name:'Dra. Aquaria',chests_opened:3,best_streak:42};
    const record = {...before};
    recordRankingRequests(f,({method,body,url}) => {
      if (method === 'POST') return rankingReply(409,{code:'23505'});
      if (url.searchParams.has('or') && !better) return rankingReply(200,[]);
      Object.assign(record,body);
      return rankingReply(200,[{user_id:user.id}]);
    });
    await f.ctx.boardPush(score,level,null);
    assert.deepEqual(f.calls.map(c => c.method),better ? ['POST','PATCH'] : ['POST','PATCH','PATCH']);
    for (const c of f.calls.slice(1)) {
      assert.equal(c.url.pathname,'/rest/v1/leaderboard');
      assert.equal(c.url.searchParams.get('user_id'),'eq.owner-a');
      assert.equal(c.url.searchParams.get('select'),'user_id');
      assert.equal(c.headers.Authorization,'Bearer session-owner-a');
      assert.equal(c.headers.Prefer,'return=representation');
      assert.equal('user_id' in c.body,false);
    }
    assert.equal(f.calls[1].url.searchParams.get('or'),'(score.lt.'+score+',and(score.eq.'+score+',level.lt.'+level+'))');
    const {user_id,...result} = f.calls[0].body;
    assert.deepEqual(f.calls[1].body,result);
    if (!better) {
      assert.deepEqual(f.calls[2].body,{player_name:'Aurora'});
      assert.equal(f.calls[2].url.searchParams.has('or'),false);
    }
    assert.deepEqual(record,better ? result : {...before,player_name:'Aurora'});
    assert.equal(f.ctx.window._boardPushedThisSession,true);
  }
});

test('only a duplicate authenticated leaderboard score can trigger a conditional PATCH', async () => {
  for (const [user,table,status,code] of [
    [null,'leaderboard',409,'23505'], [{id:'a'},'profiles_stats',409,'23505'],
    [{id:'a'},'leaderboard',409,'23503'], [{id:'a'},'leaderboard',400,'23505'],
  ]) {
    const f = fixture({user});
    recordRankingRequests(f,() => rankingReply(status,{code}));
    if (table === 'profiles_stats') assert.equal(await f.ctx.profileStatsPush(),false);
    else await f.ctx.boardPush(50,1,null);
    assert.deepEqual(f.calls.map(c=>c.method),['POST']);
    assert.equal(f.ctx.window._boardPushedThisSession,false);
  }
});

test('replay keeps rejected entries and advances past 400/409, stopping on rate limits or outages', async () => {
  const key = 'nq-pending-leaderboard';
  for (const status of [400,409,429,500,503]) {
    const f = fixture({user:{id:'owner-a'}});
    const queue = [50,60].map(score=>({user_id:'owner-a',score,level:1}));
    f.storage.setItem(key,JSON.stringify(queue));
    recordRankingRequests(f,({body}) => body.score===50 ? rankingReply(status,{code:'other'}) : rankingReply(201));
    await f.ctx.syncPendingLeaderboard();
    const advance = status===400 || status===409;
    assert.deepEqual(f.calls.map(c=>c.body.score),advance ? [50,60] : [50]);
    assert.deepEqual(JSON.parse(f.storage.getItem(key)),advance ? [queue[0]] : queue);
  }
});

test('a duplicate in the offline queue is acknowledged only after an owner row is returned', async () => {
  const key = 'nq-pending-leaderboard';
  for (const outcome of ['record','nickname','missing','switched','expired']) {
    const f = fixture({user:{id:'owner-a'}});
    f.ctx._authSessionEpoch = 2;
    f.storage.setItem(key,JSON.stringify([{user_id:'owner-a',score:20,level:1}]));
    recordRankingRequests(f,({method},step) => {
      if (method === 'POST') {
        if (outcome==='switched') f.ctx.authUser = {id:'owner-b'};
        return rankingReply(409,{code:'23505'});
      }
      if (outcome==='expired') ++f.ctx._authSessionEpoch;
      const matched = outcome==='record' || (outcome==='nickname' && step===3);
      return rankingReply(200,matched ? [{user_id:'owner-a'}] : []);
    });
    await f.ctx.syncPendingLeaderboard();
    assert.equal(f.calls.length,{record:2,nickname:3,missing:3,switched:1,expired:2}[outcome]);
    assert.equal(f.storage.getItem(key)===null,['record','nickname'].includes(outcome));
  }
});

test('explicit nickname edits update both rankings without uploading totals or creating rows', async () => {
  const user = {id:'owner-a',user_metadata:{nickname:'Anterior'}};
  const f = fixture({user});
  recordRankingRequests(f,({method})=>method==='PATCH' ? rankingReply(204) : rankingReply(201));
  for (const nickname of ['Aurora','']) {
    f.ctx.window._accountNickname = () => nickname;
    vm.runInContext('_boardCache = []; _profileCache = [];',f.ctx);
    f.storage.setItem('nefroquest-leaderboard','cached');
    assert.equal(await f.ctx.window.syncRankingNickname(),true);
    const updates = f.calls.slice(-2);
    assert.deepEqual(updates.map(c=>c.url.pathname).sort(),['/rest/v1/leaderboard','/rest/v1/profiles_stats']);
    for (const call of updates) {
      assert.equal(call.method,'PATCH');
      assert.equal(call.url.search,'?user_id=eq.owner-a');
      assert.equal(call.headers.Authorization,'Bearer session-owner-a');
      assert.equal(call.headers.Prefer,'return=minimal');
      assert.deepEqual(call.body,{player_name:nickname||'Anônimo'});
    }
    assert.equal(vm.runInContext('_boardCache === null && _profileCache === null',f.ctx),true);
    assert.equal(f.storage.getItem('nefroquest-leaderboard'),null);
  }
  assert.equal(f.calls.length,4);
  assert.equal(await f.ctx.profileStatsPush(),true);
  assert.equal(f.calls.at(-1).method,'POST');
  assert.equal(f.calls.at(-1).url.pathname,'/rest/v1/profiles_stats');
  assert.equal(f.calls.at(-1).headers.Prefer,'resolution=merge-duplicates,return=minimal');
});

test('late ranking writes cannot restore a nickname that was just removed', async () => {
  const user = {id:'owner-a', user_metadata:{nickname:'Aurora'}};
  const f = fixture({user});
  const stored = new Map();
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  recordRankingRequests(f, async ({url,body}) => {
    if (body.player_name === 'Aurora') await delayed;
    stored.set(url.pathname, body.player_name);
    return rankingReply(204);
  });
  const edit = f.ctx.window.syncRankingNickname();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.calls.length, 2);
  user.user_metadata.nickname = '';
  const removal = f.ctx.window.syncRankingNickname();
  await new Promise(resolve => setImmediate(resolve));
  release();
  assert.deepEqual(await Promise.all([edit, removal]), [true, true]);
  assert.equal(stored.size, 2);
  assert.deepEqual([...stored.values()], ['Anônimo', 'Anônimo']);
});

test('nickname sync signals partial failure and refuses stale, offline or guest sessions', async () => {
  const f = fixture({user:{id:'owner-a'}});
  recordRankingRequests(f,({url})=>rankingReply(url.pathname.endsWith('profiles_stats') ? 503 : 204));
  assert.equal(await f.ctx.window.syncRankingNickname(),false);
  assert.equal(f.calls.length,2);
  f.ctx.navigator.onLine = false;
  assert.equal(await f.ctx.window.syncRankingNickname(),false);
  f.ctx.navigator.onLine = true;
  f.ctx._supaClient = {auth:{getSession:async()=>({data:{session:{user:{id:'owner-b'},access_token:'foreign'}}})}};
  assert.equal(await f.ctx.window.syncRankingNickname(),false);
  f.ctx.authUser = null;
  assert.equal(await f.ctx.window.syncRankingNickname(),false);
  assert.equal(await f.ctx.profileStatsPush(),false);
  assert.equal(f.calls.length,2);
});

test('the offline ranking releases a stalled write after 10 s and only removes a confirmed score', async () => {
  const key = 'nq-pending-leaderboard';
  for (const user of [null, {id:'owner-a'}]) {
    const f = fixture({user});
    const queued = [{player_name:'Teste', score:220, level:3, ...(user ? {user_id:user.id} : {})}];
    f.storage.setItem(key,JSON.stringify(queued));
    const timers = new Map();
    let timerId = 0;
    f.ctx.setTimeout = (fn,ms) => { timers.set(++timerId,{fn,ms}); return timerId; };
    f.ctx.clearTimeout = id => timers.delete(id);
    const attempts = [];
    f.ctx.fetch = async (_url,options) => {
      attempts.push(options);
      if (attempts.length === 1) return new Promise(() => {});
      return {ok:true};
    };

    const first = f.ctx.syncPendingLeaderboard();
    assert.equal(first,f.ctx.syncPendingLeaderboard());
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(attempts.length,1);
    assert.equal(timers.size,1);
    const [timer] = timers.values();
    assert.equal(timer.ms,10000);
    timer.fn();
    await first;
    assert.equal(attempts[0].signal.aborted,true);
    assert.equal(timers.size,0);
    assert.deepEqual(JSON.parse(f.storage.getItem(key)),queued);
    assert.equal(attempts.length,1);

    await f.ctx.syncPendingLeaderboard();
    assert.equal(attempts.length,2);
    assert.equal(attempts[1].signal.aborted,false);
    assert.equal(attempts[1].headers.Authorization,user ? 'Bearer session-owner-a' : 'Bearer public-fixture');
    assert.equal(JSON.parse(attempts[1].body).user_id,user?.id);
    assert.equal(f.storage.getItem(key),null);
    assert.equal(timers.size,0);
  }
});

test('online visitor requests include the receipt even when the transport retries immediately', async () => {
  const f=fixture();
  const id='051bc07c-720e-4c88-9843-abbcde8d5935';
  f.ctx.window.crypto = {randomUUID:()=>id};
  await f.ctx.boardPush(80,2,'Visitante');
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0].payload.guest_entry_id,id);
  assert.equal(f.calls[0].url,'https://fixture.invalid/rest/v1/leaderboard?on_conflict=guest_entry_id');
  assert.equal(f.calls[0].options.headers.Prefer,'resolution=ignore-duplicates,return=minimal');
  assert.equal(f.storage.getItem('nq-pending-leaderboard'),null);
  for (const online of [true,false]) {
    const account=fixture({user:{id:'a'},online});
    account.ctx.window.crypto = {randomUUID:()=>id};
    await account.ctx.boardPush(80,2,null);
    account.ctx.navigator.onLine=true;
    await account.ctx.syncPendingLeaderboard();
    assert.equal(account.calls.length,1);
    assert.equal(account.calls[0].payload.user_id,'a');
    assert.ok(!('guest_entry_id' in account.calls[0].payload));
    assert.equal(account.calls[0].url,'https://fixture.invalid/rest/v1/leaderboard');
  }
});

test('a visitor retry after a lost acknowledgement uses one persisted entry id even after login', async () => {
  const key = 'nq-pending-leaderboard';
  const first = fixture({online:false});
  const id = '9b7c9c2d-5106-45db-bcd2-3a23ac6545ee';
  first.ctx.window.crypto = {randomUUID: () => id};
  await first.ctx.boardPush(80,2,'Visitante',{domain:'normal',journeyId:'local-only'});
  const pending = first.storage.getItem(key);
  const saved = JSON.parse(pending)[0];
  assert.equal(saved.guest_entry_id,id);
  const rows = new Map();
  const insert = ({url,headers,method,body}) => {
    assert.equal(method,'POST');
    assert.equal(url.pathname,'/rest/v1/leaderboard');
    assert.equal(url.searchParams.get('on_conflict'),'guest_entry_id');
    assert.equal(headers.Prefer,'resolution=ignore-duplicates,return=minimal');
    assert.equal(headers.Authorization,'Bearer public-fixture');
    assert.equal(body.guest_entry_id,id);
    assert.equal(body.player_name,'Visitante');
    for (const field of ['user_id','_nqJourney','origin','journeyId']) assert.ok(!(field in body));
    if (!rows.has(body.guest_entry_id)) rows.set(body.guest_entry_id,body);
    return rankingReply(201);
  };
  recordRankingRequests(first,call => { insert(call); throw new Error('ack lost'); });
  first.ctx.navigator.onLine=true;
  await first.ctx.syncPendingLeaderboard();
  assert.equal(rows.size,1);
  assert.equal(first.storage.getItem(key),pending);
  const copies=[fixture(),fixture({user:{id:'another',user_metadata:{nickname:'Conta'}}})];
  await Promise.all(copies.map(async tab=>{
    tab.storage.setItem(key,pending);
    recordRankingRequests(tab,insert);
    await tab.ctx.syncPendingLeaderboard();
    assert.equal(tab.calls.length,1);
    assert.deepEqual(tab.calls[0].body,first.calls[0].body);
    assert.equal(tab.storage.getItem(key),null);
  }));
  assert.equal(rows.size,1);
});

test('different offline entries keep different ids even if all public values match', async () => {
  const key = 'nq-pending-leaderboard', f = fixture({online:false});
  const ids=['051bc07c-720e-4c88-9843-abbcde8d5935','05081125-e2d1-46de-9a2a-05876d963298'];
  let count=0;
  f.ctx.window.crypto = {randomUUID:()=>ids[count++]};
  f.ctx.Date = class extends Date {constructor(){super(1721000000000);}};
  await f.ctx.boardPush(80,2,'Visitante');
  await f.ctx.boardPush(80,2,'Visitante');
  assert.equal(count,2);
  const pending=JSON.parse(f.storage.getItem(key));
  assert.deepEqual({...pending[0],guest_entry_id:ids[1]},pending[1]);
  f.ctx.navigator.onLine=true;
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c=>c.payload.guest_entry_id),ids);
  assert.equal(f.storage.getItem(key),null);
});

test('guest entries retain their id on rejection and never retry without it', async () => {
  const key='nq-pending-leaderboard', id='e9099e69-b801-48df-abd9-174cb34bdcf3';
  const score = {player_name:'Visitante', score:95, level:2};
  for (const status of [400,409,429,503]) {
    const f=fixture(), queued=JSON.stringify([{...score,guest_entry_id:id}]);
    f.storage.setItem(key,queued);
    recordRankingRequests(f,()=>rankingReply(status,{code:'23505'}));
    await f.ctx.syncPendingLeaderboard();
    assert.equal(f.calls.length,1);
    assert.equal(f.calls[0].body.guest_entry_id,id);
    assert.equal(f.storage.getItem(key),queued);
  }
  const f=fixture({user:{id:'a'}});
  const invalid=[null,'',42,'not-a-uuid'].map(guest_entry_id=>({...score,guest_entry_id}));
  f.storage.setItem(key,JSON.stringify([...invalid,score,{...score,user_id:'a',guest_entry_id:id}]));
  await f.ctx.syncPendingLeaderboard();
  assert.equal(f.calls.length,2);
  for (const c of f.calls) {
    assert.equal(c.url,'https://fixture.invalid/rest/v1/leaderboard');
    assert.equal(c.options.headers.Prefer,'return=minimal');
    assert.ok(!('guest_entry_id' in c.payload));
  }
  assert.deepEqual(f.calls[0].payload,score);
  assert.equal(f.calls[1].payload.user_id,'a');
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),invalid);
});

test('the public leaderboard request excludes guest receipts from the local cache', async () => {
  const f=fixture();
  await f.ctx.boardFetch(true);
  const fields=new URL(f.calls[0].url).searchParams.get('select').split(',');
  assert.ok(!fields.includes('*') && !fields.includes('guest_entry_id'));
  for (const field of ['player_name','user_id','character_name','score','level','chests_opened','played_at']) {
    assert.ok(fields.includes(field));
  }
});

function rankingClock(f) {
  const timers=new Map();
  f.ctx.setTimeout=(fn,ms)=>{if(!ms)return setImmediate(fn);timers.set(fn,ms);return fn;};
  f.ctx.clearTimeout=fn=>timers.delete(fn);
  return {
    expire(ms) {
      assert.ok([...timers.values()].includes(ms),'deadline of '+ms+' ms is armed');
      for(const [fn,delay] of [...timers]) if(delay===ms && timers.delete(fn))fn();
    },
    size:()=>timers.size
  };
}
const nextTurn = () => new Promise(resolve=>setImmediate(resolve));

test('a stalled ranking read releases the shared request and ignores a late response', async () => {
  for(const kind of ['record','profile']) for(const stage of ['headers','body']) {
    const f=fixture(), clock=rankingClock(f);
    const load=kind==='record' ? ()=>f.ctx.boardFetch(true) : f.ctx.window._profileGlobalFetch;
    const old=[{score:3}], fresh=[{score:12}];
    let finish, signal;
    const stalled=new Promise(resolve=>{finish=resolve;});
    f.ctx.fetch=async (_url,options)=>{
      signal=options.signal;
      return stage==='headers' ? stalled : rankingReply(200,stalled);
    };
    const first=assert.rejects(load(),/Tempo esgotado/);
    await nextTurn();
    clock.expire(10000);
    await first;
    assert.equal(signal.aborted,true);
    f.ctx.fetch=async()=>rankingReply(200,fresh);
    assert.deepEqual(await load(),fresh);
    finish(stage==='headers' ? rankingReply(200,old) : old);
    await nextTurn();
    f.ctx.fetch=async()=>{throw Error('offline');};
    assert.deepEqual(await load(),fresh);
    if(kind==='record')assert.deepEqual(JSON.parse(f.storage.getItem('nefroquest-leaderboard')).data,fresh);
    assert.equal(clock.size(),0);
  }
});

test('an interrupted duplicate or update body retains the queued record and releases the next write', async () => {
  for(const stage of ['POST','PATCH']) {
    const f=fixture({user:{id:'one'}}), clock=rankingClock(f);
    const key='nq-pending-leaderboard', raw=JSON.stringify([{user_id:'one',score:42,level:3}]);
    f.storage.setItem(key,raw);
    let finish;
    const stalled=new Promise(resolve=>{finish=resolve;});
    recordRankingRequests(f,({method})=>method===stage
      ? rankingReply(method==='POST'?409:200,stalled) : rankingReply(409,{code:'23505'}));
    const first=f.ctx.syncPendingLeaderboard();
    await nextTurn();
    clock.expire(10000);
    await first;
    assert.equal(f.storage.getItem(key),raw);
    recordRankingRequests(f,()=>rankingReply(201));
    await f.ctx.syncPendingLeaderboard();
    assert.equal(f.storage.getItem(key),null);
    const count=f.calls.length;
    finish(stage==='POST'?{code:'23505'}:[{user_id:'one'}]);
    await nextTurn();
    assert.equal(f.calls.length,count);
    assert.equal(clock.size(),0);
  }
});

test('a response from a previous game cannot finish or reopen a new game submission', async () => {
  for(const status of [201,503]) {
    const f=fixture();
    let finish;
    recordRankingRequests(f,()=>new Promise(resolve=>{finish=resolve;}));
    const old=f.ctx.boardPush(50,2,'Teste');
    await nextTurn();
    f.ctx.window._boardPushedThisSession=false;
    if(status===503) {
      recordRankingRequests(f,()=>rankingReply(201));
      await f.ctx.boardPush(80,2,'Teste');
    }
    finish(rankingReply(status));
    await old;
    assert.equal(f.ctx.window._boardPushedThisSession,status===503);
  }
});

function coordinatedTabs() {
  const a=fixture(), b=fixture({user:{id:'other'}});
  b.ctx.localStorage=a.storage;
  for (const f of [a,b]) f.ctx.setTimeout=(fn,ms)=>ms ? 1 : setImmediate(fn);
  let queue=Promise.resolve();
  const locks={request:(name,options,run)=>{
    assert.equal(name,'nq-pending-leaderboard');
    assert.equal(options.mode,'exclusive');
    const ready=queue.then(()=>{options.signal.throwIfAborted();return run({name});});
    queue=ready.catch(()=>{});
    return ready;
  }};
  a.ctx.navigator.locks=b.ctx.navigator.locks=locks;
  return {a,b,key:'nq-pending-leaderboard'};
}

test('two reconnecting tabs share one legacy replay, preserving identical games and other accounts', async () => {
  const {a,b,key}=coordinatedTabs();
  const guest={score:40,level:1}, mine={...guest,user_id:'other'}, foreign={...guest,user_id:'third'};
  a.storage.setItem(key,JSON.stringify([guest,guest,mine,foreign]));
  let finish;
  recordRankingRequests(a,(_,i)=>i===1 ? new Promise(resolve=>{finish=resolve;}) : rankingReply(201));
  const first=a.ctx.syncPendingLeaderboard();
  await nextTurn(); await nextTurn();
  const second=b.ctx.syncPendingLeaderboard();
  await nextTurn();
  assert.equal(b.calls.length,0);
  finish(rankingReply(201));
  await Promise.all([first,second]);
  assert.equal(a.calls.length,2);
  assert.equal(b.calls.length,1);
  assert.equal(b.calls[0].payload.user_id,'other');
  assert.deepEqual(JSON.parse(a.storage.getItem(key)),[foreign]);
});

test('a queued tab rechecks the active account, logout and lock deadline before sending', async () => {
  for(const reason of ['switch','logout','timeout','offline']) {
    const {a,b,key}=coordinatedTabs(),clock=rankingClock(b);
    const guest={score:12,level:1}, account={score:44,level:2,user_id:'other'};
    a.storage.setItem(key,JSON.stringify([guest,account]));
    let finish;
    recordRankingRequests(a,()=>new Promise(resolve=>{finish=resolve;}));
    const first=a.ctx.syncPendingLeaderboard();
    await nextTurn(); await nextTurn();
    b.ctx._authSessionEpoch=5;
    const second=b.ctx.syncPendingLeaderboard();
    await nextTurn();
    if(reason==='switch')b.ctx._authSessionEpoch++;
    if(reason==='logout')a.storage.removeItem(key);
    if(reason==='timeout')clock.expire(12000);
    if(reason==='offline')b.ctx.navigator.onLine=false;
    finish(rankingReply(201));
    await Promise.all([first,second]);
    assert.equal(b.calls.length,0);
    assert.deepEqual(JSON.parse(a.storage.getItem(key)),reason==='logout'?null:[account]);
    assert.equal(clock.size(),0);
  }
});

test('an offline event after acceptance does not send a confirmed legacy entry again', async()=>{
  const f=fixture(), key='nq-pending-leaderboard';
  f.storage.setItem(key,JSON.stringify([{score:10,level:1},{score:20,level:2}]));
  recordRankingRequests(f,()=>{f.ctx.navigator.onLine=false;return rankingReply(201);});
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),[{score:20,level:2}]);
  f.ctx.navigator.onLine=true;
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c=>c.body.score),[10,20]);
  assert.equal(f.storage.getItem(key),null);
});

test('a new login during a pending lock receives its own sync without inheriting the old account', async()=>{
  const f=fixture({user:{id:'a'}}), key='nq-pending-leaderboard';
  const old={score:12,level:1,user_id:'a'};
  f.storage.setItem(key,JSON.stringify([old,{score:44,level:2,user_id:'b'}]));
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  f.ctx.setTimeout=(fn,ms)=>ms ? 1 : setImmediate(fn);
  f.ctx.navigator.locks={request:async (_key,_options,run)=>{await gate;return run({});}};
  const first=f.ctx.syncPendingLeaderboard();
  f.ctx.authUser={id:'b'};
  const second=f.ctx.syncPendingLeaderboard();
  assert.notEqual(first,second);
  assert.equal(second,f.ctx.syncPendingLeaderboard());
  release();
  await Promise.all([first,second]);
  assert.deepEqual(f.calls.map(c=>c.payload.user_id),['b']);
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),[old]);
});

test('denied locks keep compatibility but an expired lock never falls back to an unlocked POST', async()=>{
  for(const reason of ['NotSupportedError','SecurityError','AbortError']) {
    const f=fixture(), key='nq-pending-leaderboard';
    const raw=JSON.stringify([{score:15,level:1}]);
    f.storage.setItem(key,raw);
    f.ctx.navigator.locks={request:async()=>{throw Object.assign(Error('test'),{name:reason});}};
    await f.ctx.syncPendingLeaderboard();
    assert.equal(f.calls.length,reason==='AbortError'?0:1);
    assert.equal(f.storage.getItem(key),reason==='AbortError'?raw:null);
  }
});

test('a confirmed two-step score still completes its own game after the UI watchdog fires', async()=>{
  const f=fixture({user:{id:'one'}});
  const timers=new Set();
  f.ctx.setTimeout=fn=>{timers.add(fn);return fn;};
  f.ctx.clearTimeout=fn=>timers.delete(fn);
  let finish;
  recordRankingRequests(f,({method})=>method==='POST'?rankingReply(409,{code:'23505'}):new Promise(resolve=>{finish=resolve;}));
  const pending=f.ctx.boardPush(42,3,'Teste');
  const [watchdog]=timers;
  await nextTurn();
  assert.deepEqual(f.calls.map(c=>c.method),['POST','PATCH']);
  watchdog();
  finish(rankingReply(200,[{user_id:'one'}]));
  await pending;
  assert.equal(f.ctx.window._boardPushedThisSession,true);
  assert.equal(timers.size,0);
});

test('a read started before a write cannot repopulate the cache or block a fresh request', async()=>{
  for(const table of ['record','profile']) {
    const f=fixture({user:{id:'a'}});
    const load=table==='record'?()=>f.ctx.boardFetch(true):f.ctx.window._profileGlobalFetch;
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    f.ctx.fetch=async()=>pending;
    const first=load();
    await nextTurn();
    f.ctx.fetch=async()=>rankingReply(201);
    if(table==='record')await f.ctx.boardPush(40,2,'Teste');
    else assert.equal(await f.ctx.profileStatsPush(),true);
    const fresh=[{score:40}];
    let newRead=false;
    f.ctx.fetch=async()=>{newRead=true;return rankingReply(200,fresh);};
    const second=load();
    await nextTurn();
    assert.equal(newRead,true);
    release(rankingReply(200,[{score:10}]));
    await Promise.allSettled([first,second]);
    f.ctx.fetch=async()=>{throw Error('offline');};
    assert.deepEqual(await load(),fresh);
    if(table==='record')assert.deepEqual(JSON.parse(f.storage.getItem('nefroquest-leaderboard')).data,fresh);
  }
});

test('the initial online signal precedes auth.js and can only replay guest scores', async()=>{
  const f=fixture(), key='nq-pending-leaderboard';
  delete f.ctx.authUser;
  await f.ctx.syncPendingLeaderboard();
  const mine={score:42,level:2,user_id:'a'};
  f.storage.setItem(key,JSON.stringify([mine,{score:12,level:1}]));
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c=>c.payload.score),[12]);
  assert.deepEqual(JSON.parse(f.storage.getItem(key)),[mine]);
  f.ctx.authUser={id:'a'};
  f.ctx._authSessionEpoch=1;
  await f.ctx.syncPendingLeaderboard();
  assert.deepEqual(f.calls.map(c=>c.payload.score),[12,42]);
  assert.equal(f.storage.getItem(key),null);
});
