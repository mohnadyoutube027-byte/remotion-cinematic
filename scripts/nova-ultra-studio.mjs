import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync,existsSync,createReadStream,readdirSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
const root=resolve('out/ultra-studio');mkdirSync(root,{recursive:true});
const token=randomUUID();const jobs=new Map();let active=false;
const modes=['stickman','nour','chalk','documentary','motion','reels','cinema','threeD'];
const page=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NOVA VIDEO STUDIO ULTRA</title><style>
*{box-sizing:border-box}body{margin:0;background:#0d1420;color:#edf1f5;font-family:Tahoma,Arial,sans-serif}main{max-width:850px;margin:auto;padding:32px 20px}h1{font-size:26px;color:#e2bf80}small{color:#aab6c8}form,section{background:#151f2e;border:1px solid #344051;border-radius:18px;padding:22px;margin:20px 0}label{display:block;margin:12px 0 6px}input,select,textarea,button{width:100%;padding:12px;background:#0d1420;color:#fff;border:1px solid #465469;border-radius:10px;font:inherit}button{background:#e2bf80;color:#111827;font-weight:bold;cursor:pointer;margin-top:20px}button:disabled{opacity:.5}pre{direction:ltr;text-align:left;white-space:pre-wrap;max-height:260px;overflow:auto;font-size:12px}a{color:#e2bf80}video{width:100%;max-height:520px;margin-top:12px}p{line-height:1.7}
</style><main><small>NOVA / ULTRA — LOCAL PRODUCTION</small><h1>استوديو إنتاج الفيديو</h1><p>اكتب فكرتك، اختر الأسلوب والمحرك ثم أنشئ الفيديو. الإنتاج المحلي هو الافتراضي، وGemini خيار صريح قد يستهلك رصيداً.</p><form id="form"><label>فكرة الفيديو</label><input id="topic" required maxlength="500" value="الصبر"><label>الأسلوب</label><select id="mode"><option value="stickman">القصص النفسية — Stickman</option><option value="nour">نور</option><option value="chalk">طباشير (يتطلب المهارة الأصلية)</option><option value="documentary">وثائقي (نص مراجع إلزامي)</option><option value="motion">موشن جرافيك</option><option value="reels">ريلز</option><option value="cinema">سينما — قالب أولي</option><option value="threeD">Blender ثلاثي الأبعاد (يتطلب Blender)</option></select><label>اللغة</label><select id="lang"><option value="ar">العربية</option><option value="en">English</option></select><label>المدة بالثواني</label><select id="seconds"><option>15</option><option selected>30</option><option>45</option><option>60</option><option>90</option><option>120</option></select><label>محرك السيناريو</label><select id="provider"><option value="local">Ollama محلي</option><option value="demo">اختبار ثابت — الصبر فقط</option><option value="gemini">Gemini — موافقة على استخدام الرصيد</option></select><label>محرك الصوت</label><select id="voice"><option value="espeak">eSpeak NG — تجريبي</option><option value="piper">Piper — نموذج محلي</option></select><label>نص اختياري — جملة في كل سطر</label><textarea id="script" rows="4" maxlength="10000"></textarea><button id="start">إنشاء الفيديو</button></form><section aria-live="polite"><strong id="status">لم يبدأ الإنتاج</strong><pre id="log"></pre><div id="result"></div></section></main><script>
const q=id=>document.getElementById(id);let timer;
q('form').onsubmit=async e=>{e.preventDefault();q('start').disabled=true;q('result').replaceChildren();q('status').textContent='بدء الإنتاج';try{
const data=Object.fromEntries(['topic','mode','lang','seconds','provider','voice','script'].map(id=>[id,q(id).value]));const r=await fetch('/jobs',{method:'POST',headers:{'Content-Type':'application/json','X-Nova-Token':'${token}'},body:JSON.stringify(data)});const job=await r.json();if(!r.ok)throw Error(job.error);const poll=async()=>{try{const s=await(await fetch('/jobs/'+job.id)).json();q('status').textContent=s.status;q('log').textContent=s.log;if(s.status==='completed'){const v=document.createElement('video');v.controls=true;v.src='/jobs/'+job.id+'/video';const a=document.createElement('a');a.href=v.src;a.download='nova.mp4';a.textContent='تنزيل الفيديو MP4';q('result').replaceChildren(v,a);}if(s.status==='running')timer=setTimeout(poll,1200);else q('start').disabled=false;}catch(err){q('status').textContent=err.message;q('start').disabled=false}};await poll();
}catch(err){q('status').textContent=err.message;q('start').disabled=false}};
</script></html>`;
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(page);}
 if(req.method==='POST'&&url.pathname==='/jobs'){
  if(req.headers['x-nova-token']!==token||!req.headers['content-type']?.startsWith('application/json'))return send(res,403,{error:'Forbidden'});
  if(active)return send(res,409,{error:'Another production job is running'});
  let body='';try{for await(const chunk of req){body+=chunk;if(body.length>30000)throw Error('Request too large');}
  const a=JSON.parse(body);if(typeof a.topic!=='string'||!a.topic.trim()||a.topic.length>500||!modes.includes(a.mode)||!['ar','en'].includes(a.lang)||!['local','demo','gemini'].includes(a.provider)||!['espeak','piper'].includes(a.voice)||![15,30,45,60,90,120].includes(Number(a.seconds))||typeof a.script!=='string'||a.script.length>10000)throw Error('Invalid request');
  if(active)return send(res,409,{error:'Another production job is running'});
  const id=randomUUID(),dir=join(root,id);mkdirSync(dir);const args=['scripts/nova-ultra-produce.mjs','--topic',a.topic,'--mode',a.mode,'--lang',a.lang,'--seconds',String(a.seconds),'--provider',a.provider,'--voice',a.voice,'--out',dir];if(a.script.trim()){const p=join(dir,'script.txt');writeFileSync(p,a.script);args.push('--script',p);}
  const job={id,status:'running',log:'',dir};jobs.set(id,job);active=true;
  const p=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});const log=x=>{job.log=(job.log+x.toString()).slice(-12000)};p.stdout.on('data',log);p.stderr.on('data',log);
  p.on('error',e=>{job.status='failed';log(e.message);active=false;});
  p.on('close',code=>{const sub=readdirSync(dir).find(x=>x.startsWith('job-'));job.file=sub?join(dir,sub,'final.mp4'):null;job.status=code===0&&job.file&&existsSync(job.file)?'completed':'failed';active=false;});
  return send(res,202,{id});
  }catch(err){return send(res,400,{error:String(err.message)});}
 }
 const m=url.pathname.match(/^\/jobs\/([a-f0-9-]+)(\/video)?$/);
 if(req.method==='GET'&&m){const job=jobs.get(m[1]);if(!job)return send(res,404,{error:'Unknown job'});if(m[2]){if(job.status!=='completed')return send(res,409,{error:'Video not ready'});res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':statSync(job.file).size});return createReadStream(job.file).pipe(res);}return send(res,200,{id:job.id,status:job.status,log:job.log});}
 send(res,404,{error:'Not found'});
}).listen(4177,'127.0.0.1',()=>console.log('NOVA Ultra Studio http://127.0.0.1:4177'));
