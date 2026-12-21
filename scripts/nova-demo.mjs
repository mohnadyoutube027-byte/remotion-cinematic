import {spawn} from 'node:child_process';
import {mkdir,writeFile,mkdtemp} from 'node:fs/promises';
import {resolve,basename,join} from 'node:path';
const out=resolve('out/nova-demo');await mkdir(out,{recursive:true});await mkdir('public',{recursive:true});
const assets=await mkdtemp(resolve('public','nova-demo-'));
function run(cmd,args){return new Promise((ok,fail)=>{const p=spawn(cmd,args,{stdio:['ignore','pipe','inherit']});let data='';p.stdout.on('data',x=>data+=x);p.on('error',fail);p.on('close',c=>c===0?ok(data):fail(Error(cmd+' exit '+c)))})}
const scripts={ar:[['بداية جديدة','الذكاء الاصطناعي يفتح آفاقا جديدة للإبداع.'],['الفكرة','كل مشروع عظيم يبدأ بفكرة بسيطة.'],['الخيال','نحول الأفكار إلى مشاهد وقصص مرئية.'],['الصوت','الصوت يضيف الحياة إلى كل قصة.'],['التقنية','نجمع التقنية والفن في تجربة واحدة.'],['المستقبل','نوفا سينما، مساحة جديدة للإبداع.']],en:[['A new beginning','Artificial intelligence opens new creative horizons.'],['The idea','Every great project begins with a simple idea.'],['Imagination','We turn ideas into visual stories.'],['Sound','Sound brings every story to life.'],['Technology','Technology and art meet in one experience.'],['The future','NOVA Cinema, a new space for creativity.']]};
for(const [language,lines] of Object.entries(scripts)){
 const scenes=[];
 for(const [i,[title,narration]] of lines.entries()){
  const raw=join(assets,language+i+'-raw.wav'),audio=language+i+'.wav';
  await run('espeak-ng',['-v',language,'-s','145','-w',raw,narration]);
  await run('ffmpeg',['-y','-i',raw,'-f','lavfi','-i','sine=frequency=110:sample_rate=48000:duration=10','-filter_complex','[0:a]aresample=48000,apad,atrim=duration=10[v];[1:a]volume=0.035,afade=t=in:d=1,afade=t=out:st=9:d=1[m];[v][m]amix=inputs=2:duration=shortest:normalize=0','-t','10','-ac','1',join(assets,audio)]);
  scenes.push({seconds:10,title,narration,visualPrompt:'',audio:basename(assets)+'/'+audio});
 }
 const props=join(out,language+'.json'),video=join(out,language+'.mp4');
 await writeFile(props,JSON.stringify({language,scenes}));
 await run('npx',['--no-install','remotion','render','src/nova-cinema.tsx','NovaCinema',video,'--props='+props,'--concurrency=2']);
 const p=JSON.parse(await run('ffprobe',['-v','error','-show_format','-show_streams','-of','json',video]));
 if(Math.abs(Number(p.format.duration)-60)>0.2||!p.streams.some(s=>s.codec_type==='audio')||!p.streams.some(s=>s.codec_type==='video'&&s.width===1080&&s.height===1920))throw Error('Invalid demo '+language);
}
