import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { supabaseAppointments,validateAppointment,AppointmentDataError } from '../server/data/supabase-appointments.ts'
const today='2026-12-10'
const input={patientId:1,date:today,time:'09:00',duration:45,dentist:'Christian',consultingRoom:'Consultorio 1',treatment:'Evaluación',status:'programado'}
const config={url:'https://test.supabase.co',secretKey:'sb_secret_test_private'}
const row=(extra={})=>({id:8,patient_id:1,appointment_date:today,start_time:'09:00:00',duration:45,dentist:'Christian',consulting_room:'Consultorio 1',treatment:'Evaluación',status:'programado',version:1,updated_at:'2026-12-10T12:00:00Z',...extra})
const response=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json',...headers}})
test('appointment validation requires a real patient identifier, room and permitted schedule',()=>{
  assert.deepEqual(validateAppointment(input,today),input)
  for (const changes of [{patientId:0},{patientId:'1'},{consultingRoom:''},{dentist:''},{treatment:' '},{status:'inventado'},{duration:10},{time:'11:30'},{time:'23:00'},{time:'09:10'},{date:'2026-02-30'},{date:'2026-12-13'}]) assert.throws(()=>validateAppointment({...input,...changes},today),AppointmentDataError)
})
test('new and rescheduled past appointments are rejected while historical status updates remain valid',()=>{
  const current={...input,id:8,date:'2026-12-09',version:1}
  assert.throws(()=>validateAppointment(current,today),AppointmentDataError)
  assert.equal(validateAppointment({...current,status:'asistio'},today,current).status,'asistio')
  assert.throws(()=>validateAppointment({...current,time:'10:00'},today,current),AppointmentDataError)
})
test('creation uses server-generated identifiers and returns the confirmed persisted appointment',async()=>{
  const db=supabaseAppointments(config,async(url,init)=>{
    assert.equal(new URL(url).pathname,'/rest/v1/crm_dental_appointments')
    assert.equal(init.headers.apikey,config.secretKey)
    assert.equal(init.headers.Authorization,undefined)
    assert.equal(init.method,'POST')
    const body=JSON.parse(init.body);assert.equal(body.id,undefined);assert.equal(body.patient_id,1);assert.equal(body.consulting_room,'Consultorio 1')
    return response([row()])
  },()=>today)
  const saved=await db.create({...input,id:999,version:999})
  assert.equal(saved.id,8);assert.equal(saved.version,1);assert.equal(saved.time,'09:00');assert.equal(saved.consultingRoom,'Consultorio 1')
})
test('partial status changes preserve all appointment fields and use optimistic concurrency',async()=>{
  let calls=0
  const db=supabaseAppointments(config,async(url,init)=>{
    calls++
    if (init.method==='GET') return response([row()])
    assert.equal(new URL(url).searchParams.get('version'),'eq.1')
    const data=JSON.parse(init.body);assert.equal(data.status,'confirmada');assert.equal(data.treatment,input.treatment);assert.equal(data.version,2)
    return response([row({...data})])
  },()=>today)
  assert.equal((await db.update(8,{status:'confirmada'},1)).status,'confirmada')
  assert.equal(calls,2)
  await assert.rejects(()=>db.update(8,{status:'cancelada'},9),error=>error.statusCode===409)
})
test('racing writes and database overlap constraints return conflicts without leaking sensitive responses',async()=>{
  const raced=supabaseAppointments(config,async(url,init)=>response(init.method==='GET'?[row()]:[]),()=>today)
  await assert.rejects(()=>raced.update(8,{status:'confirmada'},1),error=>error.statusCode===409)
  const busy=supabaseAppointments(config,async()=>response({code:'23P01',message:'private SQL contains patient and token'},409),()=>today)
  await assert.rejects(()=>busy.create(input),error=>error.statusCode===409 && !error.message.includes('private'))
})
test('missing patients, missing migration and unavailable upstream never simulate saved appointments',async()=>{
  for(const [code,status] of [['23503',400],['PGRST205',503]]){
    const db=supabaseAppointments(config,async()=>response({code,message:'private'},400),()=>today)
    await assert.rejects(()=>db.create(input),error=>error.statusCode===status && !error.message.includes('private'))
  }
  const empty=supabaseAppointments(config,async()=>response([]),()=>today)
  await assert.rejects(()=>empty.create(input),error=>error.statusCode===502)
  assert.throws(()=>supabaseAppointments({...config,secretKey:'sb_publishable_public'}),error=>error.statusCode===503)
})
test('listing pages preserves all appointments and only returns public DTO fields',async()=>{
  let calls=0
  const db=supabaseAppointments(config,async(url)=>{
    assert.equal(new URL(url).searchParams.get('offset'),String(calls));calls++
    return response([row({id:calls,internal_secret:'hidden'})],200,{'content-range':`${calls-1}-${calls-1}/2`})
  })
  const result=await db.list();assert.equal(result.length,2);assert.equal(result[0].internal_secret,undefined)
})
test('migration protects clinical data, links patients and rejects overlaps atomically',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261210075011_create_crm_appointments.sql',import.meta.url),'utf8')
  assert.match(sql,/references public.crm_dental_patients\(id\) on delete restrict/)
  assert.match(sql,/exclude using gist/)
  assert.match(sql,/scheduled_period with &&/)
  assert.match(sql,/enable row level security/)
  assert.match(sql,/from public, anon, authenticated/)
  assert.doesNotMatch(sql,/insert into public.crm_dental_appointments/i)
})

test('deletion uses the exact appointment identifier and version, then returns the deleted record',async()=>{
  let deletes=0
  const db=supabaseAppointments(config,async(url,init)=>{
    if(init.method==='GET') return response([row()])
    deletes++
    assert.equal(init.method,'DELETE')
    assert.equal(new URL(url).searchParams.get('id'),'eq.8')
    assert.equal(new URL(url).searchParams.get('version'),'eq.1')
    assert.equal(init.headers.Prefer,'return=representation')
    return response([row()])
  })
  assert.equal((await db.remove(8,1)).id,8)
  assert.equal(deletes,1)
  await assert.rejects(()=>db.remove(8,2),error=>error.statusCode===409)
  assert.equal(deletes,1)
  for(const [id,version] of [[0,1],[8,0],[NaN,1],[8,1.5]]) await assert.rejects(()=>db.remove(id,version),error=>error.statusCode===400)
})
test('missing and concurrently changed appointments cannot be deleted',async()=>{
  await assert.rejects(()=>supabaseAppointments(config,async()=>response([])).remove(8,1),error=>error.statusCode===404)
  await assert.rejects(()=>supabaseAppointments(config,async(url,init)=>response(init.method==='GET'?[row()]:[])).remove(8,1),error=>error.statusCode===409)
})

test('missing DELETE privilege reports the required migration without blaming the API key',async()=>{
  const db=supabaseAppointments(config,async(url,init)=>init.method==='GET'?response([row()]):response({code:'42501',message:'permission denied for table crm_dental_appointments'},403))
  await assert.rejects(()=>db.remove(8,1),error=>error.statusCode===503 && error.message.includes('grant_crm_appointments_delete') && !error.message.includes('clave'))
  const sql=readFileSync(new URL('../supabase/migrations/20261211224002_grant_crm_appointments_delete.sql',import.meta.url),'utf8')
  assert.match(sql,/grant delete on table public\.crm_dental_appointments to service_role;/i)
  assert.doesNotMatch(sql,/delete\s+from|truncate\s+|drop\s+|to\s+(anon|authenticated|public)\s*;/i)
})
