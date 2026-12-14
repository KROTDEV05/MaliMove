// Mali's plush rig. Model units follow the 1254 square artwork so its fabric,
// embroidery and face can be used directly as UV textures. +Y is up, +Z faces us.
import {
  Scene, Group, Mesh, OrthographicCamera, WebGLRenderer, Timer, Vector3,
  SphereGeometry, CylinderGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, SRGBColorSpace,
  HemisphereLight, DirectionalLight, Texture, DataTexture, RepeatWrapping, DoubleSide,
  MathUtils, PCFShadowMap
} from 'three'
const E=1254, half=627, TAU=2*Math.PI, rad=Math.PI/180
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {sin,cos,exp,sqrt}=Math
const mix=MathUtils.lerp, smooth=(a,b,t)=>MathUtils.smoothstep(t,a,b)
const group=(parent,x=0,y=0,z=0)=>{
  const g=new Group()
  parent.add(g);g.position.set(x,y,z);return g
}
function mesh(parent,geo,mat,x=0,y=0,z=0){
  const m=new Mesh(geo,mat)
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true
  parent.add(m);return m
}
function ellipsoid(parent,mat,x,y,z,rx,ry,rz){
  const o=mesh(parent,new SphereGeometry(1,32,22),mat,x,y,z)
  o.scale.set(rx,ry,rz)
  return o
}
function fabric(){
  // Fine irregular fibres catch a little light on the knitted cuffs and paws.
  let seed=12987
  const n=256,pixels=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const v=206+Math.floor(34*(seed/4294967296))
    pixels.set([v,v,v,255],i*4)
  }
  const tex=new DataTexture(pixels,n,n)
  tex.wrapS=tex.wrapT=RepeatWrapping
  tex.needsUpdate=true
  return tex
}
function geometry(pos,uv,indices){
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}
function profileValue(profile,y){
  let hi=1
  while(hi<profile.length-1&&profile[hi][0]<y)hi++
  const a=profile[hi-1],b=profile[hi],u=MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1)
  return [1,2,3,4].map(k=>mix(a[k]||0,b[k]||0,u))
}
// Closed volumes formed by elliptical sections. Every section can shift in X
// and Z to sculpt the cheeks, the curl, the trainers and the rolled hems.
function volume(parent,material,profile,detail,steps=64,sub=3){
  const p=[],uv=[],indices=[]
  const rows=(profile.length-1)*sub
  for(let j=0;j<=rows;j++){
    const i=Math.min(profile.length-2,Math.floor(j/sub))
    const y=mix(profile[i][0],profile[i+1][0],j/sub-i)
    const [rx,rz,cx,cz]=profileValue(profile,y)
    for(let k=0;k<steps;k++){
      const a=k*TAU/steps,x=cx+sin(a)*rx,f=cos(a)
      const z=cz+rz*f+(f>0&&detail?detail(x,y)*smooth(0,.48,f):0)
      p.push(x,E-y,z)
      uv.push((x+half)/E,1-y/E)
      if(j){
        const b=j*steps+k,c=j*steps+(k+1)%steps
        indices.push(b-steps,b,c,c,c-steps,b-steps)
      }
    }
  }
  return mesh(parent,geometry(p,uv,indices),material)
}
const cranium=[
  [90,1,1],[102,109,91],[129,184,161],[162,235,201],
  [202,273,233],[243,300,252],[289,317,269],[331,328,276],
  [380,333,283],[433,334,282],[478,332,271],[512,315,254],
  [548,284,228],[580,248,197],[605,207,161],[628,155,119],
  [642,108,82],[649,55,44],[652,1,1]
]
function feature(x,y){
  const d=Math.abs(x)
  const bump=(cx,cy,w,h)=>exp(-(((d-cx)/w)**2+((y-cy)/h)**2))
  // Rounded cheeks, protruding muzzle, inset eye sockets and a soft nose.
  return 36*bump(215,479,102,84) + 73*bump(0,492,138,128)
    + 20*bump(0,418,48,28) - 21*bump(141,396,85,78)
    + 36*bump(141,399,55,54)
}
function faceDepth(x,y){
  const [rx,rz]=profileValue(cranium,y)
  return rz*sqrt(Math.max(0,1-(x/rx)**2))+feature(x,y)
}
// Both eyelids move over the curved sockets. Keep the little curved lash line
// attached to the lower edge of the upper lid throughout the blink.
function lids(parent,side,skin,brown){
  const cx=side>0?147:-141,ny=7,nx=26
  const strips=[0,1,2].map(i=>{
    const p=[],uv=[],indices=[]
    for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
      p.push(0,0,0);uv.push(k/nx,j/ny)
      const a=j*(nx+1)+k
      if(j>0&&k>0)indices.push(a-1,a,a-nx-1,a-1,a-nx-1,a-nx-2)
    }
    const strip=mesh(parent,geometry(p,uv,indices),i===2?brown:skin)
    strip.frustumCulled=false;strip.castShadow=false;strip.receiveShadow=false
    return strip
  })
  return amount=>{
    for(let i=0;i<strips.length;i++){
      const part=strips[i]
      part.visible=amount>.025
      if(!part.visible)continue
      const positions=part.geometry.attributes.position
      for(let k=0;k<=nx;k++){
        const a=k/nx*2-1,x=cx+66*a,r=sqrt(1-a*a),curl=11*a*a
        const top=398-68*r,bottom=398+64*r,closed=395+curl
        const upper=mix(top,closed,amount),lower=mix(bottom,closed,amount)
        const start=[top,lower,upper-5*r][i],end=[upper,bottom,upper+4*r][i]
        for(let j=0;j<=ny;j++){
          const y=mix(start,end,j/ny)
          positions.setXYZ(j*(nx+1)+k,x,E-y,faceDepth(x,y)+5+(i===2?3:0))
        }
      }
      positions.needsUpdate=true
      part.geometry.computeVertexNormals()
    }
  }
}


