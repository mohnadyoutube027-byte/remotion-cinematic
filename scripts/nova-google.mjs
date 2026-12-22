import {readFile,writeFile,mkdir,mkdtemp,rm,access} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const endpoint='https://generativelanguage.googleapis.com/v1beta/interactions';
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',maxBuffer:16*1024*1024});
const ff=(...args)=>run('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y',...args]);
export const probe=f=>JSON.parse(run('ffprobe',['-v','error','-show_format','-show_streams','-of','json',f]));
const formats={'1080p':[1080,1920],'4k':[2160,3840],'720p':[720,1280]};
const text=(v)=>typeof v==='string'&&v.trim().length>0;
export function validate(plan){
 if(!plan||!Array.isArray(plan.scenes)||plan.scenes.length<1||plan.scenes.length>12)throw Error('Expected 1–12 scenes');
 for(const s of plan.scenes){
  if(!s||!Number.isInteger(s.seconds)||s.seconds<3||s.seconds>15||!text(s.visual)||!text(s.camera)||!text(s.ar)||!text(s.en))throw Error('Invalid storyboard scene');
 }
 if(plan.scenes.reduce((n,s)=>n+s.seconds,0)!==60)throw Error('Storyboard must total 60 seconds');
 return plan;
}
export function prompt(s,lang='ar'){
 return [s.visual,'Camera: '+s.camera,'Vertical 9:16. Target '+s.seconds+' seconds. Consistent product design across scenes. Avoid fabricated interface details and unsupported claims. Narration in '+(lang==='ar'?'Modern Standard Arabic':'English')+': '+s[lang],'Clean cinematic sound, no random text.'].join('\n');
}
export function outputParts(data,type){
 if(data?.status!=='completed')throw Error('Google interaction did not complete: '+String(data?.status));
 return (data.steps??[]).filter(s=>s.type==='model_output').flatMap(s=>s.content??[]).filter(p=>p.type===type);
}
async function google(body){
 if(process.env.NOVA_ALLOW_PAID_GOOGLE!=='1')throw Error('Set NOVA_ALLOW_PAID_GOOGLE=1 only after reviewing independent API billing.');
 const key=process.env.GEMINI_API_KEY;
 if(!key)throw Error('GEMINI_API_KEY required; Google Flow credits are not API credits.');
 const res=await fetch(endpoint,{method:'POST',headers:{'x-goog-api-key':key,'Content-Type':'application/json','Api-Revision':'2026-05-20'},body:JSON.stringify(body),signal:AbortSignal.timeout(600000),redirect:'error'});
 if(!res.ok)throw Error('Google API HTTP '+res.status);
 return res.json();
}
async function fresh(file,data){await writeFile(file,data,{flag:'wx'});}
async function storyboard(topic,out){
 if(!text(topic))throw Error('Supply topic');
 const response=await google({model:process.env.NOVA_GOOGLE_TEXT_MODEL||'gemini-helium',input:'Return ONLY JSON, no markdown. Create a 60-second vertical video storyboard as {"scenes":[{"seconds":8,"visual":"English description","camera":"English camera direction","ar":"Arabic narration","en":"English narration"}]}. Use 4–12 scenes, integer seconds 3–15 summing to 60. Narration must fit the duration, no unsupported marketing claims. Topic: '+topic});
 const raw=outputParts(response,'text').map(p=>p.text).join('').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
 await fresh(out,JSON.stringify(validate(JSON.parse(raw)),null,2));
}
async function exportPrompts(file,out,lang){
 if(!['ar','en'].includes(lang))throw Error('Language must be ar or en');
 const plan=validate(JSON.parse(await readFile(file,'utf8')));
 await fresh(out,plan.scenes.map((s,i)=>'SCENE '+String(i+1).padStart(2,'0')+'\n'+prompt(s,lang)).join('\n\n'));
}
async function generateClip(file,index,out,lang){
 if(!['ar','en'].includes(lang))throw Error('Language must be ar or en');
 const plan=validate(JSON.parse(await readFile(file,'utf8')));
 const scene=plan.scenes[Number(index)-1];
 if(!scene||!Number.isInteger(Number(index)))throw Error('Invalid scene number');
 try{await access(out);throw Error('Output already exists')}catch(e){if(e.code!=='ENOENT')throw e;}
 const data=await google({model:'gemini-omni-1.2-flash',input:prompt(scene,lang),response_format:{type:'video',aspect_ratio:'9:16'}});
 const video=outputParts(data,'video').find(p=>p.mime_type==='video/mp4'&&text(p.data));
 if(!video)throw Error('No MP4 data in response; no fake video created');
 const dir=await mkdtemp(path.join(tmpdir(),'nova-google-'));
 try{
  const candidate=path.join(dir,'clip.mp4');await writeFile(candidate,Buffer.from(video.data,'base64'));
  const info=probe(candidate);if(!info.streams.some(s=>s.codec_type==='video'))throw Error('Invalid generated video');
  await fresh(out,await readFile(candidate));
 }finally{await rm(dir,{recursive:true,force:true});}
}
export async function montage(files,out,quality='1080p',voice=null){
 if(!formats[quality]||!Array.isArray(files)||files.length<1||files.length>24)throw Error('Expected 1–24 local clips and 720p/1080p/4k');
 const target=path.resolve(out);
 if(!target.toLowerCase().endsWith('.mp4'))throw Error('Output must end with .mp4');
 for(const f of [...files,...(voice?[voice]:[])]){
  if(/^[a-z][a-z0-9+.-]*:\/\//i.test(f)||path.resolve(f)===target)throw Error('Use local input files, not URLs or the output');
 }
 try{await access(target);throw Error('Output already exists')}catch(e){if(e.code!=='ENOENT')throw e;}
 const [w,h]=formats[quality],dir=await mkdtemp(path.join(tmpdir(),'nova-flow-'));
 try{
  let seconds=0;
  for(const [i,f] of files.entries()){
   const source=path.resolve(f),p=probe(source),v=p.streams.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic),a=p.streams.some(s=>s.codec_type==='audio');
   const d=Number(v?.duration??p.format.duration);
   if(!v||!Number.isFinite(d)||d<=0||d>120)throw Error('Invalid or over-120s clip '+i);
   seconds+=d;if(seconds>600)throw Error('Maximum montage length 600 seconds');
   const vf='scale='+w+':'+h+':force_original_aspect_ratio=decrease:force_divisible_by=2,pad='+w+':'+h+':(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=30,format=yuv420p';
   ff('-i',source,...(a?[]:['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']),'-map','0:v:0','-map',a?'0:a:0':'1:a:0','-vf',vf,'-af','apad','-t',String(d),'-c:v','libx264','-preset','fast','-crf','20','-c:a','aac','-ar','48000','-ac','2',path.join(dir,i+'.mp4'));
  }
  const list=path.join(dir,'concat.txt');await writeFile(list,files.map((_,i)=>"file '"+i+".mp4'").join('\n'));
  const combined=path.join(dir,'combined.mp4');
  ff('-f','concat','-safe','1','-i',list,'-c','copy','-movflags','+faststart',combined);
  let candidate=combined;
  if(voice){
   candidate=path.join(dir,'narrated.mp4');
   ff('-i',combined,'-i',path.resolve(voice),'-map','0:v:0','-map','1:a:0','-af','apad','-t',String(seconds),'-c:v','copy','-c:a','aac','-ar','48000','-ac','2','-movflags','+faststart',candidate);
  }
  const qa=probe(candidate),v=qa.streams.find(s=>s.codec_type==='video'),a=qa.streams.find(s=>s.codec_type==='audio');
  if(v?.width!==w||v?.height!==h||!a||Math.abs(Number(qa.format.duration)-seconds)>Math.max(.5,files.length*.08))throw Error('Montage technical QA failed');
  await mkdir(path.dirname(target),{recursive:true});
  await fresh(target,await readFile(candidate));
  return {width:w,height:h,duration:Number(qa.format.duration),audio:true,clips:files.length,source:'local imports',voiceReplaced:!!voice};
 }finally{await rm(dir,{recursive:true,force:true});}
}
async function main(){
 const [cmd,...args]=process.argv.slice(2);
 if(cmd==='plan'&&args.length===2)await storyboard(...args);
 else if(cmd==='prompts'&&args.length===3)await exportPrompts(...args);
 else if(cmd==='clip'&&args.length===4)await generateClip(...args);
 else if(cmd==='montage'&&args.length>=1){
  const configPath=path.resolve(args[0]),base=path.dirname(configPath),c=JSON.parse(await readFile(configPath,'utf8'));
  if(!Array.isArray(c.clips)||!text(c.output)||c.clips.some(f=>!text(f)||/^[a-z][a-z0-9+.-]*:\/\//i.test(f))||(c.voice!=null&&(!text(c.voice)||/^[a-z][a-z0-9+.-]*:\/\//i.test(c.voice))))throw Error('Invalid manifest');
  const result=await montage(c.clips.map(f=>path.resolve(base,f)),path.resolve(base,c.output),c.quality??'1080p',c.voice?path.resolve(base,c.voice):null);console.log(JSON.stringify(result));
 }else throw Error('Usage: plan TOPIC OUT.json | prompts PLAN.json OUT.txt ar|en | clip PLAN.json INDEX OUT.mp4 ar|en | montage MANIFEST.json');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
