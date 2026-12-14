export {mascot} from './mascot.mjs'
import {WebGLRenderer,Scene,SRGBColorSpace,PerspectiveCamera,DirectionalLight,HemisphereLight,Vector3,Quaternion,TextureLoader,PCFShadowMap,MeshStandardMaterial,DoubleSide,MathUtils} from 'three'
import {sportswear} from './sport.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z), Q=()=>new Quaternion()
const radians=deg=>deg*Math.PI/180
const origin='/model/'
let cache
async function load(){
  const {scene}=await new GLTFLoader().loadAsync(origin+'coach.glb')
  const loader=new TextureLoader(),textures=new Map(),jobs=[]
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return
    mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true
    const mat=mesh.material
    mesh.renderOrder=mesh.userData.renderOrder||0
    if(mat.transparent){mat.depthWrite=false;mesh.castShadow=false}
    if(mesh.name.startsWith('hair')){mat.side=DoubleSide;mat.alphaToCoverage=!mat.transparent}
    if(mesh.name.startsWith('clothes-female'))mat.roughness=.8
    for(const channel of ['map','normalMap']){
      const url=mesh.userData[channel]
      if(!url)continue
      if(!textures.has(url))textures.set(url,loader.loadAsync(origin+url))
      jobs.push(textures.get(url).then(tex=>{
        tex.flipY=false;tex.colorSpace=channel==='map'?SRGBColorSpace:'';tex.anisotropy=4
        mat[channel]=tex;mat.needsUpdate=true
      }))
    }
  })
  await Promise.all(jobs)
  return scene
}
function makeRig(root){
  root.updateMatrixWorld(true)
  const bones={},p={},rest={},targets=[]
  const wear=sportswear(root)
  root.traverse(n=>{
    if(n.isBone){bones[n.name]=n;p[n.name]=n.getWorldPosition(V());rest[n.name]=n.getWorldQuaternion(Q())}
    if(n.isMesh&&n.morphTargetDictionary)targets.push(n)
  })
  const to=(a,b)=>p[b].clone().sub(p[a]).normalize()
  function world(name,q){
    const bone=bones[name]
    bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(q))
    bone.updateWorldMatrix(false,false)
  }
  function bend(side,angle,index){
    const sign=side==='Right'?-1:1
    const both=index===2, lateral=index===1, moving=sign===-1||both
    const s=side+'Shoulder',a=side+'Arm',e=side+'ForeArm',h=side+'Hand'
    const degree=moving?angle:0
    const raised=MathUtils.smoothstep(degree,38,175)
    const scapula=Q().setFromAxisAngle(V(0,0,1),sign*.36*raised)
    world(s,scapula.multiply(rest[s]))
    const k=radians(degree)
    const axis=lateral?V(0,0,sign):V(-1,0,0)
    const toCenter=.019
    const armX=bones[a].getWorldPosition(V()).x
    const inward=(toCenter*sign-armX)/.412
    const upper=both?V(inward*(.35+raised*.21),-1,0):V(sign*(lateral?.14:.17),-1,0)
    const lower=V(sign*.023,-1,.13)
    const hand=both?V(-sign*.054,-1,.02):V(sign*.05,-1,.1)
    const drive=both?radians(21+degree*.87):lateral?k*.951:k
    function aim(name,child,base,angle){
      const q=Q().setFromUnitVectors(to(name,child),base.normalize())
      const motion=Q().setFromAxisAngle(axis,angle)
      world(name,motion.multiply(q).multiply(rest[name]))
    }
    aim(a,e,upper,drive)
    if (both){
      const offset=(sign*toCenter-bones[e].getWorldPosition(V()).x)/p[e].distanceTo(p[h])
      lower.set(offset,-Math.sqrt(1-offset*offset),.081-.09*raised)
    }
    aim(e,h,lower,drive+(both?.05:0))
    const along=to(h,h+'Middle1')
    const align=Q().setFromUnitVectors(along,hand.normalize())
    const across=to(h+'Pinky1',h+'Index1').applyQuaternion(align)
    across.addScaledVector(hand,-across.dot(hand)).normalize()
    const wanted=V(0,0,1)
    wanted.addScaledVector(hand,-wanted.dot(hand)).normalize()
    const roll=Math.atan2(hand.dot(across.clone().cross(wanted)),across.dot(wanted))
    const twist=Q().setFromAxisAngle(hand,roll+(both?sign*.045:0))
    const delta=Q().setFromAxisAngle(axis,drive+(both?.055:0)).multiply(twist).multiply(align)
    world(h,delta.clone().multiply(rest[h]))
    // Bring the fingers together on the plane of the palm. Wrists keep a fixed separation.
    const fingers=['Index','Middle','Ring','Pinky']
    const distal=hand.clone().applyAxisAngle(axis,drive+(both?.055:0))
    const thumb=wanted.clone().applyAxisAngle(axis,drive+(both?.055:0))
    fingers.forEach((digit,j)=>{
      const name=h+digit
      for(let phalanx=1;phalanx<=3;phalanx++){
        const key=name+phalanx
        const ref=phalanx<3?to(key,name+(phalanx+1)):to(name+2,name+3)
        const base=ref.applyQuaternion(delta)
        const tip=distal.clone().addScaledVector(thumb,(1.5-j)*(both?.008:.023))
        tip.x+=both?-sign*.061:-sign*(phalanx*.13)
        const q=Q().setFromUnitVectors(base,tip.normalize())
        world(key,q.multiply(delta).multiply(rest[key]))
      }
    })
    if(both){
      const q=to(h+'Thumb1',h+'Thumb2').applyQuaternion(delta)
      const v=distal.clone().addScaledVector(thumb,.5).normalize()
      world(h+'Thumb1',Q().setFromUnitVectors(q,v).multiply(delta).multiply(rest[h+'Thumb1']))
    }
  }
  const head=bones.Head.quaternion.clone(),back=bones.Spine1.quaternion.clone()
  return function pose(index,angle,t){
    const lift=MathUtils.smoothstep(angle,34,158)
    bones.Head.quaternion.copy(head);bones.Head.rotateX(-.039-.071*lift+Math.sin(t*1.6)*.009)
    bones.Head.rotateY((index===1?-.105:-.028)*lift+.014*Math.sin(.95*t))
    bones.Spine1.quaternion.copy(back);bones.Spine1.rotateX(.01*Math.sin(t*1.8))
    bend('Right',angle,index);bend('Left',angle,index)
    const blink=Math.max(0,1-Math.abs((t+1.05)%4.06-2)*10)
    targets.forEach(n=>{for(const i of Object.values(n.morphTargetDictionary))n.morphTargetInfluences[i]=blink})
    wear(bones,t)
    root.updateMatrixWorld(true)
  }
}
export async function simulator(canvas,config){
  const model=await (cache??=load().catch(e=>{cache=null;throw e}))
  if(!canvas.isConnected)return
  const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
  renderer.outputColorSpace=SRGBColorSpace
  const stage=new Scene(),root=clone(model),pose=makeRig(root)
  const camera=new PerspectiveCamera(24,1,.05,15)
  stage.add(root)
  stage.add(new HemisphereLight(0xfffaff,0xf6d5eb,1.21))
  function light(color,power,x,y,z){
    const lamp=new DirectionalLight(color,power)
    lamp.position.set(x,y,z);lamp.target.position.set(0,1.1,0)
    stage.add(lamp,lamp.target);return lamp
  }
  const main=light(0xffede1,2.18,-2.2,3.2,3.1)
  light(0xe2e1ff,.64,2.5,2.5,1.8)
  light(0xf7edff,2.18,2.2,3.5,-2)
  if(!config().thumbnail){
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap
    main.castShadow=true;main.shadow.mapSize.set(1024,1024)
    Object.assign(main.shadow.camera,{top:1.06,bottom:-.98,right:.98,left:-.98,near:.4,far:8})
    main.shadow.camera.updateProjectionMatrix();main.shadow.normalBias=.0037;main.shadow.bias=-.0002
  }
  let w=0,h=0,last=0,dirty=true,pan=0,anchor=null,disposed=false
  function draw(time){
    if(disposed||!canvas.isConnected||document.hidden)return
    const {angle,index,thumbnail,staticPose,view}=config()
    if(!dirty&&(staticPose||time-last<32))return
    const W=canvas.clientWidth,H=canvas.clientHeight
    if(!W||!H)return
    if(W!==w||H!==h){w=W;h=H;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
    const side=index===0, both=index===2
    const yaw=pan+(view===1?0:view===2?-Math.PI*.48:side?-1.08:both?-.79:-.14)
    const y=both?1.23:1.115
    const center=V(index===1?-.135:0,y,side?.19:both?.1:0)
    const range=(thumbnail?1.1:1.23)+(both?.13:0)
    const d=Math.max(range,(side?1.08:both?.87:1.31)/camera.aspect)/(2*Math.tan(radians(camera.fov/2)))
    camera.position.copy(center).add(V(Math.sin(yaw)*d,.04,Math.cos(yaw)*d))
    camera.lookAt(center)
    pose(index,angle,time*.001)
    renderer.render(stage,camera);dirty=false;last=time
  }
  const observe=new ResizeObserver(()=>{dirty=true})
  observe.observe(canvas)
  function down(e){if(!config().thumbnail){anchor=e.clientX;canvas.setPointerCapture(e.pointerId)}}
  function move(e){if(anchor!==null){pan+=(anchor-e.clientX)*.012;anchor=e.clientX;dirty=true}}
  const up=()=>{anchor=null}
  const restore=()=>{dirty=true}
  const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,webglcontextrestored:restore,visibilitychange:restore}
  for(const [k,fn] of Object.entries(handlers))canvas.addEventListener(k,fn)
  draw(performance.now())
  renderer.setAnimationLoop(draw)
  return ()=>{
    disposed=true;observe.disconnect()
    for(const [k,fn] of Object.entries(handlers))canvas.removeEventListener(k,fn)
    renderer.setAnimationLoop(null)
    root.traverse(n=>{if(n.skeleton)n.skeleton.dispose()})
    root.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh){o.geometry.dispose();o.material.dispose()}})
    if(main.shadow.map)main.shadow.map.dispose()
    renderer.dispose()
  }
}
