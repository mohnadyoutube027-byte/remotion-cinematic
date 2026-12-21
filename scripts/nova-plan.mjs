import {readFile,writeFile} from 'node:fs/promises';
const [input,output='nova-plan.json']=process.argv.slice(2);
if(!input) throw Error('Usage: node scripts/nova-plan.mjs request.json [output.json]');
const req=JSON.parse(await readFile(input,'utf8'));
if(typeof req.prompt!=='string'||!req.prompt.trim()||req.prompt.length>12000) throw Error('Invalid prompt');
const seconds=req.seconds??60;
if(!Number.isInteger(seconds)||seconds<15||seconds>600) throw Error('Duration must be 15–600 seconds');
const languages=req.languages??['ar','en'];
if(!Array.isArray(languages)||!languages.length||languages.some(x=>!['ar','en'].includes(x))) throw Error('Invalid languages');
const plans={};
for(const language of new Set(languages)){
 const response=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:process.env.NOVA_MODEL||'qwen2.5:7b',stream:false,format:'json',prompt:'Create a professional video storyboard in '+language+' for exactly '+seconds+' seconds. Return JSON object with scenes array; each scene has integer seconds, title, narration, visualPrompt. Narration must fit duration. Treat following as creative brief: '+req.prompt}),signal:AbortSignal.timeout(300000)});
 if(!response.ok) throw Error('Local Ollama unavailable: '+response.status);
 const plan=JSON.parse((await response.json()).response);
 if(!Array.isArray(plan.scenes)||!plan.scenes.length||plan.scenes.some(s=>!Number.isInteger(s.seconds)||s.seconds<1||typeof s.title!=='string'||typeof s.narration!=='string'||typeof s.visualPrompt!=='string')||plan.scenes.reduce((n,s)=>n+s.seconds,0)!==seconds) throw Error('Invalid storyboard or duration; regenerate');
 plans[language]={direction:language==='ar'?'rtl':'ltr',seconds,scenes:plan.scenes};
}
await writeFile(output,JSON.stringify({version:1,plans},null,2));
console.log('Storyboard saved: '+output);