const up=V(0,1,0)
function arm(parent,side,materials){
  const {fur,rose,suit,trim}=materials
  const shoulder=group(parent,side*189,551,-17)
  const upper=group(shoulder)
  // The sleeve and piping turn with the upper arm. The forearm hinges at
  // the elbow and rolls forward, keeping its length fixed during each wave.
  const sleeve=mesh(upper,new CylinderGeometry(100,107,145,40),suit,0,47,0)
  sleeve.scale.z=1.13
  ellipsoid(upper,suit,0,-13,0,107,83,116)
  const cuff=mesh(upper,new CylinderGeometry(106,105,25,48),trim,0,118,0)
  cuff.scale.z=1.08
  for(const h of [106,130]){
    const edge=mesh(upper,new TorusGeometry(102,4,10,48),trim,0,h,0)
    edge.rotation.x=Math.PI/2;edge.scale.y=1.08
  }
  mesh(upper,new CylinderGeometry(86,91,98,40),fur,0,167,0)
  const elbow=group(shoulder)
  ellipsoid(elbow,fur,0,0,0,87,88,87)
  const fore=group(elbow)
  mesh(fore,new CylinderGeometry(99,87,160,48),fur,0,79,0)
  const paw=group(elbow)
  ellipsoid(paw,fur,0,31,0,114,117,91)
  ellipsoid(paw,fur,0,-3,0,99,91,83)
  for(const k of [-1,0,1]){
    const h=k===0?104:81
    ellipsoid(paw,fur,k*61,h,-2,54,57,68)
    const pad=ellipsoid(paw,rose,k*57,h-3,k===0?69:66,25,28,14)
    pad.rotation.z=-k*.26;pad.rotation.y=k*.33
  }
  ellipsoid(paw,rose,0,12,88,58,44,16)
  for(const k of [-1,1])ellipsoid(paw,rose,k*23,0,87,32,29,15)
  const a=V(),b=V()
  function direction(v,angle,depth){
    const f=cos(depth)
    return v.set(side*cos(angle)*f,sin(angle)*f,sin(depth))
  }
  return (lift,swivel,wave,breath)=>{
    const q=smooth(0,1,lift)
    const reach=sin(q*Math.PI)
    shoulder.position.y=551+17*q+breath
    direction(a,rad*(-59+91*lift+3*wave),.075+.17*reach)
    upper.quaternion.setFromUnitVectors(up,a)
    elbow.position.copy(a).multiplyScalar(194)
    direction(b,rad*(-48+114*swivel+11*wave),.35+.27*reach+.06*wave)
    fore.quaternion.setFromUnitVectors(up,b)
    paw.position.copy(b).multiplyScalar(159)
    paw.rotation.order='ZXY'
    paw.rotation.set(.1+.09*wave+.12*reach,side*(.24-.31*q+.16*wave),side*rad*(-144+132*swivel+23*wave))
  }
}
function bear(scene,imageMap,noise){
  const coat=(color)=>new MeshStandardMaterial({color,roughness:.93,map:noise,bumpMap:noise,bumpScale:.14})
  const fur=coat(0xfff1e7),trim=coat(0xe0afff),rose=coat(0xff8c90),suit=coat(0x862adc)
  // The UV map carries the fine fur, seam and embroidery details. The low
  // specular response preserves their colour while the silhouette turns.
  const embroidered=new MeshStandardMaterial({map:imageMap,roughness:1,alphaTest:.24})
  const skin=new MeshBasicMaterial({color:0xf2dcd1,side:DoubleSide})
  const brown=new MeshBasicMaterial({color:0x432034,side:DoubleSide})
  const hips=group(scene,0,291,0)
  const torso=group(hips,0,-291,0)
  const neck=group(torso,0,759,0)
  const head=group(neck,0,-759,0)
  volume(head,embroidered,cranium,feature,112,5)
  // A separate raised muzzle gives the smile a soft profile as the head turns.
  const nose=ellipsoid(head,embroidered,5,E-419,faceDepth(5,419)-5,36,23,17)
  const np=nose.geometry.attributes.position,nu=nose.geometry.attributes.uv
  for(let i=0;i<np.count;i++)nu.setXY(i,(632+np.getX(i)*36)/E,1-(419-np.getY(i)*23)/E)
  const curl=group(head,4,E-132,116)
  const hair=group(curl,-4,132-E,-116)
  volume(hair,embroidered,[[1,1,1,55,112],[12,13,14,65,122],[40,28,34,71,141],[51,56,41,47,157],[64,82,58,23,163],[87,95,66,7,177],[106,91,59,-1,186],[129,66,43,-11,193],[144,1,1,-27,184]])
  const blinks=[],arms=[],ears=[]
  for(const s of [-1,1]){
    const ear=group(head,s*269,E-196,-65)
    const earSkin=group(ear,-s*269,196-E,65)
    const profile=[[53,1,1],[61,45,32],[81,83,63],[113,111,83],[155,129,93],[193,135,103],[231,130,99],[269,113,87],[301,87,61],[323,48,38],[328,1,1]]
    volume(earSkin,embroidered,profile.map(([y,r,d])=>[y,r,d,s*277,-58]),(x,y)=>-44*exp(-(((x-s*277)/66)**2+((y-193)/69)**2)))
    ears.push(ear)
    blinks.push(lids(head,s,skin,brown))
    arms.push(arm(torso,s,{fur,rose,suit,trim}))
    const leg=group(scene)
    // Feet stay planted. Both shorts cover the knee joint as the torso shifts.
    volume(leg,embroidered,[[1024,75,76],[1057,94,100],[1104,89,95],[1141,78,83]].map(([y,r,d])=>[y,r,d,s*128-5,0]))
    volume(leg,embroidered,[[1097,47,62,137],[1109,83,98,137],[1137,101,126,137],[1168,116,156,147],[1209,126,166,159],[1231,123,162,160],[1243,85,144,179],[1248,1,2,182]].map(([y,r,d,o])=>[y,r,d,s*o-5,32]))
    volume(torso,embroidered,[[921,98,121],[958,109,146],[1015,116,148],[1039,109,139],[1053,76,83],[1057,1,3]].map(([y,r,d])=>[y,r,d,s*121-5,0]))
  }
  volume(torso,embroidered,[[597,112,92],[625,176,126],[663,203,155],[731,219,167],[793,228,168],[849,237,175],[894,247,185],[940,254,190],[951,251,182],[961,178,149],[965,1,1]].map(([y,r,d])=>[y,r,d,-5,0]))
  return {hips,neck,curl,arms,ears,blinks}
}


