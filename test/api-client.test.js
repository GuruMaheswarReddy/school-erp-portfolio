import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestJson} from '../src/api-client.js';

const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
test('a protected 401 invokes session expiry and gives a sign-in message',async()=>{
  let expired='';
  await assert.rejects(requestJson('/students',{},'current-session',token=>{expired=token;},async()=>json(401,{error:'Please sign in again'})),/session expired/);
  assert.equal(expired,'current-session');
});
test('wrong login credentials do not clear an existing session',async()=>{
  let expired=false;
  await assert.rejects(requestJson('/login',{method:'POST'},'',()=>{expired=true;},async()=>json(401,{error:'Invalid username or password'})),/Invalid username or password/);
  assert.equal(expired,false);
});
test('forbidden errors preserve session and successful/empty API responses work',async()=>{
  let expired=false;const onExpired=()=>{expired=true;};
  await assert.rejects(requestJson('/accounts',{},'teacher',onExpired,async()=>json(403,{error:'Super Admin only'})),/Super Admin only/);
  assert.equal(expired,false);
  assert.deepEqual(await requestJson('/students',{},'teacher',onExpired,async(url,opts)=>{assert.equal(opts.headers.Authorization,'Bearer teacher');return json(200,[{id:1}]);}),[{id:1}]);
  assert.equal(await requestJson('/logout',{method:'POST'},'teacher',onExpired,async()=>new Response(null,{status:204})),undefined);
});
