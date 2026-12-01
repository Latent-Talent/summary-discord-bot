import type {Database} from './storage.ts';
export interface StatusEnv {DB:Database; DISCORD_TOKEN?:string; GROQ_API_KEY?:string; PROCESSING_APPROVED?:string; DASHBOARD_TOKEN?:string}
const origin='https://latent-talent.github.io';
const tokenPattern=/^[a-f0-9]{64}$/;
function headers(request:Request){const h=new Headers({'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Vary':'Origin','Referrer-Policy':'no-referrer'});if(request.headers.get('Origin')===origin){h.set('Access-Control-Allow-Origin',origin);h.set('Access-Control-Allow-Methods','GET, OPTIONS');h.set('Access-Control-Allow-Headers','Authorization');}return h;}
function reply(request:Request,status:number,data:unknown){return new Response(JSON.stringify(data),{status,headers:headers(request)});}
async function equal(a:string,b:string){const enc=new TextEncoder();const [x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))]);const l=new Uint8Array(x),r=new Uint8Array(y);let diff=0;for(let i=0;i<l.length;i++)diff|=l[i]^r[i];return diff===0;}
export async function dashboardStatus(request:Request,env:StatusEnv):Promise<Response>{
 if(new URL(request.url).pathname!=='/api/status')return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 const incoming=request.headers.get('Origin');
 if(incoming&&incoming!==origin)return reply(request,403,{error:'Origin not allowed'});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:headers(request)});
 if(request.method!=='GET')return reply(request,405,{error:'Method not allowed'});
 const configured=env.DASHBOARD_TOKEN;
 if(!configured||!tokenPattern.test(configured))return reply(request,404,{error:'Status API disabled; configure DASHBOARD_TOKEN'});
 const provided=request.headers.get('Authorization')??'';
 if(!/^Bearer [a-f0-9]{64}$/.test(provided)||!await equal(provided.slice(7),configured))return reply(request,401,{error:'Invalid dashboard token'});
 const services={discordConfigured:!!env.DISCORD_TOKEN,groqConfigured:!!env.GROQ_API_KEY,processingApproved:env.PROCESSING_APPROVED==='true'};
 try{
  const [topics,runs,findings]=await Promise.all([
   env.DB.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(enabled),0) AS enabled FROM topics').first<{total:number;enabled:number}>(),
   env.DB.prepare('SELECT window_start,window_end,status,CASE WHEN discord_message_id IS NULL THEN 0 ELSE 1 END AS posted FROM runs ORDER BY window_start DESC LIMIT 10').all<{window_start:string;window_end:string;status:string;posted:number}>(),
   env.DB.prepare('SELECT COUNT(*) AS total FROM findings').first<{total:number}>()
  ]);
  return reply(request,200,{version:'0.1',checkedAt:new Date().toISOString(),services,database:'ready',topics:topics??{total:0,enabled:0},findings:findings?.total??0,runs:runs.results});
 }catch{return reply(request,503,{error:'Database unavailable or migrations not applied',services,database:'unavailable'});}
}
