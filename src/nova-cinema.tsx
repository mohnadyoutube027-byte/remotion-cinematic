import React from 'react';
import {AbsoluteFill,Audio,Composition,Img,Sequence,interpolate,registerRoot,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
type Scene={seconds:number;title:string;narration:string;visualPrompt:string;image?:string;audio?:string};
type Props={language:'ar'|'en';scenes:Scene[]};
const Shot:React.FC<{scene:Scene;language:Props['language'];index:number}>=({scene,language,index})=>{
 const frame=useCurrentFrame(),{fps}=useVideoConfig(),duration=scene.seconds*fps;
 const opacity=interpolate(frame,[0,Math.min(12,duration/4),duration-Math.min(12,duration/4),duration],[0,1,1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const zoom=interpolate(frame,[0,duration],[1,1.08],{extrapolateRight:'clamp'});
 return <AbsoluteFill style={{background:'linear-gradient(145deg,#071c19,#174c3c)',color:'#fff',fontFamily:'Noto Sans Arabic, Arial, sans-serif',direction:language==='ar'?'rtl':'ltr',overflow:'hidden'}}>
 {scene.image&&<AbsoluteFill><Img src={staticFile(scene.image)} style={{width:'100%',height:'100%',objectFit:'cover',transform:'scale('+zoom+')'}}/><AbsoluteFill style={{background:'linear-gradient(transparent,#071c19dd)'}}/></AbsoluteFill>}
 <AbsoluteFill style={{padding:80,justifyContent:'flex-end',opacity,gap:32}}>
 <div style={{fontSize:24,color:'#dfc28a',letterSpacing:2}}>NOVA CINEMA / {String(index+1).padStart(2,'0')}</div>
 <div style={{width:84,height:5,background:'#dfc28a'}}/>
 <div style={{fontSize:68,fontWeight:700,lineHeight:1.45,overflowWrap:'anywhere'}}>{scene.title}</div>
 <div style={{fontSize:34,lineHeight:1.7,overflowWrap:'anywhere'}}>{scene.narration}</div>
 </AbsoluteFill>
 {scene.audio&&<Audio src={staticFile(scene.audio)}/>}
 </AbsoluteFill>
};
const Cinema:React.FC<Props>=({language,scenes})=>{const {fps}=useVideoConfig();let start=0;return <AbsoluteFill style={{background:'#071c19'}}>{scenes.map((scene,index)=>{const from=start,duration=scene.seconds*fps;start+=duration;return <Sequence key={index} from={from} durationInFrames={duration}><Shot scene={scene} language={language} index={index}/></Sequence>})}</AbsoluteFill>};
const defaults:Props={language:'ar',scenes:[{seconds:5,title:'نوفا سينما',narration:'معاينة محرك المشاهد',visualPrompt:''}]};
const Root=()=> <Composition id="NovaCinema" component={Cinema} defaultProps={defaults} durationInFrames={150} fps={30} width={1080} height={1920} calculateMetadata={({props})=>{if(!props.scenes.length||props.scenes.some(s=>!Number.isInteger(s.seconds)||s.seconds<1))throw Error('Invalid scenes');return {durationInFrames:props.scenes.reduce((n,s)=>n+s.seconds,0)*30}}}/>;
registerRoot(Root);
