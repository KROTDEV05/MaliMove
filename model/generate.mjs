// Offline preparation. Input data from HumanForge's CC0 MakeHuman asset pack.
import {HumanAvatar,loadHumanPackage} from 'humanforge/human'
import {Texture,Scene,BufferAttribute} from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import fs from 'node:fs'
import {basename} from 'node:path'
globalThis.FileReader=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
}
const pkg=await loadHumanPackage('work/assets',{loadTexture:async url=>Object.assign(new Texture(),{name:url}),fetch:async u=>Uint8Array.from(fs.readFileSync(u)).buffer})
const person=new HumanAvatar(pkg)
await person.setConfig({gender:0,age:.34,asian:.85,african:.04,caucasian:.11,weight:.57,muscle:.54,proportions:.59,skin:'middleage_asian_female',eyes:'brown',eyebrows:'eyebrow001',eyelashes:'eyelashes01',hair:'rehmanpolanski_hair_bun_brown',hairColor:'#362330',clothes:['female_casualsuit01','shoes01'],detail:{cheekVolume:.14,eyeSize:.17,chinWidth:-.10}})
person.setMood('smiling',1,{mouthSmile:.86,cheekSquintLeft:.16,cheekSquintRight:.16})
person.group.updateMatrixWorld(true)
const out='public/model/'
for(const m of person.group.children){
  m.userData.renderOrder=m.renderOrder
  const geom=m.geometry
  if(m.morphTargetInfluences?.length){
    const pos=geom.attributes.position, morphs=geom.morphAttributes.position
    for(let j=0;j<m.morphTargetInfluences.length;j++){
      const w=m.morphTargetInfluences[j]
      if(w)for(let i=0;i<pos.array.length;i++)pos.array[i]+=w*morphs[j].array[i]
    }
    const keep=Object.entries(m.morphTargetDictionary).filter(([name])=>name.startsWith('eyeBlink'))
    if(keep.length&&['body','eyelashes-eyelashes01'].includes(m.name)){
      geom.morphAttributes.position=keep.map(([,i])=>morphs[i]);m.updateMorphTargets()
      m.morphTargetDictionary=Object.fromEntries(keep.map(([key],i)=>[key,i]))
    }else{geom.morphAttributes={};m.morphTargetInfluences=undefined;m.morphTargetDictionary=undefined}
  }
  if(m.name==='body'){
    const v=geom.attributes.position,colors=new Float32Array(v.count*3)
    for(let i=0;i<v.count;i++){
      const x=Math.abs(v.getX(i)),y=v.getY(i),z=v.getZ(i)
      const blush=z>.092?Math.exp(-(((x-.041)/.019)**2+((y-1.389)/.014)**2)):0
      const lips=z>.122?Math.exp(-((x/.021)**4+((y-1.352)/.009)**4)):0
      colors.set([1-.04*lips,1-.17*blush-.43*lips,1-.10*blush-.25*lips],i*3)
    }
    geom.setAttribute('color',new BufferAttribute(colors,3));m.material.vertexColors=true;m.material.roughness=.78
  }
  if(m.name.startsWith('eyes-'))m.material.roughness=.32
  if(m.name.startsWith('clothes-female')){
    const v=geom.attributes.position,cols=new Float32Array(v.count*3)
    const pants=[]
    for(let i=0;i<geom.index.count;i+=3){
      const tri=Array.from(geom.index.array.slice(i,i+3))
      if(tri.every(k=>v.getY(k)<.91))pants.push(...tri)
    }
    geom.setIndex(pants)
    for(let i=0;i<v.count;i++){
      const inset=Math.abs(v.getX(i))>.173&&v.getY(i)<.7
      cols.set(inset?[.065,.036,.132]:[.037,.021,.089],i*3)
    }
    geom.setAttribute('color',new BufferAttribute(cols,3));m.material.vertexColors=true
    m.material.map=null
  }
  for(const channel of ['map','normalMap']){
    const file=m.material[channel]?.name
    if(!file)continue
    fs.copyFileSync(file,out+basename(file))
    m.userData[channel]=basename(file);m.material[channel]=null
  }
  m.normalizeSkinWeights()
  for(const bone of person.bones)bone.name=bone.name.replace('mixamorig:','')
}
person.group.name='MaliCoach'
const rig=new Scene();rig.add(...[...person.group.children]);rig.updateMatrixWorld(true)
const glb=await new GLTFExporter().parseAsync(rig,{binary:true,trs:true})
fs.writeFileSync(out+'coach.glb',new Uint8Array(glb))
console.log('Mali 3D ·',glb.byteLength)
