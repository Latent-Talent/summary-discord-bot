import test from 'node:test';
import assert from 'node:assert/strict';
import {dashboardStatus} from '../src/admin.ts';
import {workerStatusUrl} from '../docs/dashboard-utils.mjs';
const token='a'.repeat(64),origin='https://latent-talent.github.io';
function req(t=token,o=origin,method='GET'){return new Request('https://winn-bot.example.workers.dev/api/status',{method,headers:{Origin:o,Authorization:'Bearer '+t}})}
const db={prepare(sql){return {first:async()=>sql.includes('topics')?{total:1,enabled:1}:{total:3},all:async()=>({results:[{window_start:'2026-11-30',status:'published',posted:1}]})}}};
const env={DB:db,DASHBOARD_TOKEN:token,DISCORD_TOKEN:'private-discord',GROQ_API_KEY:'private-groq',PROCESSING_APPROVED:'true'};
test('status disabled without token',async()=>assert.equal((await dashboardStatus(req(),{...env,DASHBOARD_TOKEN:undefined})).status,404));
test('wrong token denied before database access',async()=>assert.equal((await dashboardStatus(req('b'.repeat(64)),{...env,DB:{prepare(){throw Error('must not query')}}})).status,401));
test('unexpected origin and write methods rejected',async()=>{assert.equal((await dashboardStatus(req(token,'https://evil.example'),env)).status,403);assert.equal((await dashboardStatus(req(token,origin,'POST'),env)).status,405)});
test('status returns counts and presence, not secrets',async()=>{const r=await dashboardStatus(req(),env);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);const text=await r.text();assert.ok(!text.includes('private-discord')&&!text.includes('private-groq')&&!text.includes(token));const data=JSON.parse(text);assert.equal(data.findings,3);assert.equal(data.topics.enabled,1);assert.equal(data.services.discordConfigured,true)});
test('preflight and database errors',async()=>{assert.equal((await dashboardStatus(req(token,origin,'OPTIONS'),env)).status,204);const r=await dashboardStatus(req(),{...env,DB:{prepare(){throw Error('private internal detail')}}});assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private internal detail'))});
test('dashboard accepts only expected HTTPS Worker host',()=>{assert.equal(workerStatusUrl('https://winn-bot.example.workers.dev'),'https://winn-bot.example.workers.dev/api/status');for(const url of ['https://example.com','http://winn-bot.example.workers.dev','https://winn-bot.example.workers.dev.evil.com','https://winn-bot.example.workers.dev/path'])assert.throws(()=>workerStatusUrl(url))});
