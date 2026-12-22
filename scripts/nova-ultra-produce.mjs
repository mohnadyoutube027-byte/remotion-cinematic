import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {parseArgs} from 'node:util';
const {values:a}=parseArgs({options:{topic:{type:'string'},mode:{type:'string',default:'stickman'},lang:{type:'string',default:'ar'},seconds:{type:'string',default:'30'},script:{type:'string'},provider:{type:'string',default:'local'},model:{type:'string'},out:{type:'string',default:'out/ultra'},voice:{type:'string',default:'espeak'},'plan-only':{type:'boolean',default:false}}});
const topic=a.topic?.trim(),seconds=Number(a.seconds);
if(!topic||topic.length>500||!['stickman','nour','cinema','documentary','motion','reels','chalk','threeD'].includes(a.mode)||!['ar','en'].includes(a.lang)||!Number.isInteger(seconds)||seconds<15||seconds>120||!['local','gemini','demo'].includes(a.provider)||!['espeak','piper'].includes(a.voice))throw Error('Invalid request: topic, mode, ar/en, 15–120 seconds, valid provider and voice required');
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:32*1024*1024});if(r.error||r.status!==0)throw Error(cmd+' failed: '+(r.error?.message??r.stderr?.slice(-1500)));return r.stdout};
const probe=p=>JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',p]));
const ar=a.lang==='ar';
const dir=resolve(a.out);mkdirSync(dir,{recursive:true});const out=mkdtempSync(join(dir,'job-'));console.log('Job: '+out);
let lines,source;
if(a.script){lines=readFileSync(a.script,'utf8').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);source='user-script';}
else if(a.provider==='demo'){
 if(!/^(الصبر|patience)$/i.test(topic))throw Error('Demo supports patience only; use local or gemini for new topics');
 lines=ar?['الصبر ليس انتظارًا بلا عمل، بل استمرار بلا استعجال.','حين تتعثر، خذ نفسًا وابدأ بخطوة صغيرة.','لا تقارن طريقك بطريق الآخرين. لكل إنسان رحلته.','استمر بهدوء، وامنح نفسك فرصة جديدة.']:['Patience is not waiting without action, but continuing without rushing.','When you stumble, take a moment and start with one small step.','Do not compare your journey with someone else’s.','Keep going calmly and give yourself another chance.'];source='offline-original-demo';
}else{
 const prompt='Write an original '+a.lang+' narration for a '+seconds+' second '+a.mode+' video about '+JSON.stringify(topic)+'. Return only a JSON object {"lines":["one spoken sentence per scene"]}. Aim for 1.8 words per second, 3–20 scenes. Avoid unverified factual claims or religious quotations. No Markdown.';
 let raw;
 if(a.provider==='local'){
  const response=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:a.model??process.env.NOVA_MODEL??'qwen2.5:7b',stream:false,format:'json',prompt}),signal:AbortSignal.timeout(180000)});
  if(!response.ok)throw Error('Ollama HTTP '+response.status);raw=(await response.json()).response;
 }else{
  const key=process.env.GEMINI_API_KEY,model=a.model??process.env.NOVA_GEMINI_MODEL;
  if(!key||!model||!/^[a-zA-Z0-9._-]+$/.test(model))throw Error('Gemini requires explicit model and GEMINI_API_KEY');
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}}),signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw Error('Gemini HTTP '+response.status);raw=(await response.json()).candidates?.[0]?.content?.parts?.map(p=>p.text??'').join('');
 }
 lines=JSON.parse(raw??'{}').lines;source=a.provider+'-generated-unreviewed';
}
if(!Array.isArray(lines)||lines.length<2||lines.length>40||lines.some(s=>typeof s!=='string'||!s.trim()||s.length>250))throw Error('Need 2–40 short lines, each at most 250 characters');
const plan={topic,mode:a.mode,language:a.lang,seconds,source,lines,provider:a.provider};
writeFileSync(join(out,'plan.json'),JSON.stringify(plan,null,2));
if(a['plan-only'])process.exit(0);

