import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdir,copyFile,mkdtemp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
const [request,output='out/nova']=process.argv.slice(2);
if(!request)throw Error('Usage: node scripts/nova-produce.mjs request.json [output]');
const dir=resolve(output);await mkdir(dir,{recursive:true});
await mkdir(resolve('public'),{recursive:true});
const assets=await mkdtemp(resolve('public','nova-job-'));
function run(cmd,args){return new Promise((ok,fail)=>{const p=spawn(cmd,args,{stdio:['ignore','pipe','inherit']});let out='';p.stdout.on('data',x=>{out+=x;process.stdout.write(x)});p.on('error',fail);p.on('close',c=>c===0?ok(out):fail(Error(cmd+' exit '+c)))})}
const planPath=join(dir,'plan.json');
await run(process.execPath,['scripts/nova-plan.mjs',request,planPath]);
await run(process.execPath,['scripts/nova-voice.mjs',planPath,join(dir,'voice')]);
const {plans}=JSON.parse(await readFile(planPath,'utf8'));
const workflow=process.env.NOVA_COMFY_WORKFLOW;
if(workflow) await run(process.execPath,['scripts/nova-images.mjs',planPath,workflow,assets]);
const results=[];
for(const [language,plan] of Object.entries(plans)){
 const scenes=[];
 for(const [i,scene] of plan.scenes.entries()){
  const name=language+'-'+i+'.wav';
  await copyFile(join(dir,'voice',language,'scene-'+i+'.wav'),join(assets,name));
  scenes.push({seconds:scene.seconds,title:scene.title,narration:scene.narration,visualPrompt:scene.visualPrompt,image:workflow?assets.split(/[\\/]/).pop()+'/'+language+'-'+i+'.png':undefined,audio:assets.split(/[\\/]/).pop()+'/'+name});
 }
 const props=join(dir,language+'.json'),video=join(dir,language+'.mp4');
 await writeFile(props,JSON.stringify({language,scenes}));
 await run('npx',['--no-install','remotion','render','src/nova-cinema.tsx','NovaCinema',video,'--props='+props,'--concurrency=1']);
 const probe=JSON.parse(await run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',video]));
 if(Math.abs(Number(probe.format.duration)-plan.seconds)>0.2||!probe.streams.some(s=>s.codec_type==='audio')||!probe.streams.some(s=>s.codec_type==='video'&&s.width===1080&&s.height===1920))throw Error('Output validation failed: '+language);
 results.push({language,video,seconds:plan.seconds});
}
await writeFile(join(dir,'results.json'),JSON.stringify(results,null,2));
