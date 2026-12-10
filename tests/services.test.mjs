import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { supabaseServices, validateService, ServiceDataError } from '../server/data/supabase-services.ts'
import { dentalServices } from '../app/utils/clinical.ts'
const config = { url:'https://test.supabase.co',secretKey:'sb_secret_test_private' }
const item = {id:1,name:'Cirugía bucal',price:null,active:true,version:1}
const response = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json',...headers}})

test('catalog validates null prices distinctly from zero and rejects invalid monetary input',()=> {
  assert.deepEqual(validateService({name:'  Cirugía bucal ',price:null,active:true}),{name:'Cirugía bucal',price:null,active:true})
  assert.equal(validateService({...item,price:0}).price,0)
  assert.equal(validateService({...item,price:125.35}).price,125.35)
  for(const price of [-1,NaN,Infinity,1.111,1000001,'10',undefined]) assert.throws(()=>validateService({...item,price}),ServiceDataError)
  for(const input of [null,[],{...item,name:' '},{...item,name:'x'.repeat(201)},{...item,active:'true'}]) assert.throws(()=>validateService(input),ServiceDataError)
})
test('seed contains exactly the 30 distinct services from the clinical form, without fabricated prices',()=> {
  const sql = readFileSync(new URL('../supabase/migrations/20261210073345_create_crm_services.sql',import.meta.url),'utf8')
  assert.equal(dentalServices.length,30)
  assert.equal(new Set(dentalServices).size,30)
  for(const name of dentalServices) assert.ok(sql.includes(`('${name}')`))
  assert.match(sql,/insert into public.crm_dental_services \(name\)/)
  assert.match(sql,/enable row level security/)
  assert.match(sql,/from public, anon, authenticated/)
  assert.match(sql,/on conflict do nothing/)
})
test('list reads all pages and only exposes safe service fields', async()=> {
  let calls=0
  const db=supabaseServices(config,async(url,init)=> {
    assert.equal(new URL(url).pathname,'/rest/v1/crm_dental_services')
    assert.equal(init.headers.apikey,config.secretKey)
    assert.equal(init.headers.Authorization,undefined)
    assert.equal(new URL(url).searchParams.get('offset'),String(calls))
    calls++
    return response([{...item,id:calls,price:calls===1?'25.50':null,created_at:'private-extra'}],200,{'content-range':`${calls-1}-${calls-1}/2`})
  })
  const services=await db.list(); assert.equal(services.length,2); assert.equal(services[0].price,25.5); assert.equal(services[0].created_at,undefined)
})
test('create validates before sending, requests confirmed rows and reports duplicates safely',async()=> {
  let sent
  const db=supabaseServices(config,async(url,init)=> {sent=JSON.parse(init.body);assert.equal(init.method,'POST');return response([{...item,...sent}])})
  await db.create(item); assert.deepEqual(sent,{name:item.name,price:null,active:true})
  await assert.rejects(()=>db.create({...item,price:-1}),error=>error.statusCode===400)
  const duplicate=supabaseServices(config,async()=>response({code:'23505',message:'secret internal details'},409))
  await assert.rejects(()=>duplicate.create(item),error=>error.statusCode===409 && !error.message.includes('secret'))
})
test('updates compare versions and never silently overwrite another session',async()=> {
  const db=supabaseServices(config,async(url,init)=> {
    assert.equal(new URL(url).searchParams.get('version'),'eq.1')
    assert.equal(JSON.parse(init.body).version,2)
    return response([])
  })
  await assert.rejects(()=>db.update(1,{...item,price:30},1),error=>error.statusCode===409)
  await assert.rejects(()=>db.update(1,item,0),error=>error.statusCode===400)
})
test('public credentials and missing tables produce actionable errors without leaking remote details',async()=> {
  assert.throws(()=>supabaseServices({...config,secretKey:'sb_publishable_public'}),error=>error.statusCode===503)
  const db=supabaseServices(config,async()=>response({code:'PGRST205',message:'do not expose'},404))
  await assert.rejects(()=>db.list(),error=>error.statusCode===503 && error.message.includes('migración') && !error.message.includes('do not expose'))
})
