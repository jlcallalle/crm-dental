import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { validatePaymentInput, validateStoredPayments, paymentSessions } from '../server/data/payment-validation.ts'
import { supabasePatients } from '../server/data/supabase-patients.ts'
import { solesToCents, paymentViews, paymentCsv } from '../app/utils/payments.ts'
const config={url:'https://test.supabase.co',secretKey:'sb_secret_unit_fake'}
const base={requestId:randomUUID(),patientId:1,date:'2026-12-11',kind:'advance',method:'efectivo',amountCents:5029,appointmentIds:[],notes:'  Abono de prueba  '}
const record=(extra={})=>({id:randomUUID(),date:'2026-12-11',kind:'advance',method:'efectivo',amountCents:5029,unitAmountCents:null,appointmentIds:[],sessions:[],notes:'Abono de prueba',createdAt:'2026-12-11T12:00:00Z',createdBy:'user-test',...extra})
const patient={name:'Paciente de prueba',birthday:'1990-01-01',dni:'12345678'}
const row=(data=patient,version=1)=>({id:1,data_json:data,created_on:'2026-01-01',updated_at:'2026-12-11T12:00:00Z',version})
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}})

test('money uses exact integer cents and rejects zero, negatives and excess decimals',()=>{
  for(const [input,expected] of [['50.29',5029],['0.10',10],['1,25',125],[50,5000],['1000000',100000000]]) assert.equal(solesToCents(input),expected)
  for(const input of ['0','-2','0.001','1e3','NaN','1000001','']) assert.equal(solesToCents(input),null)
})
test('advance and appointment inputs compute totals on the server and reject invalid data',()=>{
  assert.equal(validatePaymentInput(base,'2026-12-11').notes,'Abono de prueba')
  assert.equal(validatePaymentInput({...base,method:undefined},'2026-12-11').method,'not_recorded')
  const input={...base,kind:'session',appointmentIds:[1,2],unitAmountCents:5029,amountCents:1}
  assert.equal(validatePaymentInput(input,'2026-12-11').amountCents,10058)
  for(const changes of [{patientId:0},{requestId:'bad'},{date:'2026-12-12'},{date:'2026-02-30'},{kind:'package'},{method:'inventado'},{amountCents:0},{amountCents:1.5},{appointmentIds:[1]},{notes:'x'.repeat(1001)}]) assert.throws(()=>validatePaymentInput({...base,...changes},'2026-12-11'))
  for(const appointmentIds of [[],[1,1],[0]]) assert.throws(()=>validatePaymentInput({...input,appointmentIds},'2026-12-11'))
})
test('manual quantity calculates and preserves totals while retaining older direct payments',()=>{
  const input={...base,sessionCount:3,unitAmountCents:1029,amountCents:1}
  const validated=validatePaymentInput(input,'2026-12-11')
  assert.equal(validated.amountCents,3087)
  assert.equal(validated.sessionCount,3)
  assert.equal(validated.unitAmountCents,1029)
  const receipt=record({...validated})
  assert.equal(validateStoredPayments([receipt])[0].sessionCount,3)
  assert.throws(()=>validateStoredPayments([{...receipt,amountCents:3088}]))
  for(const sessionCount of [0,-1,1.5,1001,'3',null]) assert.throws(()=>validatePaymentInput({...input,sessionCount},'2026-12-11'))
  assert.throws(()=>validatePaymentInput({...input,unitAmountCents:undefined},'2026-12-11'))
  assert.throws(()=>validatePaymentInput({...input,unitAmountCents:100000000},'2026-12-11'))
  assert.equal(validateStoredPayments([record()])[0].amountCents,5029)
  const csv=paymentCsv(paymentViews([{...patient,id:1,payments:[receipt]}]))
  assert.ok(csv.includes('30.87'))
  assert.ok(csv.includes('10.29'))
})

