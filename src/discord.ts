import type {Message} from './core.ts';
const API='https://discord.com/api/v10';
const EPOCH=1420070400000n;
export function snowflakeAt(iso:string){return ((BigInt(Date.parse(iso))-EPOCH)<<22n).toString();}
interface Raw {id:string;channel_id:string;content:string;timestamp:string;author?:{bot?:boolean};webhook_id?:string;message_reference?:{message_id?:string}}
export class Discord {
  constructor(private token:string,private http:typeof fetch=fetch){}
  private async req(path:string,init:RequestInit={}){const res=await this.http(API+path,{...init,headers:{Authorization:'Bot '+this.token,'Content-Type':'application/json'}});if(!res.ok)throw new Error('Discord HTTP '+res.status);return res;}
  async page(channel:string,start:string,end:string,before?:string){
    if(!/^\d{17,20}$/.test(channel))throw new Error('Invalid channel ID');
    const raw=await (await this.req('/channels/'+channel+'/messages?limit=20&before='+(before??snowflakeAt(end)))).json() as Raw[];
    const sorted=raw.sort((a,b)=>BigInt(a.id)>BigInt(b.id)?-1:BigInt(a.id)<BigInt(b.id)?1:0);
    const messages:Message[]=[];let chars=0,last:string|undefined,done=false,stopped=false;
    for(const m of sorted){if(Date.parse(m.timestamp)<Date.parse(start)){done=true;break;}
      if(Date.parse(m.timestamp)>=Date.parse(end)||m.author?.bot||m.webhook_id||!m.content?.trim()){last=m.id;continue;}
      const item:Message={id:m.id,channelId:m.channel_id,text:m.content,timestamp:m.timestamp,replyTo:m.message_reference?.message_id};
      const size=JSON.stringify(item).length;if(chars+size>10000&&messages.length){stopped=true;break;}
      if(size>10000)throw new Error('Single message exceeds batch limit');
      messages.push(item);chars+=size;last=m.id;
    }
    return {messages:messages.reverse(),next:done||(!stopped&&raw.length<20)?null:last??null};
  }
  async publish(channel:string,content:string){if(!/^\d{17,20}$/.test(channel)||content.length>2000)throw new Error('Invalid publish request');const r=await this.req('/channels/'+channel+'/messages',{method:'POST',body:JSON.stringify({content,allowed_mentions:{parse:[]}})});return await r.json() as {id:string};}
}
