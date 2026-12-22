// Read-only model listing. Never generate content or print credentials.
const key=process.env.GEMINI_API_KEY;
if(!key?.trim()){console.error('GEMINI_API_KEY missing in Actions secrets');process.exit(1);}
let page;let count=0;const video=new Set();
try{
 for(let i=0;i<20;i++){
  const url=new URL('https://generativelanguage.googleapis.com/v1beta/models');
  url.searchParams.set('pageSize','100');
  if(page)url.searchParams.set('pageToken',page);
  const r=await fetch(url,{headers:{'x-goog-api-key':key},redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!r.ok){console.error('Google model listing HTTP '+r.status+'; check key restrictions, project and API enablement.');process.exit(1);}
  const result=await r.json();
  if(!Array.isArray(result.models))throw Error('Invalid model listing');
  count+=result.models.length;
  for(const m of result.models){if(typeof m.name==='string'&&/^models\/[a-z0-9._-]+$/i.test(m.name)&&/veo|omni/i.test(m.name))video.add(m.name);}
  page=result.nextPageToken;if(!page)break;
 }
 console.log('Gemini API model listing succeeded. Models listed: '+count);
 console.log('Video-related names found: '+([...video].join(', ')||'none in this listing'));
 console.log('This read-only check does not establish video generation entitlement, billing or Flow account access.');
}catch{console.error('Google connection or response failed; no credentials logged.');process.exit(1);}
