export interface Topic { id:string; guildId:string; name:string; subject:string; include:string[]; exclude:string[]; channels:string[]; outputChannel:string }
export interface Message { id:string; channelId:string; text:string; timestamp:string; replyTo?:string }
export type Kind = 'release'|'solution'|'benchmark'|'discovery'|'question'|'other';
export type Status = 'reported'|'corroborated'|'unverified'|'disputed';
export interface Finding { title:string; detail:string; kind:Kind; status:Status; sources:string[] }
export interface StoredFinding extends Finding { id:string; topicId:string; createdAt:string }
export interface Extractor { extract(topic:Topic,messages:Message[]):Promise<Finding[]> }
export interface SemanticIndex { search(topicId:string,text:string,limit:number):Promise<{id:string;score:number}[]>; upsert(finding:StoredFinding):Promise<void>; remove(ids:string[]):Promise<void> }
export const kinds:Kind[]=['release','solution','benchmark','discovery','question','other'];
export const statuses:Status[]=['reported','corroborated','unverified','disputed'];
export const findingSchema={type:'object',additionalProperties:false,required:['findings'],properties:{findings:{type:'array',items:{type:'object',additionalProperties:false,required:['title','detail','kind','status','sources'],properties:{title:{type:'string'},detail:{type:'string'},kind:{type:'string',enum:kinds},status:{type:'string',enum:statuses},sources:{type:'array',items:{type:'string'}}}}}}};
export function validateFindings(value:unknown,messages:Message[]):Finding[] {
  const allowed=new Set(messages.map(m=>m.id));
  if(!value||typeof value!=='object'||!Array.isArray((value as {findings:unknown}).findings)) throw new Error('Invalid extraction response');
  const out:Finding[]=[];
  for(const x of (value as {findings:unknown[]}).findings){
    if(!x||typeof x!=='object')throw new Error('Invalid finding');
    const f=x as Finding;
    if(typeof f.title!=='string'||!f.title.trim()||f.title.length>240||typeof f.detail!=='string'||!f.detail.trim()||f.detail.length>2400||!kinds.includes(f.kind)||!statuses.includes(f.status)||!Array.isArray(f.sources)||!f.sources.length||f.sources.some(s=>typeof s!=='string'||!allowed.has(s)))throw new Error('Invalid finding or unsupported source');
    out.push({...f,sources:[...new Set(f.sources)].sort()});
  }
  return out;
}
export function previousUtcDay(now:Date){const end=new Date(now);end.setUTCHours(0,0,0,0);return {start:new Date(end.getTime()-86400000).toISOString(),end:end.toISOString()};}
export function embeddingText(f:Finding){return f.title+'\n'+f.detail;}
export async function findingId(topicId:string,f:Finding){const data=new TextEncoder().encode(JSON.stringify([topicId,f.title.trim().toLowerCase(),f.detail.trim(),[...f.sources].sort()]));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');}
export function digest(topic:Topic,day:string,findings:StoredFinding[],sourceLinks:Map<string,string>){
  const escape=(s:string)=>s.replace(/[\r\n]+/g,' ').replace(/@/g,'@\u200b').replace(/[<>]/g,'');
  const head='**'+escape(topic.name).slice(0,240)+' — '+day+' (UTC)**\n'+findings.length+' extracted finding(s).\n';
  let text=head, shown=0;
  for(const f of findings){const links=f.sources.slice(0,3).map(s=>sourceLinks.get(s)).filter(Boolean).map(l=>'<'+l+'>').join(' ');const line='\n**'+escape(f.title).slice(0,180)+'** ['+f.status+']\n'+escape(f.detail).slice(0,450)+'\n'+links+'\n';
    if(text.length+line.length>1850)break;text+=line;shown++;}
  if(shown<findings.length)text+='\n'+(findings.length-shown)+' additional findings stored in the database.';
  return text;
}
