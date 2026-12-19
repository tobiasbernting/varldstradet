import {sync,status,columns} from './existing.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const labels=(...names)=>names.map(name=>({name}))
const rows=process.argv[2]?JSON.parse(readFileSync(process.argv[2])):[{number:148,node_id:'demo',labels:labels('astra-dev','ready'),state:'open'}]
const field={id:'status',options:[...columns.values(),'Done','Needs triage'].map(name=>({name,id:name}))}
const db=new Map()
function write(query,{input}){
  if(query.includes('addProjectV2ItemById')){
    assert(!db.has(input.contentId))
    const item={id:input.contentId}
    db.set(item.id,item)
    return {addProjectV2ItemById:{item}}
  }
  assert.equal(input.fieldId,field.id)
  db.get(input.itemId).fieldValueByName={name:input.value.singleSelectOptionId}
}
const apply=items=>sync('board',field,items,()=>new Map(db),write)
const count=rows.filter(status).length
assert(count>0)
assert.equal(apply(rows),count)
assert.equal(apply(rows),0)
for(const row of rows.filter(status)){
  for(const [key,name] of columns){
    const sample={...row,state:'open',labels:labels('integration',key)}
    apply([sample])
    assert.equal(db.get(row.node_id).fieldValueByName.name,name)
    apply([{...sample,state:'closed'}])
    assert.equal(db.get(row.node_id).fieldValueByName.name,'Done')
  }
  apply([{...row,state:'open',labels:labels('astra-art','ready','blocked')}])
  assert.equal(db.get(row.node_id).fieldValueByName.name,'Needs triage')
}
assert.equal(status({labels:labels('ready')}),null)
assert.equal(status({pull_request:{},labels:labels('integration','ready')}),null)
assert.equal(db.size,count)
console.log('Passed with '+count+' simulated cards')
