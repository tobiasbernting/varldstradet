export const columns = new Map([
  ['ready','Ready'], ['in-progress','In progress'], ['awaiting-merge','Awaiting merge'],
  ['ready-for-test','Ready for test'], ['blocked','Blocked']
])
export function status(issue) {
  const labels = issue.labels.map(l=>l.name)
  if (issue.pull_request || !labels.some(l=>['astra-dev','astra-art','integration'].includes(l))) return null
  if (issue.state==='closed') return 'Done'
  const selected = labels.filter(l=>columns.has(l))
  return selected.length===1 ? columns.get(selected[0]) : 'Needs triage'
}

import {execFileSync} from 'node:child_process'
import {realpathSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const owner='tobiasbernting', repo='varldstradet', title='Världsträdet v2'
const file=fileURLToPath(import.meta.url)
function run(cmd,args,input){
  return execFileSync(cmd,args,{input,encoding:'utf8',maxBuffer:32*1024*1024}).trim()
}
function gql(query,variables={}){
  const res=JSON.parse(run('gh',['api','--hostname','github.com','graphql','--input','-'],JSON.stringify({query,variables})))
  if(res.errors) throw Error(JSON.stringify(res.errors))
  return res.data
}
function* pages(query,select,params={}){
  let after=null
  do {
    const {nodes,pageInfo}=select(gql(query,{...params,after}))
    yield* nodes
    after=pageInfo.hasNextPage?pageInfo.endCursor:null
  } while(after)
}
const info='pageInfo{hasNextPage endCursor}'
const props='id title number url closed viewerCanUpdate'
const options=['Ready','In progress','Awaiting merge','Ready for test','Blocked','Done','Needs triage']
const colors=['BLUE','YELLOW','PURPLE','ORANGE','RED','GREEN','GRAY']
function project(create){
  const {viewer,repository}=gql('query{viewer{id login} repository(owner:"tobiasbernting",name:"varldstradet"){id}}')
  if(viewer.login!==owner) throw Error('Use the tobiasbernting GitHub account')
  const existing=[...pages('query($after:String){repository(owner:"tobiasbernting",name:"varldstradet"){projectsV2(first:50,after:$after){nodes{'+props+' owner{...on User{login}}} '+info+'}}}',d=>d.repository.projectsV2)]
    .filter(p=>[title,title+' · Development'].includes(p.title) && p.owner.login===owner)
  if(existing.length>1 || existing[0]?.closed) throw Error('Check duplicate or closed boards before continuing')
  if(!existing.length && !create) throw Error("Run --once to set up the linked board")
  return existing[0] ?? gql('mutation($input:CreateProjectV2Input!){createProjectV2(input:$input){projectV2{'+props+'}}}',{input:{ownerId:viewer.id,repositoryId:repository.id,title}}).createProjectV2.projectV2
}
function details(id){
  const p=gql('query($id:ID!){node(id:$id){...on ProjectV2{fields(first:50){nodes{...on ProjectV2FieldCommon{id name} ...on ProjectV2SingleSelectField{options{id name color description}}}} views(first:50){nodes{name layout number}}}}}',{id}).node
  const fields=p.fields.nodes
  return {field:fields.find(f=>f.name==='Status'),labels:fields.find(f=>f.name==='Labels'),view:p.views.nodes.find(v=>v.name==='Team board' && v.layout==='BOARD_LAYOUT')}
}
function setup(p){
  if(!p.viewerCanUpdate) throw Error('Projects write access required')
  let {field,labels,view}=details(p.id)
  if(!field?.options || !labels) throw Error('Expected GitHub Status and Labels fields')
  if(options.some(n=>!field.options.some(o=>o.name===n))){
    const old=field.options
    const singleSelectOptions=options.map((name,i)=>{
      const prev=old.find(o=>o.name===name) ?? (name==='Ready'?old.find(o=>o.name==='Todo'):null)
      return {id:prev?.id,name,color:colors[i],description:prev?.description||name}
    })
    for(const o of old) if(!singleSelectOptions.some(x=>x.id===o.id)) singleSelectOptions.push({...o,description:o.description||o.name})
    gql('mutation($input:UpdateProjectV2FieldInput!){updateProjectV2Field(input:$input){clientMutationId}}',{input:{fieldId:field.id,singleSelectOptions}})
    field=details(p.id).field
  }
  if(!view){
    view=gql('mutation($input:CreateProjectV2ViewInput!){createProjectV2View(input:$input){projectV2View{number}}}',{input:{projectId:p.id,name:'Team board',layout:'BOARD_LAYOUT',configuration:{visibleFieldIds:[labels.id]}}}).createProjectV2View.projectV2View
  }
  console.log(p.url+'/views/'+view.number)
  return field
}
function cards(id){
  const items=pages('query($id:ID!,$after:String){node(id:$id){...on ProjectV2{items(first:100,after:$after){nodes{id content{...on Issue{id}} fieldValueByName(name:"Status"){...on ProjectV2ItemFieldSingleSelectValue{name}}} '+info+'}}}}',d=>d.node.items,{id})
  return new Map([...items].filter(i=>i.content?.id).map(i=>[i.content.id,i]))
}
function issues(){
  const all=[]
  for(let page=1;;page++){
    const batch=JSON.parse(run('gh',['api','--hostname','github.com','repos/'+owner+'/'+repo+'/issues?state=all&per_page=100&page='+page]))
    all.push(...batch.filter(status))
    if(batch.length<100) return all
  }
}
export function sync(id,field,rows,read=cards,write=gql){
  const existing=read(id)
  let changed=0
  for(const row of rows){
    const target=status(row)
    if(!target) continue
    const item=existing.get(row.node_id)
    if(item?.fieldValueByName?.name===target) continue
    const option=field.options.find(o=>o.name===target)
    if(!option) throw Error('Missing column '+target)
    const itemId=item?.id ?? write('mutation($input:AddProjectV2ItemByIdInput!){addProjectV2ItemById(input:$input){item{id}}}',{input:{projectId:id,contentId:row.node_id}}).addProjectV2ItemById.item.id
    write('mutation($input:UpdateProjectV2ItemFieldValueInput!){updateProjectV2ItemFieldValue(input:$input){clientMutationId}}',{input:{projectId:id,itemId,fieldId:field.id,value:{singleSelectOptionId:option.id}}})
    console.log('#'+row.number,target)
    changed++
  }
  if(changed){
    const fresh=read(id)
    for(const row of rows) if(status(row) && fresh.get(row.node_id)?.fieldValueByName?.name!==status(row)) throw Error('Check card #'+row.number)
  }
  return changed
}
if(process.argv[1] && realpathSync(process.argv[1])===file){
  const mode=process.argv[2]
  if(mode==='--preview'){
    for(const row of issues()) console.log(row.number,status(row))
  } else if(mode==='--sync' || mode==='--once'){
    const p=project(mode==='--once')
    const field=mode==='--once'?setup(p):details(p.id).field
    const rows=issues()
    console.log(sync(p.id,field,rows)+' updated across '+rows.length+' tracked issues')
  } else throw Error('Choose --preview, --once or --sync')
}
