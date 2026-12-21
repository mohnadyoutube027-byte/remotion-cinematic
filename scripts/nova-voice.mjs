import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve,join} from 'node:path';
const [input='nova-plan.json',output='out/nova-voice']=process.argv.slice(2);
const {plans}=JSON.parse(await readFile(input,'utf8'));
function run(cmd,args,stdin=''){return new Promise((ok,fail)=>{const p=spawn(cmd,args,{stdio:['pipe','pipe','pipe']});let out='',err='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',fail);p.stdin.on('error',()=>{});p.on('close',c=>c===0?ok(out):fail(Error(cmd+' failed: '+err)));p.stdin.end(stdin)})}
function stamp(s){const ms=Math.round(s*1000);return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+','+String(ms%1000).padStart(3,'0')}
for(const [lang,plan] of Object.entries(plans)){
 if(!['ar','en'].includes(lang))throw Error('Unsupported language');
 const model=process.env[lang==='ar'?'NOVA_PIPER_AR':'NOVA_PIPER_EN'];
 if(!model)throw Error('Set Piper model path for '+lang);
 const dir=resolve(output,lang);await mkdir(dir,{recursive:true});
 let cursor=0;const cues=[],manifest=[];
 for(const [i,scene] of plan.scenes.entries()){
  if(!Number.isInteger(scene.seconds)||scene.seconds<1||typeof scene.narration!=='string'||!scene.narration.trim())throw Error('Invalid scene');
  const raw=join(dir,'raw-'+i+'.wav'),wav=join(dir,'scene-'+i+'.wav');
  await run('piper',['--model',model,'--output_file',raw],scene.narration.replace(/\n/g,' '));
  const duration=Number(await run('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',raw]));
  if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid narration duration');
  if(duration>scene.seconds*1.25)throw Error('Narration too long in '+lang+' scene '+i+'; shorten script');
  const speed=Math.max(1,duration/scene.seconds);
  await run('ffmpeg',['-y','-i',raw,'-af','atempo='+speed+',apad','-t',String(scene.seconds),'-ar','48000','-ac','1',wav]);
  cues.push((i+1)+'\n'+stamp(cursor)+' --> '+stamp(cursor+Math.min(scene.seconds,duration/speed))+'\n'+scene.narration.replace(/\r?\n/g,' ')+'\n');
  manifest.push({scene:i,seconds:scene.seconds,audio:'scene-'+i+'.wav'});
  cursor+=scene.seconds;
 }
 if(cursor!==plan.seconds)throw Error('Duration mismatch');
 await writeFile(join(dir,'subtitles.srt'),cues.join('\n'));
 await writeFile(join(dir,'manifest.json'),JSON.stringify({language:lang,seconds:cursor,scenes:manifest},null,2));
}
