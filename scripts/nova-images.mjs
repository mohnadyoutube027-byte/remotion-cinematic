import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const [planPath,workflowPath,output='public/nova-images']=process.argv.slice(2);
if(!planPath||!workflowPath)throw Error('Usage: node scripts/nova-images.mjs plan.json comfy-api-workflow.json [output]');
const {plans}=JSON.parse(await readFile(planPath,'utf8'));
const template=await readFile(workflowPath,'utf8');
if(!template.includes('__NOVA_PROMPT__'))throw Error('Workflow must contain __NOVA_PROMPT__ in positive text input');
const base='http://127.0.0.1:8188';
async function api(path,options){const r=await fetch(base+path,{...options,signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('ComfyUI HTTP '+r.status);return r}
await mkdir(output,{recursive:true});
const manifest={};
for(const [lang,plan] of Object.entries(plans)){
 if(!['ar','en'].includes(lang))throw Error('Invalid language');
 manifest[lang]=[];
 for(const [i,scene] of plan.scenes.entries()){
  const prompt=JSON.parse(template.replaceAll('__NOVA_PROMPT__',()=>JSON.stringify(scene.visualPrompt).slice(1,-1)));
  const job=await (await api('/prompt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})})).json();
  if(!job.prompt_id)throw Error('No ComfyUI job ID');
  let file;
  for(let n=0;n<300;n++){
   const history=await (await api('/history/'+encodeURIComponent(job.prompt_id))).json();
   const entry=history[job.prompt_id];
   if(entry?.status?.status_str==='error')throw Error('ComfyUI generation failed');
   file=Object.values(entry?.outputs??{}).flatMap(x=>x.images??[])[0];
   if(file)break;
   await new Promise(r=>setTimeout(r,2000));
  }
  if(!file)throw Error('Image generation timeout');
  const bytes=Buffer.from(await (await api('/view?'+new URLSearchParams({filename:file.filename,subfolder:file.subfolder??'',type:file.type??'output'}))).arrayBuffer());
  if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Workflow must output PNG');
  const name=lang+'-'+i+'.png';await writeFile(join(output,name),bytes);manifest[lang].push(name);
 }
}
await writeFile(join(output,'manifest.json'),JSON.stringify(manifest,null,2));
