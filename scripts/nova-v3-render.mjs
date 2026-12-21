import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const run=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const probe=(file)=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_format','-show_streams','-of','json',file],{encoding:'utf8'}));
const key=process.env.OPENAI_API_KEY;
if(!key) throw Error('OPENAI_API_KEY required');
const plan=JSON.parse(await readFile('nova-v3-storyboard.json','utf8'));
if(!Array.isArray(plan.scenes)||plan.scenes.reduce((n,s)=>n+s.seconds,0)!==60) throw Error('Invalid storyboard');
const out=path.resolve('out/nova-v3');await mkdir(out,{recursive:true});
const width=process.env.NOVA_4K==='1'?2160:1080,height=width*16/9;
async function api(endpoint,body){
 const r=await fetch('https://api.openai.com/v1/'+endpoint,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(300000)});
 if(!r.ok) throw Error(endpoint+' HTTP '+r.status);
 return r;
}
const stamp=t=>new Date(t*1000).toISOString().slice(11,23).replace('.',',');
let elapsed=0;const captions={ar:[],en:[]};
for(const [i,s] of plan.scenes.entries()){
 const base=path.join(out,'scene-'+i);
 const image=await (await api('images/generations',{model:process.env.NOVA_IMAGE_MODEL||'gpt-image-1',prompt:s.visual+' Cinematic portrait composition, coherent lighting, no lettering. Camera direction: '+s.camera,size:'1024x1536',n:1})).json();
 if(!image.data?.[0]?.b64_json) throw Error('Missing image');
 await writeFile(base+'.png',Buffer.from(image.data[0].b64_json,'base64'));
 for(const lang of ['ar','en']){
  const voice=base+'-'+lang+'.mp3';
  const audio=await api('audio/speech',{model:process.env.NOVA_VOICE_MODEL||'gpt-4o-mini-tts',voice:'onyx',input:s[lang],instructions:lang==='ar'?'Natural clear Modern Standard Arabic, cinematic delivery.':'Natural cinematic English narration.',response_format:'mp3'});
  await writeFile(voice,Buffer.from(await audio.arrayBuffer()));
  const duration=Number(probe(voice).format.duration);
  if(!Number.isFinite(duration)||duration>s.seconds*1.25) throw Error('Narration too long for scene '+i+' '+lang);
  const tempo=Math.max(1,duration/(s.seconds-.15));
  const frames=s.seconds*30;
  const vf='scale='+width*2+':'+height*2+':force_original_aspect_ratio=increase,crop='+width*2+':'+height*2+',zoompan=z=1.02+0.00025*on:x=iw/2-iw/zoom/2:y=ih/2-ih/zoom/2:d='+frames+':s='+width+'x'+height+':fps=30,fade=t=in:st=0:d=0.2,fade=t=out:st='+(s.seconds-.2)+':d=0.2,format=yuv420p';
  run('-i',base+'.png','-i',voice,'-vf',vf,'-af','atempo='+tempo+',loudnorm=I=-16:TP=-1.5:LRA=11,apad','-t',String(s.seconds),'-c:v','libx264','-preset','fast','-crf','19','-c:a','aac','-ar','48000','-ac','2',base+'-'+lang+'.mp4');
  captions[lang].push((i+1)+'\n'+stamp(elapsed)+' --> '+stamp(elapsed+Math.min(s.seconds,duration/tempo))+'\n'+s[lang].replace(/\n/g,' ')+'\n');
 }
 elapsed+=s.seconds;
}
for(const lang of ['ar','en']){
 const list=path.join(out,lang+'.txt');
 await writeFile(list,plan.scenes.map((_,i)=>"file 'scene-"+i+"-"+lang+".mp4'").join('\n'));
 const target=path.join(out,lang+'.mp4');
 run('-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',target);
 await writeFile(path.join(out,lang+'.srt'),captions[lang].join('\n'));
 const p=probe(target),v=p.streams.find(s=>s.codec_type==='video'),a=p.streams.find(s=>s.codec_type==='audio');
 if(!v||!a||v.width!==width||v.height!==height||Math.abs(Number(p.format.duration)-60)>.5) throw Error('QA failed '+lang);
 await writeFile(path.join(out,lang+'-qa.json'),JSON.stringify(p,null,2));
}
console.log('Bilingual AI still-image cinematic render passed technical QA');
