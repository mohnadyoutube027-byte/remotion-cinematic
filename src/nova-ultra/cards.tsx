import React from "react";
import {AbsoluteFill,Composition,interpolate,registerRoot,useCurrentFrame,useVideoConfig} from "remotion";
type Scene={caption:string;start:number;end:number;mood:string};
type Props={scenes:Scene[];profile:"cinema"|"documentary"|"motion"|"reels";language:"ar"|"en";topic:string};
const palettes={cinema:["#061d1a","#d8bd86"],documentary:["#17212b","#e6c38b"],motion:["#10152d","#8be0d4"],reels:["#21182b","#f3ad82"]};
const Cards:React.FC<Props>=({scenes,profile,language,topic})=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig(),time=frame/fps;
 const i=Math.max(0,scenes.findIndex(s=>time>=s.start&&time<s.end));
 const s=scenes[i];if(!s)return null;
 const [bg,accent]=palettes[profile];const p=Math.max(0,Math.min(1,(time-s.start)/(s.end-s.start)));
 const enter=interpolate(p,[0,.14],[0,1],{extrapolateRight:"clamp"}),angle=time*12;
 return <AbsoluteFill style={{background:bg,color:"#fff",fontFamily:"Noto Sans Arabic, Arial, sans-serif",overflow:"hidden",direction:language==="ar"?"rtl":"ltr"}}>
 <svg viewBox="0 0 1080 1920" style={{position:"absolute",width:"100%",height:"100%"}}>
 <defs><radialGradient id="light"><stop stopColor={accent} stopOpacity=".28"/><stop offset="1" stopColor={bg} stopOpacity="0"/></radialGradient></defs>
 <circle cx="540" cy="850" r="550" fill="url(#light)"/>
 {profile==="documentary"?<g stroke={accent} opacity=".45" fill="none" strokeWidth="3"><circle cx="540" cy="790" r="270"/>{[.3,.6,.9].map(k=><ellipse key={k} cx="540" cy="790" rx={270*k} ry="270"/>)}{[-130,0,130].map(y=><ellipse key={y} cx="540" cy={790+y} rx={Math.sqrt(270*270-y*y)} ry="30"/>)}<path d="M270 790 H810"/></g>:profile==="motion"?<g fill={accent}>{[.4,.7,1,.6].map((v,k)=><rect key={k} x={230+k*165} y={1040-390*v*enter} width="100" height={390*v*enter} rx="32" opacity={.4+k*.15}/>)}</g>:<g transform={`rotate(${angle} 540 800)`} stroke={accent} fill="none"><rect x="310" y="570" width="460" height="460" rx="100" strokeWidth="4" opacity=".35"/><rect x="365" y="625" width="350" height="350" rx="70" strokeWidth="7" opacity=".7"/><circle cx="540" cy="800" r={95+15*Math.sin(time*2)} strokeWidth="4"/></g>}
 </svg>
 <div style={{position:"absolute",top:170,left:80,right:80,color:accent,fontSize:38,fontWeight:700,textAlign:"center"}}>{topic}</div>
 <div style={{position:"absolute",left:95,right:95,bottom:365,textAlign:"center",fontSize:62,lineHeight:1.45,fontWeight:700,opacity:enter,transform:`translateY(${(1-enter)*35}px)`}}>{s.caption}</div>
 <div style={{position:"absolute",left:95,right:95,bottom:235,height:6,background:"#ffffff22",borderRadius:3}}><div style={{height:6,width:`${(i+p)/scenes.length*100}%`,background:accent}}/></div>
 <div style={{position:"absolute",bottom:130,left:80,right:80,textAlign:"center",color:accent,fontSize:25,letterSpacing:3}}>NOVA / {profile.toUpperCase()}</div>
 </AbsoluteFill>;
};
const defaults:Props={profile:"motion",language:"ar",topic:"نوفا",scenes:[{caption:"خطوة صغيرة كل يوم",start:0,end:5,mood:"calm"}]};
const Root=()=> <Composition id="NovaCards" component={Cards} defaultProps={defaults} width={1080} height={1920} fps={30} durationInFrames={150} calculateMetadata={({props})=>{if(!props.scenes.length)throw Error("No scenes");return {durationInFrames:Math.round(props.scenes[props.scenes.length-1].end*30)};}}/>;
registerRoot(Root);
