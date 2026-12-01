import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from 'cloudflare:workers';
import {previousUtcDay} from './core.ts';
import type {Topic} from './core.ts';
import {Discord} from './discord.ts';
import {GroqExtractor} from './providers.ts';
import {Repository} from './storage.ts';
import type {Database} from './storage.ts';
import {extractPage,buildReport} from './pipeline.ts';
import {dashboardStatus} from './admin.ts';
type Params={topic:Topic;start:string;end:string};
interface Env { DB:Database; DAILY:Workflow<Params>; DISCORD_TOKEN:string; GROQ_API_KEY:string; PROCESSING_APPROVED?:string; DASHBOARD_TOKEN?:string }
export class DailyDigest extends WorkflowEntrypoint<Env,Params> {
  async run(event:WorkflowEvent<Params>,step:WorkflowStep){
    const {topic,start,end}=event.payload;
    if(this.env.PROCESSING_APPROVED!=='true')throw new Error('Processing is disabled pending provider/privacy approval');
    const repo=new Repository(this.env.DB), discord=new Discord(this.env.DISCORD_TOKEN), ai=new GroqExtractor(this.env.GROQ_API_KEY);
    const id=topic.id+'-'+start.slice(0,10);
    const claimed=await step.do('claim run',()=>repo.start(id,topic,start,end));
    if(!claimed)return {status:'already claimed'};
    let pages=0;
    try {
      for(const [channelIndex,channel] of topic.channels.entries()){
        let before:string|undefined;
        do {
          if(pages>=30)throw new Error('Per-topic batch limit reached; report withheld rather than silently incomplete');
          if(pages)await step.sleep('pace-'+pages,'65 seconds');
          const page=await step.do('extract-'+channelIndex+'-'+pages,{retries:{limit:2,delay:'70 seconds',backoff:'exponential'}},()=>extractPage(discord,ai,repo,topic,id,channel,start,end,before));
          pages++;before=page.next??undefined;
        }while(before);
      }
      await step.do('mark ready',()=>repo.transition(id,'running','ready'));
      const report=await step.do('build digest',()=>buildReport(repo,topic,id,start));
      if(!report.count){await step.do('mark empty complete',()=>repo.transition(id,'ready','published'));return {status:'empty',pages};}
      const publishing=await step.do('mark publishing',()=>repo.transition(id,'ready','publishing'));
      if(!publishing)throw new Error('Publication state conflict');
      const sent=await step.do('post report',{retries:{limit:0,delay:'1 second',backoff:'constant'}},()=>discord.publish(topic.outputChannel,report.text));
      await step.do('mark published',()=>repo.transition(id,'publishing','published',sent.id));
      return {status:'published',pages};
    }catch(error){await step.do('mark failed',()=>repo.transition(id,'running','failed'));throw error;}
  }
}
export default {
  fetch(request:Request,env:Env){return dashboardStatus(request,env);},
  async scheduled(controller:ScheduledController,env:Env){
    if(env.PROCESSING_APPROVED!=='true')return;
    const {start,end}=previousUtcDay(new Date(controller.scheduledTime));
    const topics=await new Repository(env.DB).topics();
    if(topics.length>1)throw new Error('Enable only one topic in v0.1');
    for(const topic of topics)await env.DAILY.create({id:topic.id+'-'+start.slice(0,10),params:{topic,start,end}});
  }
};
