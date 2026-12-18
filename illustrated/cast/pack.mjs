// Export transparent sprite grids. Rerun build.mjs --update after packing.
import {execFileSync as exec} from 'node:child_process'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const roster=JSON.parse(readFileSync('roster.json'))
const sheets=JSON.parse(readFileSync('expansion.json'))
const im=(args,input)=>exec('convert',args,{input,maxBuffer:40<<20})
const output=(name,w,h,data)=>im(['-size',w+'x'+h,'-depth','8','rgba:-','-quality','94',(name.startsWith('look')?'source/':'sheets/')+name+'.webp'],data)
const input=process.argv[2]??'source'
const targets={friends2:'friends-fall',den2:'den-fall',young2:'young-fall',steeds2:'steeds-fall',village2:'village-fall'}
roster.village={farmer:1,bard:1,boy:1,sheep:1,hen:1,goat:1}
const selected=process.argv.slice(3);
for(const filename of readdirSync(input).sort()){
 if(selected.length&&!selected.includes(filename))continue
 if(!/^(look(?:10|[1-9])|world[1-8]|loot[1-6]|petgear|friends2|den2|young2|steeds2|village2)\.png$/.test(filename))continue
 const key=filename.split('.')[0],name=targets[key]??key
 const file=input+'/'+filename
 const [w,h]=im([file,'-format','%w %h','info:']).toString().split(' ').map(Number)
 const data=im([file,'-depth','8','rgba:-'])
 if(data[3]>15)for(let k=0;k<data.length;k+=4)data[k+3]=Math.min(data[k+3],Math.max(0,Math.min(255,(230-Math.min(data[k],data[k+1],data[k+2]))*6)))
 if(key==='look3')for(let k=3;k<data.length;k+=4)data[k]=Math.max(0,Math.min(255,(data[k]-174)*3.25))
 const group=roster[name.split('-')[0]]
 const [cols,rows]=group?[2,Object.keys(group).length]:key.startsWith('look')?[3,[0,5,5,5,6,4,4,4,5,5,4][Number(key.slice(4))]]:[4,4]
 function cuts(n,size,ink){
 const a=[0]
 for(let i=1;i<n;i++){
 let best=Infinity,at
 for(let j=Math.floor((i-.33)*size/n);j<(i+.33)*size/n;j++){
 const cost=ink[j]*3+ink[j-1]+ink[j+1]+Math.abs(j-size*i/n)*.04
 if(cost<best){best=cost;at=j}
 }

 a.push(at)
 }
 return [...a,size]
 }
 function hist(lo,hi,vertical){
 let v=new Uint32Array(vertical?h:w)
 for(let y=lo;y<hi;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>64)v[vertical?y:x]++
 return v
 }
 let ys=cuts(rows,h,hist(0,h,true)),frames=[]
 if(key==='look1'&&h===1536)ys[4]=1068
 const bounds=[]
 if(name.endsWith('-fall')){
 for(let c=0;c<2;c++){
 const ink=new Uint32Array(h)
 for(let y=0;y<h;y++)for(let x=c*w/2;x<(c+1)*w/2;x++)if(data[(y*w+x)*4+3]>90)ink[y]++
 bounds.push(cuts(rows,h,ink))
 }
 }
 let W=w+cols*12,H=h+rows*54,buf=Buffer.alloc(W*H*4)
 
 // Trace the lowest-alpha path through overlapping row bounds without rescaling either figure.
 function seam(y0,left,right){
  if(y0===0||y0===h)return ()=>y0
  let scores=Array(41).fill(0),table=[]
  for(let x=left;x<right;x++){
   let prev=[]
   scores=scores.map((_,i)=>{
    let q=i
    for(const n of [i-1,i+1])if(scores[n]+.1<scores[q])q=n
    prev.push(q)
    let y=y0+i-20
    return scores[q]+Math.abs(i-20)*.05+data[4*(y*w+x)+3]+data[4*((y-1)*w+x)+3]
   })
   table.push(prev)
  }
  let i=scores.indexOf(Math.min(...scores)),path=[]
  for(let x=right-1;x>=left;x--){path[x]=y0+i-20;i=table[x-left][i]}
  return x=>path[x]??y0
 }
 for(let r=0;r<rows;r++){
 let xs=cuts(cols,w,hist(ys[r],ys[r+1],false))
 for(let c=0;c<cols;c++){
 let l=w,t=h,b=0,a=0; const limits=bounds[c]??ys
 
 const top=seam(limits[r],xs[c],xs[c+1]), bottom=seam(limits[r+1],xs[c],xs[c+1])
 for(let x=xs[c];x<xs[c+1];x++)for(let y=top(x);y<bottom(x);y++){
 let k=(y*w+x)*4
 if(data[k+3]<28)continue
 l=Math.min(l,x);a=Math.max(a,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 let x=l+6+c*12,y=t+6+r*54
 for(let i=l;i<=a;i++)for(let j=top(i);j<bottom(i);j++){
 if(j>=t&&j<=b)buf.writeUInt32LE(data.readUInt32LE((j*w+i)*4),((j-t+y)*W+x+i-l)*4)
 }
 frames.push({x,y,w:a-l+1,h:b-t+1,px:Math.round((a-l+1)/2),py:b-t})
 }
 }
 output(name,W,H,buf);sheets[name]=frames
}
writeFileSync('expansion.json',JSON.stringify(sheets,null,2)+'\n')