const cycle=11.6
function interval(t,a,b,c,d){
  return smooth(a,b,t)*(1-smooth(c,d,t))
}
// Time-driven choreography with follow-through at the wrists, then the ears.
// First wave both hands, rest, then greet the visitor with one hand at a time.
function gesture(rig,t,extra){
  const u=t%cycle,beat=t*TAU/cycle
  const breath=sin(beat*3)*3.3
  const lean=sin(beat*2)*.022+.031*(interval(u,4.9,5.85,7.2,8.2)-interval(u,8.1,8.95,10,10.9))
  const bounce=interval(u,.42,1.12,1.31,1.88)+interval(u,2.28,2.69,2.91,3.52)
  const shift=interval(u,3.3,3.97,4.52,5.27)
  rig.hips.position.set(7*sin(beat*2),291+breath+5*bounce-6*shift,0)
  rig.hips.rotation.set(.014*sin(beat*3),.057*sin(beat*2-.35),lean)
  rig.neck.rotation.set(.03*sin(beat*3-.5)+.061*shift,-.095*sin(beat*2-.68),.064*sin(beat*2-.7)+.03*sin(beat*4))
  rig.curl.rotation.z=.049*sin(beat*4-.5)+.05*bounce
  const blink=Math.max(...[1.75,4.29,7.88,8.22,10.85].map(at=>interval(u,at-.104,at-.011,at+.035,at+.149)))
  for(const i of [0,1]){
    const s=i*2-1
    rig.ears[i].rotation.z=.061*sin(beat*4+.64*s)+s*bounce*.08
    rig.blinks[i](blink)
    const x=(u+cycle-i*.096)%cycle
    const lift=time=>{
      const w=(time+cycle)%cycle
      return Math.max(interval(w,.05,.99,3.21,4.25),i===0?interval(w,4.93,5.91,7.14,8.16):interval(w,8.01,8.98,10.01,11.03))
    }
    const intensity=interval(x,.87,1.21,2.99,3.54)+interval(x,5.66,5.94,7.09,7.56)+interval(x,8.69,9.06,10,10.42)
    const amount=lift(x),tip=lift(x-.125)
    const wave=sin(x*7.05+.3*s)*intensity*tip
    rig.arms[i](.07+.93*amount,.065+.935*tip,wave*.78+extra*s,breath)
  }
}
export function mascot(canvas,image,ready){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
  renderer.setClearColor(0x000000,0)
  renderer.outputColorSpace=SRGBColorSpace
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFShadowMap
  const scene=new Scene(),camera=new OrthographicCamera(-722,722,1314,-130,1,4000)
  camera.position.z=2400
  const texture=new Texture(image)
  texture.colorSpace=SRGBColorSpace;texture.needsUpdate=true
  const noise=fabric()
  const rig=bear(scene,texture,noise)
  const light=new DirectionalLight(0xfffaf6,1.1)
  light.position.set(-540,1650,1430)
  light.target.position.set(0,620,0)
  light.castShadow=true
  light.shadow.mapSize.set(1024,1024)
  Object.assign(light.shadow.camera,{left:-810,right:810,bottom:-815,top:815,near:450,far:3300})
  light.shadow.normalBias=2.6;light.shadow.bias=-.0005;light.shadow.radius=3.5
  const rim=new DirectionalLight(0xffeaff,1.68)
  rim.position.set(650,600,-750)
  scene.add(light,light.target,rim,new HemisphereLight(0xfffaff,0xe8ddff,2.72))
  let dirty=true,shown=false,stopped=false,elapsed=.68,last=-1,pulse=-5
  const timer=new Timer()
  timer.connect(document)
  const observer=new ResizeObserver(()=>{dirty=true})
  observer.observe(canvas)
  const restore=()=>{dirty=true}
  const greet=()=>{pulse=elapsed}
  canvas.addEventListener('webglcontextrestored',restore)
  canvas.addEventListener('pointerdown',greet)
  function draw(){
    if(stopped||document.hidden||!canvas.clientWidth)return
    timer.update()
    elapsed+=Math.min(.08,timer.getDelta())*(reduced.matches ? .81 : 1)
    if(!dirty&&elapsed-last<1/36)return
    if(dirty){
      const size=Math.min(960,Math.ceil(canvas.clientWidth*Math.min(1.65,Math.max(1.35,window.devicePixelRatio||1))))
      renderer.setSize(size,size,false)
      dirty=false
    }
    const h=elapsed-pulse
    gesture(rig,elapsed,.45*sin(h*9)*interval(h,0,.15,.85,1.4))
    renderer.render(scene,camera)
    last=elapsed
    if(!shown){shown=true;ready()}
  }
  draw()
  renderer.setAnimationLoop(draw)
  return ()=>{
    stopped=true
    renderer.setAnimationLoop(null)
    canvas.removeEventListener('webglcontextrestored',restore)
    canvas.removeEventListener('pointerdown',greet)
    timer.dispose();observer.disconnect()
    const mats=new Set()
    scene.traverse(obj=>{if(obj.isMesh){obj.geometry.dispose();mats.add(obj.material)}})
    mats.forEach(m=>m.dispose())
    texture.dispose();noise.dispose();light.shadow.dispose();renderer.dispose()
  }
}

