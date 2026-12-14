// A tailored two-piece sport shirt with a soft knit collar, bound sleeves and twin piping.
import {BufferGeometry,Float32BufferAttribute,Mesh,MeshPhysicalMaterial,Color,Vector3,DoubleSide,Group,TubeGeometry,CatmullRomCurve3,MeshStandardMaterial} from 'three'
const vec=(x,y,z)=>new Vector3(x,y,z)
const plain=new Color('#8044cf'), navy=new Color('#4a278c'), trim=new Color('#e6ddff')
function profile(rows,t){
  const i=Math.min(rows.length-2,Math.floor(t)), x=t-i
  const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,rows.length-1)]
  return b.map((v,j)=>.5*(2*v+(c[j]-a[j])*x+(2*a[j]-5*v+4*c[j]-d[j])*x*x+(-a[j]+3*v-3*c[j]+d[j])*x*x*x))
}
function knit(rows,place,radial=86){
  const g=new BufferGeometry(),pos=[],cols=[],indices=[]
  const n=(rows.length-1)*6
  for(let i=0;i<=n;i++){
    const ring=profile(rows,i/6)
    for(let j=0;j<radial;j++){
      const v=place(ring,j/radial*Math.PI*2,i/n)
      pos.push(v[0],v[1],v[2]);cols.push(v[3].r,v[3].g,v[3].b)
      if(i<n){
        const q=i*radial+j,k=i*radial+(j+1)%radial
        indices.push(q,k,q+radial,q+radial,k,k+radial)
      }
    }
  }
  g.setIndex(indices);g.setAttribute('position',new Float32BufferAttribute(pos,3));g.setAttribute('color',new Float32BufferAttribute(cols,3));g.computeVertexNormals()
  const m=new Mesh(g,new MeshPhysicalMaterial({vertexColors:true,roughness:.84,sheen:.28,sheenRoughness:.72,sheenColor:0xe6d6ff,side:DoubleSide}))
  m.castShadow=true;m.receiveShadow=true
  return m
}
const torso=[
 [.813,.175,.117,.03],[.818,.178,.119,.03],[.831,.177,.118,.030],[.847,.172,.118,.031],[.87,.163,.112,.036],
 [.919,.143,.102,.046],[.96,.139,.099,.05],[.998,.138,.101,.052],[1.028,.141,.104,.051],
 [1.061,.146,.106,.047],[1.094,.151,.108,.041],[1.12,.156,.104,.037],[1.151,.16,.099,.032],
 [1.184,.166,.09,.026],[1.214,.176,.084,.02],[1.234,.17,.075,.019],[1.25,.143,.067,.02],
 [1.264,.114,.067,.021],[1.276,.092,.065,.022],[1.283,.073,.058,.028],[1.286,.064,.053,.031],[1.293,.062,.052,.032],[1.294,.058,.05,.032],[1.292,.05,.043,.032],[1.29,.02,.021,.032]
]
const sleeve=[[-.062,.005],[-.057,.023],[-.046,.041],[-.029,.055],[0,.062],[.035,.061],[.07,.057],[.095,.0535],[.122,.051],[.147,.049],[.152,.050],[.157,.05],[.162,.05],[.166,.049],[.167,.043],[.165,.03],[.16,.015]]
function bodySection([y,w,d,center],phi){
  const s=Math.sin(phi),c=Math.cos(phi),lon=Math.abs(s)
  const lower=Math.exp(-Math.pow((y-.922)/.087,2))
  const slant=Math.sin(phi*3+1.1)
  const ripple=.0009*Math.sin(11*phi+3*y)*Math.sin(9*phi-y)+lower*(.0027*Math.cos(132*y+slant*2.6)+.0016*Math.cos(217*y-5*lon+slant)+.0015*Math.sin(12*phi-15*y))
  const chest=Math.exp(-Math.pow((y-1.122)/.064,2))*Math.max(0,c)
  const cut=Math.min(1,Math.max(0,(y-1.241)*40))
  // Lower the front seam where the bound neck meets the collarbone.
  const neck=cut*Math.pow(Math.max(0,c),2)*.016
  const fabric=plain.clone().lerp(navy,Math.max(0,lon-.86)*2)
  if(y<.827||y>1.269)fabric.copy(navy)
  if(lon>.949&&y<1.178&&y>.83)fabric.lerp(navy,.57)
  if((y>1.275&&y<1.277)||(y>.823&&y<.825))fabric.copy(trim)
  return [(w+ripple)*s,y-neck,(d+ripple)*c+center+.008*chest*Math.sin(3*phi)**2,fabric]
}
export function sportswear(root){
  const shirt=knit(torso,bodySection,112)
  const cloth=shirt.geometry.attributes.position,rest=cloth.array.slice()
  root.add(shirt)
  // White stitched heartbeat emblem follows the curved front of the top.
  const stitches=[[-.018,0],[-.007,0],[-.003,.009],[.003,-.008],[.007,.002],[.011,0],[.017,0]].map(([dx,dy])=>{
    const r=profile(torso,13+dy*31)
    const [x,y,z]=bodySection(r,Math.asin((.06+dx)/r[1]))
    return vec(x,y,z+.0022)
  })
  const embroidery=new Mesh(new TubeGeometry(new CatmullRomCurve3(stitches),48,.0018,8,false),new MeshStandardMaterial({color:0xffffff}))
  root.add(embroidery)
  const sleeves=[-1,1].map(sign=>{
    const top=knit(sleeve,([h,r],phi)=>{
      const fold=Math.exp(-Math.pow((h-.073)/.03,2))*(.0015*Math.cos(h*195+Math.sin(phi)*2)+.001*Math.cos(4*phi+h*150))
      const panel=Math.abs(Math.sin(phi+.35*h))
      const color=h>.145?navy:plain.clone().lerp(navy,.33*Math.max(0,(panel-.88)/.12))
      return [Math.sin(phi)*(r+fold),h,Math.cos(phi)*(r+fold),(h>.149&&h<.153)||(h>.157&&h<.16)?trim:color]
    },72)
    root.add(top)
    return top
  })
  return (bones,t)=>{
    const breathing=1+.005*Math.sin(t*1.7)
    shirt.scale.z=embroidery.scale.z=breathing
    sleeves.forEach((m,i)=>{
      const name=i===0?'Right':'Left'
      const here=bones[name+'Arm'].getWorldPosition(new Vector3())
      const dir=bones[name+'ForeArm'].getWorldPosition(new Vector3()).sub(here).normalize()
      m.position.copy(here);m.quaternion.setFromUnitVectors(vec(0,1,0),dir)
      const lift=Math.max(0,dir.y+1)*.5
      for(let j=0;j<cloth.count;j++){
        const x=rest[3*j],y=rest[3*j+1]
        if((x<0)!==(i===0))continue
        const pull=Math.exp(-(((Math.abs(x)-.153)/.07)**2+((y-1.22)/.082)**2))
        cloth.setY(j,y+lift*(pull*.041+.014*Math.max(0,Math.min(1,(1.18-y)*8))))
      }
    })
    cloth.needsUpdate=true
    shirt.geometry.computeVertexNormals()
  }
}
