import {workerStatusUrl} from './dashboard-utils.mjs';
const $=id=>document.getElementById(id);
let controller=null, generation=0;
try{const done=JSON.parse(localStorage.getItem('winn-guide-v1')||'null');const n=Array.isArray(done)&&done.length===7?done.filter(x=>x===true).length:0;$('setup-progress').textContent=n+' of 7 steps confirmed';$('setup-bar').value=n;}catch{$('setup-progress').textContent='Saved progress unavailable.'}
function set(id,value){$(id).textContent=String(value)}
function resetStatus(){for(const id of ['processing','database','discord-status','groq-status','approval-status'])set(id,'Unknown');set('topics','—');set('findings','—');set('checked','Connect to see live status.');renderRows([],'Connect to load recent runs.')}
function renderRows(runs,empty='No runs recorded yet.'){const body=$('run-rows');body.replaceChildren();if(!runs.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=3;td.textContent=empty;tr.append(td);body.append(tr);return;}for(const run of runs.slice(0,10)){const tr=document.createElement('tr');for(const v of [String(run.window_start).slice(0,10),run.status,run.posted?'Yes':'No']){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}body.append(tr);}}
function showServices(s){set('discord-status',s.discordConfigured?'Configured':'Missing');set('groq-status',s.groqConfigured?'Configured':'Missing');set('approval-status',s.processingApproved?'Approved':'Disabled');}
$('refresh').onclick=async()=>{
 let url;const token=$('dash-token').value.trim();
 try{url=workerStatusUrl($('worker-url').value);if(!/^[a-f0-9]{64}$/.test(token))throw Error('Enter the 64-character lowercase hex DASHBOARD_TOKEN.');}catch(e){set('connection',e.message);return;}
 controller?.abort();controller=new AbortController();const id=++generation;const timer=setTimeout(()=>controller?.abort(),15000);
 resetStatus();set('connection','Checking Worker…');$('refresh').disabled=true;
 try{const r=await fetch(url,{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});if(id!==generation)return;const data=await r.json();if(id!==generation)return;
 if(r.status===503&&data.services){showServices(data.services);set('database','Unavailable');set('connection','Database unavailable. Apply D1 migrations and verify binding.');return;}
 if(!r.ok)throw Error(r.status===401?'Invalid dashboard token.':r.status===404?'Status endpoint disabled or Worker not updated.':'Worker returned HTTP '+r.status+'.');
 if(!data.services||!data.topics||!Array.isArray(data.runs))throw Error('Unexpected status response.');
 showServices(data.services);set('database',data.database);set('topics',data.topics.enabled+' / '+data.topics.total);set('findings',data.findings);
 set('processing',data.services.processingApproved&&data.services.discordConfigured&&data.services.groqConfigured&&data.topics.enabled===1?'Ready to schedule':'Not ready');
 set('checked','Last checked: '+new Date(data.checkedAt).toLocaleString());renderRows(data.runs);set('connection','Connected. Read-only status refreshed.');
 }catch(e){if(id===generation)set('connection',e.name==='AbortError'?'Connection timed out.':'Unable to connect: '+e.message+' Verify Worker URL, deployment and DASHBOARD_TOKEN.');}finally{clearTimeout(timer);if(id===generation)$('refresh').disabled=false;}
};
$('disconnect').onclick=()=>{generation++;controller?.abort();controller=null;$('dash-token').value='';$('refresh').disabled=false;resetStatus();set('connection','Disconnected. Token cleared from page.');};
document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText($(b.dataset.copy).textContent);b.textContent='Copied';}catch{b.textContent='Select and copy manually';}});
