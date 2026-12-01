import {findingId,digest,embeddingText} from './core.ts';
import type {Topic,Extractor,StoredFinding,SemanticIndex} from './core.ts';
import type {Discord} from './discord.ts';
import type {Repository} from './storage.ts';
export async function extractPage(discord:Pick<Discord,'page'>,extractor:Extractor,repo:Pick<Repository,'save'>,topic:Topic,runId:string,channel:string,start:string,end:string,before?:string){
  const page=await discord.page(channel,start,end,before);
  const findings=await extractor.extract(topic,page.messages);
  for(const f of findings){const stored:StoredFinding={...f,id:await findingId(topic.id,f),topicId:topic.id,createdAt:end};await repo.save(runId,stored,page.messages);}
  return {next:page.next,messages:page.messages.length,findings:findings.length};
}
export async function buildReport(repo:Pick<Repository,'report'>,topic:Topic,runId:string,start:string){
  const {findings,sources}=await repo.report(runId);
  const links=new Map(sources.map(s=>[s.message_id,'https://discord.com/channels/'+topic.guildId+'/'+s.channel_id+'/'+s.message_id]));
  return {text:digest(topic,start.slice(0,10),findings,links),count:findings.length};
}
export async function related(memory:SemanticIndex,topic:Topic,f:StoredFinding){return (await memory.search(topic.id,embeddingText(f),8)).filter(x=>x.id!==f.id);}
