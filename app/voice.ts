// Audio is prerecorded. No names, images, or other patient data are read aloud or sent to a voice service.
import {useEffect} from 'react'
let playing:HTMLAudioElement|undefined
let job=0
export function voiceSpeed(){
  if(typeof window==='undefined')return 1
  const pace=Number(localStorage.getItem('mali-pace'))
  return [.9,1,1.04].includes(pace)?pace:1
}
export function warmVoice(names:string[]){
  if(typeof Audio==='undefined')return
  names.forEach(key=>{
    const a=new Audio('/voice/'+key+'.mp3?v=3')
    a.preload='auto'
    a.load()
  })
}
export function silence(){
  job++
  if(playing){
    playing.onended=playing.onerror=null
    playing.pause();playing=undefined
  }
  if(typeof window!=='undefined')window.speechSynthesis?.cancel()
}
export type Say=(words:string,done?:()=>void,clip?:string)=>void
export function say(enabled:boolean,language:string,words:string,done?:()=>void,clip?:string){
  silence()
  const id=job
  if(!enabled||!words){done?.();return}
  const thai=language.startsWith('th')
  const name=clip||(words.match(/^\d+$/)&&Number(words)<=30?'n'+words:'')
  function browser(){
    if(id!==job)return
    if(!window.speechSynthesis){done?.();return}
    const msg=new SpeechSynthesisUtterance(words)
    msg.lang=language
    const candidates=window.speechSynthesis.getVoices().filter(v=>v.lang.startsWith(language.slice(0,2)))
    const score=(v:SpeechSynthesisVoice)=>Number(/Premwadee|Achara|Zira|Ava|Aria|Jenny|Michelle|Xiaoxiao|Li Na|Mei|female|Kanya|Tingting/i.test(v.name))*8+Number(/natural|neural/i.test(v.name))*3+Number(v.localService)
    if(candidates.length)msg.voice=candidates.sort((a,b)=>score(b)-score(a))[0]
    msg.pitch=1.045;msg.rate=.9
    msg.onend=msg.onerror=()=>{if(id===job)done?.()}
    window.speechSynthesis.speak(msg)
  }
  if(!name||!thai)return browser()
  const queue=name.split(' ')
  function next(){
    if(id!==job)return
    const part=queue.shift()
    if(!part){playing=undefined;done?.();return}
    const clip=new Audio('/voice/'+part+'.mp3?v=3')
    const pace=voiceSpeed()
    // Timing cues and repetition counts always match the simulator's clock.
    if(!/^(prepare|lift|hold|lower|n\d+)$/.test(part)){
      clip.preservesPitch=pace<=1
      clip.playbackRate=pace
    }
    playing=clip
    let ended=false
    const fail=()=>{if(!ended&&id===job){ended=true;browser()}}
    clip.onended=()=>{if(!ended){ended=true;next()}}
    clip.onerror=fail
    clip.play().catch(fail)
  }
  next()
}
export function usePrompt(speak:Say,key:string,words:string,delay=100){
  useEffect(()=>{
    if(!key)return
    const id=setTimeout(()=>speak(words,undefined,key),delay)
    return ()=>{clearTimeout(id);silence()}
  },[key,speak,words,delay])
}
