const idPattern=/^\d{17,20}$/;
export function topicSql(input){
 const guild=input.guild.trim(), output=input.output.trim(), channels=[...new Set(input.channels.split(/[\s,]+/).filter(Boolean))];
 if(!idPattern.test(guild)||!idPattern.test(output)||!channels.length||channels.some(x=>!idPattern.test(x)))throw Error('Enter valid 17–20 digit Discord server and channel IDs.');
 if(channels.includes(output))throw Error('The output channel must be separate from all source channels.');
 const name=input.name.trim(),subject=input.subject.trim();
 if(!name||!subject||name.length>120||subject.length>2000||input.include.length>1500||input.exclude.length>1500)throw Error('Enter a report name and subject within the field limits.');
 if([name,subject,input.include,input.exclude].some(x=>x.includes('\0')))throw Error('Null characters are not allowed.');
 const lines=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const quote=s=>"'"+s.replace(/'/g,"''")+"'";
 const values=['example',guild,name,subject,JSON.stringify(lines(input.include)),JSON.stringify(lines(input.exclude)),JSON.stringify(channels),output].map(quote).join(',');
 return 'INSERT INTO topics(id,guild_id,name,subject,include_json,exclude_json,channels_json,output_channel,enabled)\nVALUES('+values+',0)\nON CONFLICT(id) DO UPDATE SET guild_id=excluded.guild_id,name=excluded.name,subject=excluded.subject,include_json=excluded.include_json,exclude_json=excluded.exclude_json,channels_json=excluded.channels_json,output_channel=excluded.output_channel,enabled=0;\n';
}
export function databaseCommands(value){
 const id=value.trim().toLowerCase();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))throw Error('Enter a valid D1 database UUID.');
 return 'sed -i "s/REPLACE_WITH_D1_DATABASE_ID/'+id+'/g" wrangler.toml\n'+
 'grep -F \'database_id = "'+id+'"\' wrangler.toml && npx wrangler d1 migrations apply winn-bot --local && npx wrangler d1 migrations apply winn-bot --remote\n'+
 'git diff -- wrangler.toml\n'+
 '# After verifying migrations succeeded and the diff is correct:\n'+
 'git add wrangler.toml\ngit commit -m "Configure D1 binding"\ngit push origin main';
}
