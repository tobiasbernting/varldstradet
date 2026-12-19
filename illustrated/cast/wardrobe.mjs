import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const {sets,pieces,pets}=JSON.parse(readFileSync('catalog.json'))
const order=[
 'draugvakt_hat frostbrost_hat volvaljus_hat havsvolva_hat bjornbarsark_hat',
 'smedensglod_hat askmagiker_hat skuggornas_hat lokeslek_hat huginmunin_hat',
 'draugvakt_weapon volvaljus_weapon havsvolva_weapon bjornbarsark_weapon smedensglod_weapon',
 'askmagiker_weapon skuggornas_weapon sig_mjolner sig_gungner sig_frostbett sig_surtsvard',
 'draugvakt_offhand frostbrost_offhand lokeslek_offhand havsvolva_amulet',
 'askmagiker_amulet lokeslek_amulet huginmunin_amulet jarnsvard',
 'volvaljus_cloak skuggornas_cloak lokeslek_cloak huginmunin_cloak',
 'draugvakt_shirt frostbrost_shirt volvaljus_shirt havsvolva_shirt bjornbarsark_shirt',
 'smedensglod_shirt askmagiker_shirt skuggornas_shirt lokeslek_shirt huginmunin_shirt',
 'frostbrost_shoulders bjornbarsark_shoulders smedensglod_shoulders huginmunin_shoulders'
]
const sockets={hat:'head',weapon:'hand',offhand:'offhand',amulet:'chest',shirt:'chest',cloak:'back',shoulders:'shoulders'}
const facings=['down','right','up']
const classes={vaktare:[1.08,1.02],helare:[.87,1.12],krigare:[1.16,.98],magiker:[.93,1.08]}
const readImage=path=>{
 const w=Number(execFileSync('identify',['-format','%w',path]))
 const pixels=execFileSync('convert',[path,'-depth','8','rgba:-'],{maxBuffer:32<<20})
 return {w,pixels}
}
// Locate the painted handle at its measured height, avoiding bowstrings.
function grip(image,f,height,first=false){
 let y=Math.round(height*f.h),runs=[]
 for(let i=0;i<f.w;i++){
 const ix=((f.y+y)*image.w+f.x+i)*4
 if(image.pixels[ix+3]<120)continue
 if(runs.at(-1)?.[1]===i-1)runs.at(-1)[1]=i
 else runs.push([i,i])
 }
 if(!first)runs.sort(([a,b],[c,d])=>d-c-(b-a))
 const [a,b]=runs.find(([a,b])=>b-a>2)??runs[0]??[0,f.w-1]
 f.grip=[f.px=Math.round((a+b)/2),f.py=y]
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
// Shade each fabric with the set's dark, main, light and trim colours, retaining ink and brush detail.
function ramp(pal){
 const stops=[[12,10,19],...['dark','main','light','trim'].map(k=>rgb(pal[k])),[255,250,231]]
 return Array.from({length:256},(_,i)=>{
 const t=i/51,n=Math.min(4,Math.floor(t))
 return stops[n].map((v,k)=>v+(stops[n+1][k]-v)*(t-n))
 })
}
export function wardrobe(atlas,equipment,cast){
 const looks={},petLooks={}
 const heights=[.79,.74,.72,.81,.76,.53,.81,.7,.72,.8,.42,.71,.79,.7,.52,.81,.7,.37,.71,.72,.51,.57,.79,.72,.72,.5]
 const originals=JSON.parse(readFileSync('layers.json')).weapon
 for(const name of ['gear','weapons']){
 const img=readImage('sheets/'+name+'.webp')
 originals.forEach((id,i)=>{
 const f=equipment[id]
 if(f.sheet===name+'.webp'&&id!=='jarnsvard')grip(img,f,heights[i],id.endsWith('bage'))
 })
 }
 for(const [index,row] of order.entries()){
 const name='look'+(index+1)
 const source=readImage('source/'+name+'.webp')
 const tasks=[]
 row.split(' ').forEach((id,i)=>{
 const [set,part]=id.split('_'),slot=set==='sig'||id==='jarnsvard'?'weapon':part
 const tailored=['shirt','cloak','shoulders'].includes(slot)
 const owners=tailored?(sets[set].cls?[sets[set].cls]:Object.keys(classes)):[null]
 for(const owner of owners) tasks.push({id,set,slot,owner,i})
 })
 const pitch=168,width=9*pitch,H=tasks.length*pitch
 const pixels=Buffer.alloc(width*H*4)
 const sheet='wardrobe-'+(index+1)+'.webp'
 tasks.forEach(({id,set,slot,owner,i},r)=>{
 const socket=sockets[slot],views={}
 const colours=sets[set]?['base','svar','extrem']:['base']
 const versions=colours.map((way,variant)=>{
 const palette=variant?ramp(sets[set][way]):null
 const parts={}
 facings.forEach((dir,d)=>{
 const f=atlas[name][3*i+d]
 let w=f.w,h=f.h
 // Fit the painted panel to the class silhouette, keeping the side narrower.
 if(owner){
 const [breadth,length]=classes[owner]
 w=({shirt:99,cloak:134,shoulders:155})[slot]*breadth*(d===1?.71:1)
 h=({shirt:108,cloak:151,shoulders:53})[slot]*length
 }
 const scale=156/Math.max(w,h)
 w=Math.max(1,Math.round(w*scale));h=Math.max(1,Math.round(h*scale))
 const x=(variant*3+d)*pitch+6,y=r*pitch+6
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
 const a=((f.y+Math.floor((v+.5)*f.h/h))*source.w+f.x+Math.floor((u+.5)*f.w/w))*4
 const b=((y+v)*width+x+u)*4
 const raw=source.pixels
 if(!raw[a+3])continue
 if(!palette)pixels.writeUInt32LE(raw.readUInt32LE(a),b)
 else{
 const tone=palette[Math.round((raw[a]*3+raw[a+1]*6+raw[a+2])/10)]
 for(let k=0;k<3;k++)pixels[b+k]=Math.round(.88*tone[k]+.12*raw[a+k])
 pixels[b+3]=raw[a+3]
 }
 }
 const crop={sheet,x,y,w,h,px:Math.round(w*(slot==='cloak'&&d===1?.72:.5)),py:Math.round(h*({hat:.82,cloak:.12,shirt:.38,shoulders:.38}[slot]??.5))}
 if(slot==='weapon'||slot==='offhand')grip({w:width,pixels},crop,slot==='offhand'?.5:id.includes('svard')||['draugvakt_weapon','sig_frostbett','sig_surtsvard'].includes(id)?.8:.7)
 if(owner)crop.scale=Number((cast[owner].views[dir].height*({shirt:.37,cloak:.61,shoulders:.18})[slot]*classes[owner][1]/h).toFixed(4))
 parts[dir]=crop
 })
 return {...parts.down,views:parts}
 })
 const entry={...versions[0],socket}
 if(versions.length>1)entry.ways={svar:versions[1],extrem:versions[2]}
 if(id==='jarnsvard')equipment[id]=entry
 else{
 if(owner)looks[id+'@'+owner]=entry
 looks[id]??=entry
 }
 })
 execFileSync('convert',['-size',width+'x'+H,'-depth','8','rgba:-','-quality','91','sheets/'+sheet],{input:pixels})
 }
 for(const id of pieces)assert(looks[id],id)
 pets.forEach((id,i)=>{
 const f=atlas.petgear[i],socket=id.split('_').at(-1)
 petLooks[id]={...f,sheet:'petgear.webp',socket,py:Math.round(f.h*(socket==='head'?.84:.5))}
 })
 return {looks,petLooks}
}
