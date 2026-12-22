import React from "react";
import {AbsoluteFill, Audio, Composition, interpolate, registerRoot, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import type {CalculateMetadataFunction} from "remotion";
type Scene = {caption: string; start: number; end: number; mood: "sad" | "calm" | "hope";};
type Props = {scenes: Scene[]; voiceFile: string; style: "stickman" | "nour"; language: "ar" | "en";};
const defaults: Props = {style:"stickman",language:"ar",voiceFile:"",scenes:[
  {caption:"أحياناً لا نحتاج إلى حلّ", start:0,end:5,mood:"sad"},
  {caption:"بل إلى من يستمع إلينا",start:5,end:10,mood:"calm"},
  {caption:"الاستماع بداية التفاهم",start:10,end:15,mood:"hope"}
]};
const metadata: CalculateMetadataFunction<Props> = ({props}) => {
  if (!props.scenes.length || props.scenes.some((s,i)=>!Number.isFinite(s.start)||!Number.isFinite(s.end)||s.start<0||s.end<=s.start||(i===0?s.start!==0:Math.abs(s.start-props.scenes[i-1].end)>0.001))) throw new Error("Scenes must form a continuous timeline beginning at zero");
  const end=props.scenes[props.scenes.length-1].end;
  if(end>600) throw new Error("Maximum prototype duration is 600 seconds");
  return {durationInFrames:Math.max(1,Math.round(end*30))};
};
const Figure: React.FC<{x:number; y:number; ink:string; mood:Scene["mood"]; phase:number; flip?:boolean}> = ({x,y,ink,mood,phase,flip})=>{
  const angle = Math.sin(phase)*8;
  const sad=mood==="sad";
  return <g transform={`translate(${x} ${y}) scale(${flip?-1:1} 1)`} stroke={ink} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" fill="none">
    <g transform={`rotate(${sad?8:0} 0 -100)`}>
      <circle cx="0" cy="-185" r="67" fill={ink==="white"?"#1b2339":"#f5f4f1"}/>
      <circle cx="-22" cy="-190" r="4" fill={ink} stroke="none"/><circle cx="22" cy="-190" r="4" fill={ink} stroke="none"/>
      <path d={sad?"M -20 -153 Q 0 -173 20 -153":"M -20 -167 Q 0 -147 20 -167"} strokeWidth="6"/>
      <path d="M 0 -116 L 0 92 L -55 208 M 0 92 L 55 208"/>
      <g transform={`rotate(${angle} 0 -67)`}><path d={sad?"M 0 -67 L -74 5 L -47 68":"M 0 -67 L -76 -2 L -122 -45"}/></g>
      <g transform={`rotate(${-angle} 0 -67)`}><path d="M 0 -67 L 69 10 L 98 -25"/></g>
    </g>
  </g>;
};
const Story:React.FC<Props> = ({scenes,style,language,voiceFile})=>{
  const frame=useCurrentFrame();const {fps}=useVideoConfig();const t=frame/fps;
  const scene=scenes.find(s=>t>=s.start&&t<s.end)??scenes[scenes.length-1];
  if(!scene)return null;
  const local=t-scene.start;
  const reveal=interpolate(local,[0,.4],[0,1],{extrapolateLeft:"clamp",extrapolateRight:"clamp"});
  const zoom=1+Math.min(local,8)*.012;
  const nour=style==="nour",ink=nour?"white":"#25282e",warm=scene.mood==="hope";
  return <AbsoluteFill style={{background:nour?"#0b1020":"#e9e7e2",fontFamily:"Arial, sans-serif",color:ink}}>
    {voiceFile?<Audio src={staticFile(voiceFile)}/>:null}
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{position:"absolute"}}>
      <defs><radialGradient id="glow"><stop stopColor={warm?"#e8b85a":"#7384a8"} stopOpacity={warm?.55:.18}/><stop offset="1" stopColor="#7384a8" stopOpacity="0"/></radialGradient></defs>
      <rect width="1080" height="1920" fill={nour?"#0b1020":"#e9e7e2"}/>
      <ellipse cx="540" cy="900" rx="510" ry="680" fill="url(#glow)"/>
      <g transform={`translate(540 960) scale(${zoom}) translate(-540 -960)`}>
        <path d="M 80 1210 H 1000" stroke={nour?"#46516e":"#b4b1aa"} strokeWidth="7"/>
        {nour?<><path d="M 90 1207 L 220 970 L 360 1207 M 730 1207 L 860 930 L 1000 1207" fill="#1a2236"/><Figure x={540} y={1000} ink={ink} mood={scene.mood} phase={t*2}/></>:<>
          <rect x="90" y="1080" width="900" height="130" rx="35" fill="#c8c4bc"/>
          <Figure x={340} y={1000} ink={ink} mood={scene.mood} phase={t*2}/><Figure x={740} y={1000} ink={ink} mood={scene.mood} phase={t*2+1} flip/>
        </>}
      </g>
    </svg>
    <div dir={language==="ar"?"rtl":"ltr"} style={{position:"absolute",top:220,left:90,right:90,textAlign:"center",fontSize:70,fontWeight:700,lineHeight:1.4,opacity:reveal,transform:`translateY(${(1-reveal)*18}px)`,color:nour?"#ffe3a1":"#25282e"}}>{scene.caption}</div>
    <div style={{position:"absolute",left:0,right:0,bottom:140,textAlign:"center",fontSize:26,letterSpacing:4,opacity:.55}}>NOVA VIDEO STUDIO</div>
  </AbsoluteFill>;
};
const Root=()=> <><Composition id="NovaStickman" component={Story} fps={30} width={1080} height={1920} durationInFrames={450} defaultProps={defaults} calculateMetadata={metadata}/><Composition id="NovaNour" component={Story} fps={30} width={1080} height={1920} durationInFrames={450} defaultProps={{...defaults,style:"nour" as const}} calculateMetadata={metadata}/></>;
registerRoot(Root);
