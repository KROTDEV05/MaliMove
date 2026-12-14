'use client'
import {useId,useEffect,useState,useRef} from 'react'
import {library} from './camera'

type Pose={index:number,angle:number,label:string,thumbnail?:boolean,staticPose?:boolean,view?:number,onReady?:()=>void}
export function Coach(props:Pose){
  const canvas=useRef<HTMLCanvasElement>(null),info=useRef(props)
  info.current=props
  const [fallback,show]=useState(false)
  useEffect(()=>{
    let on=true,cleanup:(()=>void)|undefined
    const surface=canvas.current!
    library('/model/three.js?v=2').then(m=>on?m.simulator(surface,()=>info.current):undefined).then(fn=>{
      if(!on)fn?.()
      else {cleanup=fn;info.current.onReady?.()}
    }).catch(e=>{if(on){console.warn('3D preview unavailable',e);show(true);info.current.onReady?.()}})
    return()=>{on=false;cleanup?.()}
  },[])
  return fallback?<Outline {...props}/>:<canvas className="coach model3d" ref={canvas} aria-label={props.label} role="img"/>
}
function Outline({index,angle,label}:Pose){
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'')
  const side=index===0
  function arm(right:boolean){
    const sign=side?1:right?-1:1, x=side?124:130+sign*28, y=137
    const a=(right||index===2?angle:6)*Math.PI/180
    const joined=index===2, endY=joined?y+94*Math.cos(a):y+104*Math.cos(a)
    const endX=joined?130+sign*3:x+sign*104*Math.sin(a)
    const elbowX=joined?x+sign*(5+Math.sin(a)*5):x+sign*54*Math.sin(a)
    const elbowY=joined?y+52*Math.cos(a):y+54*Math.cos(a)
    const d='M'+x+' '+y+'L'+elbowX+' '+elbowY+'L'+endX+' '+endY
    return <g key={sign} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} fill="none" stroke="#b76955" strokeWidth="19"/>
      <path d={d} fill="none" stroke="#ffc199" strokeWidth="16"/>
      <path d={'M'+x+' '+y+'L'+(x+(elbowX-x)*.54)+' '+(y+(elbowY-y)*.54)} stroke="#6236b8" strokeWidth="25"/>
      <path d={'M'+x+' '+y+'L'+(x+(elbowX-x)*.47)+' '+(y+(elbowY-y)*.47)} stroke="#9864e9" strokeWidth="21"/>
      <ellipse cx={endX} cy={endY} rx={10} ry={12} fill="#ffbf96" stroke="#db8f6c" strokeWidth="1.5"/>
      <circle cx={endX-sign*7} cy={endY} r="4" fill="#ffbf96"/>
    </g>
  }
  return <svg viewBox="-18 0 296 266" className="coach" role="img" aria-label={label}>
    <defs>
      <linearGradient id={uid+'a'} x2=".6" y2="1"><stop stopColor="#a977fb"/><stop offset="1" stopColor="#6939bc"/></linearGradient>
      <linearGradient id={uid+'b'} x2=".4" y2="1"><stop stopColor="#eee8fc"/><stop offset="1" stopColor="#9991b3"/></linearGradient>
    </defs>
    <circle cx="130" cy="140" r="106" fill="#e2d5ff"/>
    <circle cx="130" cy="140" r="98" fill="#eee6ff" stroke="#fff" strokeWidth="2"/>
    <g stroke="#a788e3" strokeWidth="3.5" strokeDasharray="2 10" strokeLinecap="round" fill="none">
      {index===2?<path d="M175 230Q213 135 174 36"/>:side?<path d="M166 230A104 104 0 0 0 163 41"/>:<path d="M62 235A104 104 0 0 1 65 39"/>}
    </g>
    {index===1&&arm(false)}
    <path d={side?'M105 204Q92 226 103 264H156L150 208Z':'M93 206L86 264H126L130 237L134 264H174L167 206Z'} fill="#3f3270"/>
    <path d={side?'M122 125Q95 119 97 155L94 216Q120 224 156 216L152 169Q175 143 141 125Z':'M117 120Q93 120 91 137L98 180L89 215Q128 226 171 215L162 180L169 137Q164 120 144 120Z'} fill={'url(#'+uid+'a)'}/>
    <path d="M117 108V124Q130 143 143 124V108" fill="#ef9c7c"/>
    {!side&&<><path d="M114 123Q130 146 146 123" stroke="#ccafff" strokeWidth="4" fill="none"/>
    <path d="M140 150h5v-5h4v5h5v4h-5v5h-4v-5h-5" fill="white"/></>}
    <g>
      <circle cx={side?99:131} cy={side?54:45} r="18" fill={'url(#'+uid+'b)'} stroke="#786a98" strokeWidth="2"/>
      <ellipse cx="130" cy="79" rx="37" ry="36" fill={'url(#'+uid+'b)'} stroke="#756690" strokeWidth="1.6"/>
      <ellipse cx={side?139:130} cy="87" rx="30" ry="31" fill="#ffc49c"/>
      {side?<><path d="M103 89Q91 62 123 52Q149 44 166 69Q144 67 128 88L117 101Z" fill={'url(#'+uid+'b)'}/>
        <ellipse cx="166" cy="90" rx="7" ry="5" fill="#ffc49c"/>
        <ellipse cx="154" cy="85" rx="3.5" ry="4.5" fill="#382854"/>
        <path d="M150 101 Q156 106 163 101M149 77Q153 74 158 76" stroke="#793b3d" strokeLinecap="round" fill="none" strokeWidth="2"/>
        <ellipse cx="144" cy="95" rx="7" ry="3.5" fill="#f59480"/><circle cx="120" cy="88" r="8" fill="#ffbf98"/>
      </>:<>
        <path d="M99 85Q93 50 130 50Q163 48 163 85Q144 78 135 61Q121 78 99 85" fill={'url(#'+uid+'b)'}/>
        {[101,159].map(v=><circle key={v} cx={v} cy="90" r="6" fill="#ffc49c"/>)}
        {[116,144].map(v=><g key={v}>
          <ellipse cx={v} cy="86" rx="3.4" ry="4.6" fill="#372746"/>
          <path d={'M'+(v-5)+' 77q5 -3 10 0'} stroke="#734e53" strokeWidth="2.1" fill="none" strokeLinecap="round"/>
          <ellipse cx={v} cy="96" rx="6" ry="3" fill="#f7927e"/>
        </g>)}
        <path d="M123 101Q130 108 137 101" stroke="#994552" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      </>}
    </g>
    {index===2&&arm(false)}{arm(true)}
  </svg>
}
