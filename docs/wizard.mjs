import {topicSql,databaseCommands} from './generator.mjs';
const $=id=>document.getElementById(id);
const labels=['Discord bot','Groq AI','Cloudflare database','Automatic deployment','Subject configuration','Activate','Verify'];
let done=labels.map(()=>false),current=0;
try{const saved=JSON.parse(localStorage.getItem('winn-guide-v1')||'null');if(Array.isArray(saved)&&saved.length===labels.length)done=saved.map(x=>x===true);}catch{}
current=location.hash==='#deployment'?3:location.hash==='#subject'?4:done.includes(false)?done.indexOf(false):0;
const status=t=>{$('feedback').textContent=t};
function save(){try{localStorage.setItem('winn-guide-v1',JSON.stringify(done))}catch{}}
function render(){
 document.querySelectorAll('[data-step]').forEach(el=>el.hidden=Number(el.dataset.step)!==current);
 $('steps').replaceChildren(...labels.map((label,i)=>{const b=document.createElement('button'),s=document.createElement('span');s.textContent=done[i]?'✓':String(i+1).padStart(2,'0');b.append(s,document.createTextNode(label));if(i===current)b.setAttribute('aria-current','step');b.onclick=()=>{current=i;render();status('')};return b;}));
 const n=done.filter(Boolean).length;$('progress').value=n;$('progress-label').textContent=n+' of '+labels.length+' steps confirmed';
 $('back').disabled=current===0;$('next').textContent=current===labels.length-1?'Mark verified':'Mark done & continue';
}
$('back').onclick=()=>{current=Math.max(0,current-1);render();status('')};
$('next').onclick=()=>{done[current]=true;save();if(current<labels.length-1){current++;render();status('Step marked complete.')}else{render();status('Verification marked complete. Open Dashboard to check live status.')}};
$('reset').onclick=()=>{if(!confirm('Reset the saved completion checkmarks?'))return;done=labels.map(()=>false);current=0;save();render();status('Progress reset.')};
function updateDb(){try{$('db-commands').textContent=databaseCommands($('db').value);$('db-error').textContent='Commands ready. Review the configuration before committing.';$('copy-db').disabled=false;}catch(e){$('db-commands').textContent='';$('db-error').textContent=e.message;$('copy-db').disabled=true}}
$('db').addEventListener('input',updateDb);
const fields=['guild','channels','output','name','subject','include','exclude'];
function updateTopic(){try{$('topic-sql').textContent=topicSql(Object.fromEntries(fields.map(k=>[k,$(k).value])));$('topic-error').textContent='Valid format. Topic starts disabled.';$('copy-topic').disabled=$('download-topic').disabled=false;}catch(e){$('topic-sql').textContent='';$('topic-error').textContent=e.message;$('copy-topic').disabled=$('download-topic').disabled=true}}
fields.forEach(k=>$(k).addEventListener('input',updateTopic));
$('approval').addEventListener('change',()=>{$('copy-activate').disabled=!$('approval').checked});
$('download-topic').onclick=()=>{if($('download-topic').disabled)return;const url=URL.createObjectURL(new Blob([$('topic-sql').textContent],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='topic.sql';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('SQL download requested. Save it in the local repository root.')};
document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{if(b.disabled)return;const el=$(b.dataset.copy);const value=el.tagName==='DL'?Array.from(el.children).map((x,i)=>x.textContent+(i%2?'\n':': ')).join(''):el.textContent;try{await navigator.clipboard.writeText(value);status('Copied to clipboard.')}catch{status('Clipboard permission unavailable. Select and copy the displayed text manually.')}});
updateDb();updateTopic();render();
