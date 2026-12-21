import {writeFile} from 'node:fs/promises';
export function validate(plan) {
 if (!Array.isArray(plan.scenes) || plan.scenes.length < 6 || plan.scenes.length > 12) throw Error('Expected 6–12 scenes');
 let total=0;
 for(const s of plan.scenes){
  if(!Number.isInteger(s.seconds)||s.seconds<3||s.seconds>12) throw Error('Invalid scene duration');
  for(const k of ['visual','camera','ar','en']) if(typeof s[k]!=='string'||!s[k].trim()) throw Error('Missing '+k);
  total+=s.seconds;
 }
 if(total!==60) throw Error('Expected exactly 60 seconds');
 return plan;
}
if(process.argv[2]==='--self-test'){
 const scene={seconds:10,visual:'A landscape',camera:'Slow dolly',ar:'مشهد طبيعي',en:'A landscape'};
 validate({scenes:Array.from({length:6},()=>({...scene}))});
 try {validate({scenes:[]}); throw Error('accepted invalid plan')} catch(e){if(e.message==='accepted invalid plan') throw e;}
 console.log('Storyboard validation passed');
} else {
 const topic=process.argv.slice(2).join(' ').trim();
 if(!topic) throw Error('Supply a video topic');
 const key=process.env.OPENAI_API_KEY;
 if(!key) throw Error('OPENAI_API_KEY required; no simulated AI output');
 const response=await fetch('https://api.openai.com/v1/chat/completions',{
 method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
 body:JSON.stringify({model:process.env.NOVA_TEXT_MODEL||'gpt-4.1-mini',response_format:{type:'json_object'},messages:[{role:'system',content:'Create a cinematic vertical 60-second storyboard. Return JSON object with scenes array, 6 to 12 scenes, each containing integer seconds (3 to 12), visual (English image prompt), camera (English camera movement), ar (natural Arabic narration), en (English narration). Durations must total exactly 60. Narration must fit each scene. Avoid text in visuals.'},{role:'user',content:topic}]})
 });
 if(!response.ok) throw Error('Storyboard provider HTTP '+response.status);
 const data=await response.json();
 const plan=validate(JSON.parse(data.choices[0].message.content));
 await writeFile('nova-v3-storyboard.json',JSON.stringify(plan,null,2));
 console.log('Storyboard saved');
}