if(a.mode==='chalk'&&!process.env.NOVA_TABASHEER_DIR)throw Error('Set NOVA_TABASHEER_DIR to the original extracted skill');
if(a.mode==='documentary'&&source!=='user-script')throw Error('Documentary export requires a reviewed, sourced user script');
const files=[];
for(const [i,line] of lines.entries()){
 const raw=join(out,'raw-'+i+'.wav');
 if(a.voice==='piper'){
  const model=process.env[ar?'NOVA_PIPER_AR':'NOVA_PIPER_EN'];if(!model)throw Error('Configure Piper model');
  const r=spawnSync('piper',['--model',model,'--output_file',raw],{input:line+'\n',encoding:'utf8'});if(r.status!==0)throw Error('Piper failed');
 }else run('espeak-ng',['-v',ar?'ar':'en-us','-s','145','-w',raw,'--',line]);
 const duration=Number(probe(raw).format.duration);if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid voice duration');
 files.push({raw,duration});
}
const total=files.reduce((n,x)=>n+x.duration,0),factor=total/(seconds-.5);
if(factor<.55||factor>1.85)throw Error('Script duration incompatible with target; actual speech '+total.toFixed(2)+' seconds');
let elapsed=0;const tracks=[];
for(const [i,f] of files.entries()){
 const dest=join(out,'part-'+i+'.wav');
 run('ffmpeg',['-v','error','-y','-i',f.raw,'-af','atempo='+factor+',apad=pad_dur='+(.5/files.length),'-ar','48000','-ac','1',dest]);
 const end=elapsed+Number(probe(dest).format.duration);tracks.push({caption:lines[i],start:elapsed,end,mood:i===0?'sad':i===files.length-1?'hope':'calm'});elapsed=end;
}
writeFileSync(join(out,'concat.txt'),files.map((_,i)=>"file 'part-"+i+".wav'").join('\n'));
run('ffmpeg',['-v','error','-y','-f','concat','-safe','1','-i',join(out,'concat.txt'),'-c:a','pcm_s16le',join(out,'voice.wav')]);
writeFileSync(join(out,'timeline.json'),JSON.stringify(tracks,null,2));
function stamp(t){const n=Math.round(t*1000);return [Math.floor(n/3600000),Math.floor(n/60000)%60,Math.floor(n/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(n%1000).padStart(3,'0')}
writeFileSync(join(out,'captions.srt'),tracks.map((s,i)=>(i+1)+'\n'+stamp(s.start)+' --> '+stamp(s.end)+'\n'+s.caption+'\n').join('\n'));
const props=join(out,'props.json'),raw=join(out,'visual.mp4');
const isStory=['stickman','nour'].includes(a.mode);
if(a.mode==='threeD'){
 const frames=join(out,'frames');mkdirSync(frames,{recursive:true});
 run(process.env.NOVA_BLENDER_BIN??'blender',['-b','-t','2','-P','scripts/nova-blender.py','--',join(out,'timeline.json'),frames]);
 // Copy subtitles to a controlled temporary directory for safe ffmpeg filter paths.
 const safe=mkdtempSync('/tmp/nova-3d-');
 try {
  writeFileSync(join(safe,'captions.srt'),readFileSync(join(out,'captions.srt')));
  run('ffmpeg',['-v','error','-y','-framerate','30','-start_number','1','-i',join(frames,'frame-%04d.png'),'-vf',"scale=1080:1920:flags=lanczos,subtitles="+join(safe,'captions.srt')+":force_style='FontName=Noto Sans Arabic,FontSize=20,Alignment=2,MarginV=28'",'-c:v','libx264','-pix_fmt','yuv420p',raw]);
 }finally{rmSync(safe,{recursive:true,force:true})}
}else if(a.mode==='chalk'){
 const chalk=join(out,'chalk-native.mp4');
 run('python3',['scripts/nova-chalk.py',join(out,'timeline.json'),chalk]);
 run('ffmpeg',['-v','error','-y','-i',chalk,'-vf','scale=1080:1920:flags=lanczos','-c:v','libx264','-pix_fmt','yuv420p',raw]);
}else if(isStory){
 writeFileSync(props,JSON.stringify({scenes:tracks,voiceFile:'',style:a.mode,language:a.lang}));
 run('npx',['--no-install','remotion','render','src/nova-ultra/index.tsx',a.mode==='nour'?'NovaNour':'NovaStickman',raw,'--props='+props,'--concurrency=1']);
}else{
 // Cinema accepts integer-second scenes. Use a distinct frame-exact composition for this pipeline.
 writeFileSync(props,JSON.stringify({scenes:tracks,voiceFile:'',profile:a.mode,language:a.lang,topic}));
 run('npx',['--no-install','remotion','render','src/nova-ultra/cards.tsx','NovaCards',raw,'--props='+props,'--concurrency=1']);
}
const final=join(out,'final.mp4');
run('ffmpeg',['-v','error','-y','-i',raw,'-i',join(out,'voice.wav'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','128k','-af','apad','-t',String(Math.round(elapsed*30)/30),'-movflags','+faststart',final]);
const info=probe(final),v=info.streams.find(s=>s.codec_type==='video'),audio=info.streams.find(s=>s.codec_type==='audio');
if(v?.width!==1080||v?.height!==1920||v?.codec_name!=='h264'||v?.r_frame_rate!=='30/1'||audio?.codec_name!=='aac'||Math.abs(Number(info.format.duration)-seconds)>1)throw Error('Final QA failed');
writeFileSync(join(out,'qa.json'),JSON.stringify({passed:true,info,alignment:'measured scene-level, not word-level',voice:a.voice,visualLevel:a.mode==='threeD'?'Blender mesh prototype':a.mode==='chalk'?'Tabasheer procedural prototype':'procedural prototype',source},null,2));console.log('Verified '+final);