test('session payment cannot reference another patient, cancelled or missed appointments',()=>{
  const appointments=[{id:1,patientId:1,date:'2026-12-11',time:'09:00',treatment:'Control',dentist:'Profesional',status:'asistio'}]
  assert.equal(paymentSessions(appointments,1,[1])[0].treatment,'Control')
  assert.throws(()=>paymentSessions(appointments,2,[1]))
  assert.throws(()=>paymentSessions(appointments,1,[2]))
  for(const status of ['cancelada','no_asistio']) assert.throws(()=>paymentSessions([{...appointments[0],status}],1,[1]))
})
test('stored ledger validates receipts and immutable appointment snapshots',()=>{
  assert.deepEqual(validateStoredPayments(undefined),[])
  const receipt=record()
  assert.deepEqual(validateStoredPayments([receipt]),[receipt])
  assert.equal(validateStoredPayments([record({method:'not_recorded'})])[0].method,'not_recorded')
  for(const value of [[null],[record({amountCents:-1})],[record({createdAt:'invalid'})],[record({sessions:[{}]})],[receipt,receipt]]) assert.throws(()=>validateStoredPayments(value))
})
test('registration is version-checked, idempotent and preserved by patient edits and archival',async()=>{
  let stored=row(),patches=0
  const db=supabasePatients(config,async(url,options)=>{
    if(options.method==='GET') return response([stored])
    patches++
    assert.equal(url.searchParams.get('version'),`eq.${stored.version}`)
    stored={...stored,...JSON.parse(options.body)}
    return response([stored])
  })
  const receipt=record()
  assert.equal((await db.appendPayment(1,receipt)).payments.length,1)
  assert.equal((await db.appendPayment(1,{...receipt,createdAt:'2026-12-11T13:00:00Z'})).payments.length,1)
  assert.equal(patches,1)
  await assert.rejects(()=>db.appendPayment(1,{...receipt,amountCents:6000}),error=>error.statusCode===409)
  await assert.rejects(()=>db.update(1,{payments:[]},2),error=>error.statusCode===400)
  await assert.rejects(()=>db.create({...patient,payments:[receipt]}),error=>error.statusCode===400)
  assert.equal((await db.update(1,{phone:'999999999'},2)).payments[0].id,receipt.id)
  assert.equal((await db.setDeleted(1,3,true)).payments[0].id,receipt.id)
})
test('racing patient updates reject a payment without simulating a successful receipt',async()=>{
  const db=supabasePatients(config,async(url,options)=>response(options.method==='GET'?[row()]:[]))
  await assert.rejects(()=>db.appendPayment(1,record()),error=>error.statusCode===409)
})
test('a paid appointment cannot be charged twice under different payment identifiers',async()=>{
  const session={id:8,date:'2026-12-11',time:'09:00',treatment:'Control',dentist:'Profesional',consultingRoom:'Consultorio 1'}
  const paid=record({kind:'session',unitAmountCents:5029,appointmentIds:[8],sessions:[session]})
  const db=supabasePatients(config,async()=>response([row({...patient,payments:[paid]})]))
  await assert.rejects(()=>db.appendPayment(1,{...paid,id:randomUUID()}),error=>error.statusCode===409)
})
test('history includes legacy clinical receipts and archived patients, and uses receipt dates',()=>{
  const owner={...patient,id:1,deletedAt:'2026-12-11',payments:[record()],clinicalRecord:{evolution:[{id:'old',date:'2026-11-01',payment:25,treatment:'Control anterior',dentist:'Profesional'}]}}
  const rows=paymentViews([owner])
  assert.equal(rows.length,2);assert.equal(rows[1].source,'evolution');assert.equal(rows[1].amountCents,2500)
  assert.equal(rows[0].patientArchived,true)
  assert.equal(paymentViews([owner],'2026-12').length,1)
})
test('CSV export preserves decimals and escapes spreadsheet formulas, quotes and newlines',()=>{
  const rows=paymentViews([{...patient,id:1,name:'=HYPERLINK("x")',payments:[record({notes:'+CMD\nDetalle'})]}])
  const csv=paymentCsv(rows)
  assert.ok(csv.startsWith('\uFEFF'))
  assert.ok(csv.includes('50.29'))
  assert.ok(csv.includes("'=HYPERLINK"));assert.ok(csv.includes("'+CMD"));assert.ok(csv.includes('""x""'))
})
