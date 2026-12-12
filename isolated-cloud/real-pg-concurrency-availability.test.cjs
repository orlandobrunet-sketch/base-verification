'use strict';
const {test}=require('node:test'),fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');const assert=require('node:assert/strict');
test('optional real PostgreSQL runner parses without running or downloading database',()=>{
 const result=spawnSync(process.execPath,['--check',path.join(__dirname,'real-pg-concurrency.cjs')],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);
 const source=fs.readFileSync(path.join(__dirname,'real-pg-concurrency.cjs'),'utf8');
 assert.match(source,/delete childEnv.PGSERVICE/);assert.match(source,/unix_socket_directories/);
 assert.match(source,/observedConcurrentRowLock/);assert.match(source,/PGHOSTADDR:'127\.0\.0\.1'/);
});
const bin=process.env.NQ_TEST_PG_BIN;
test('real PostgreSQL multi-connection concurrency execution',{
 skip:!bin && 'Set NQ_TEST_PG_BIN to the PostgreSQL bin directory to run with a new disposable local cluster.'
},()=>{
 const result=spawnSync(process.execPath,[path.join(__dirname,'real-pg-concurrency.cjs'),'--pg-bin',bin],
  {encoding:'utf8',windowsHide:true});
 assert.equal(result.status,0,result.error?.message||result.stderr);
 const report=JSON.parse(result.stdout);
 assert.equal(report.passed,true);
 assert.equal(report.observedConcurrentRowLock,true);
 assert.equal(report.transitionResult.observedConcurrentRowLock,true);
 assert.equal(report.transitionResult.exactReplayCreditsOnce,true);
});
