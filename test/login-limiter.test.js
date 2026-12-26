import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLoginLimiter} from '../server/login-limiter.js';
import {createApp} from '../server/app.js';

test('rate limit is independent per client, bounded and expires',()=>{
  let current=0;
  const limiter=createLoginLimiter({maxAttempts:2,windowMs:1000,maxClients:2,now:()=>current});
  assert.equal(limiter.consume('one').allowed,true);
  assert.equal(limiter.consume('one').allowed,true);
  assert.deepEqual(limiter.consume('one'),{allowed:false,retryAfter:1});
  assert.equal(limiter.consume('two').allowed,true);
  assert.equal(limiter.consume('three').allowed,false);
  current=1000;
  assert.equal(limiter.consume('three').allowed,true);
  assert.equal(limiter.consume('one').allowed,true);
});
test('login endpoint returns HTTP 429 and Retry-After after the attempt limit',async t=>{
  let time=0;
  const limiter=createLoginLimiter({maxAttempts:2,windowMs:1000,now:()=>time});
  const app=createApp({loginLimiter:limiter});
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const login=(username,password)=>fetch('http://127.0.0.1:'+server.address().port+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
  assert.equal((await login('admin','wrong')).status,401);
  assert.equal((await login('unknown','wrong')).status,401);
  const limited=await login('admin','demo1234');
  assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'1');
  time=1000;
  assert.equal((await login('admin','demo1234')).status,200);
});
