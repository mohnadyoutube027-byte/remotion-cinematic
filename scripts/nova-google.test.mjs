import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {validate,prompt,outputParts,montage,probe} from './nova-google.mjs';
const scene={seconds:10,visual:'Phone',camera:'Dolly',ar:'نوفا',en:'Nova'};
test('storyboard and API parsing',()=>{
 const plan={scenes:Array.from({length:6},()=>({...scene}))};
 assert.equal(validate(plan),plan);assert.throws(()=>validate({scenes:[scene]}));
 assert.match(prompt(scene),/9:16/);assert.match(prompt(scene,'en'),/English/);
 assert.deepEqual(outputParts({status:'completed',steps:[{type:'model_output',content:[{type:'video',data:'abc'}]}]},'video'),[{type:'video',data:'abc'}]);
 assert.throws(()=>outputParts({status:'failed'},'video'));
});
test('mixed aspect and audio montage, no network',async()=>{
 const d=await mkdtemp(path.join(tmpdir(),'nova-test-'));
 const f=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args]);
 try{
  const a=path.join(d,'a.mp4'),b=path.join(d,'b.mp4'),o=path.join(d,'o.mp4'),voice=path.join(d,'voice.wav');
  f('-f','lavfi','-i','color=c=green:s=320x180:r=30:d=1','-c:v','libx264','-pix_fmt','yuv420p',a);
  f('-f','lavfi','-i','color=c=blue:s=180x320:r=30:d=1','-f','lavfi','-i','sine=frequency=400:duration=1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',b);
  const qa=await montage([a,b],o,'720p');assert.equal(qa.width,720);assert.ok(Math.abs(qa.duration-2)<.5);assert.equal(qa.audio,true);
  await assert.rejects(montage([a],o,'720p'));
  f('-f','lavfi','-i','sine=frequency=600:duration=1','-c:a','pcm_s16le',voice);
  const q2=await montage([a,b],path.join(d,'voiced.mp4'),'720p',voice);assert.equal(q2.voiceReplaced,true);assert.ok(Math.abs(q2.duration-2)<.5);
  await assert.rejects(montage(['https://example.com/a.mp4'],path.join(d,'bad.mp4')));
 }finally{await rm(d,{recursive:true,force:true});}
});
