import { Counter,measure,blank } from '../app/motion.ts'
import assert from 'node:assert/strict'
const frame=(a=20)=>({...blank,angle:a,valid:true,aligned:true,straight:true,single:true,level:true})
let ticks=0
function push(counter,a,n,override={}){
 let reps=0
 for(let j=0;j<n;j++)if(counter.next({...frame(a),...override},ticks+=100,90,1.5))reps++
 return reps
}
const c=new Counter()
assert.equal(push(c,100,20),0)
assert.equal(push(c,10,2),0)
assert.equal(push(c,95,12),0)
assert.equal(push(c,89,2),0)
assert.equal(push(c,100,3),1)
assert.equal(push(c,110,25),0)
assert.equal(push(c,5,1),0)
assert.equal(push(c,98,3),0)
assert.equal(push(c,100,20,{single:false}),0)
assert.equal(push(c,110,16),0)
push(c,20,1)
assert.equal(push(c,100,20,{aligned:false}),0)
assert.equal(push(c,100,20,{straight:false}),0)
push(c,100,11);ticks+=2100
assert.equal(push(c,110,10),0)
push(c,10,1)
assert.equal(push(c,100,16),1)
assert.deepEqual(c.peaks,[100,100])
assert.equal(measure([],[],0).valid,false)
const arr=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.97}))
arr[11].x=arr[23].x=.63;arr[12].x=arr[24].x=.37;arr[11].y=arr[12].y=.35;arr[23].y=arr[24].y=.68;arr[15].y=arr[16].y=.15
arr[14]={x:.18,y:.35,z:0}
assert.equal(measure([arr],[arr],1).angle,90)
assert.equal(measure([arr],[arr],1).raised,true)
assert.equal(measure([arr],[arr],1).aligned,true)
assert.equal(measure([arr],[arr],0).aligned,false)
assert.equal(measure([arr,arr],[arr,arr],1).valid,false)
arr[14]={x:.37,y:.35,z:-.24}
assert.equal(measure([arr],[arr],0).aligned,true)
arr[14].visibility=.06
assert.equal(measure([arr],[arr],0).valid,false)
console.log('OK pose directions, angle, raised hands, single person, low visibility, hold, no duplicate, interruption & tracking gap')
