import { randomUUID } from 'node:crypto'
import { storageMock } from './fixtures/storage-mock.mjs'
const handleStorage = storageMock()
import assert from 'node:assert/strict'
import { test, before, after } from 'node:test'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const users = new Map([
  ['admin-test', { id: 'admin-test', email: 'admin@example.test', app_metadata: { crm_dental_role: 'admin' }, user_metadata: { name: 'Administrador de prueba' } }],
  ['staff-test', { id: 'staff-test', email: 'staff@example.test', app_metadata: { crm_dental_role: 'staff' } }],
  ['outsider-test', { id: 'outsider-test', email: 'outsider@example.test', user_metadata: { crm_dental_role: 'admin' } }]
])
let child, upstream, baseURL, output = ''
const appointments = []
let paymentPatient={id:999,data_json:{name:'Paciente de pagos',birthday:'1990-01-01',dni:'87654321'},created_on:'2026-01-01',updated_at:'2026-01-01T12:00:00Z',version:1}
const password = 'local-test-password'
const reply = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
const request = (path, options = {}) => fetch(`${baseURL}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(15000), ...options })
const signIn = (email = 'admin@example.test', pass = password, extra = {}) => request('/api/auth/login', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: email, password: pass, ...extra })
})
const cookieOf = response => response.headers.getSetCookie().find(cookie => cookie.startsWith('crm-dental-session=') && !cookie.startsWith('crm-dental-session=;'))?.split(';')[0]
before(async () => {
  upstream = createServer(async (req, res) => {
    if (await handleStorage(req,res)) return
    let text = ''; for await (const chunk of req) text += chunk
    const body = text ? JSON.parse(text) : null
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/auth/v1/token') {
      const user = [...users.values()].find(user => user.email === body?.email)
      return reply(res, user && body.password === password ? 200 : 400, user && body.password === password ? { user, access_token: 'not-exposed' } : { code: 'invalid_credentials' })
    }
    if (url.pathname === '/auth/v1/admin/users' && req.method === 'GET') return reply(res, 200, { users: [...users.values()] })
    if (url.pathname === '/auth/v1/admin/users' && req.method === 'POST') {
      const user = { id: 'created-test', ...body }; users.set(user.id, user); return reply(res, 200, user)
    }
    if (url.pathname.startsWith('/auth/v1/admin/users/')) {
      const user = users.get(url.pathname.split('/').at(-1)); return reply(res, user ? 200 : 404, user ?? {})
    }
    if (url.pathname === '/rest/v1/crm_dental_patients') {
      if(url.searchParams.has('id')&&url.searchParams.get('id')!=='eq.999') return reply(res,200,[])
      if(req.method==='PATCH') {
        if(url.searchParams.get('version')!==`eq.${paymentPatient.version}`) return reply(res,200,[])
        paymentPatient={...paymentPatient,...body,updated_at:new Date().toISOString()}
      }
      return reply(res,200,[paymentPatient])
    }
    if (url.pathname === '/rest/v1/crm_dental_appointments') {
      if (req.method === 'DELETE') { const index=appointments.findIndex(item=>`eq.${item.id}`===url.searchParams.get('id') && `eq.${item.version}`===url.searchParams.get('version')); return reply(res,200,index<0?[]:appointments.splice(index,1)) }
      if (req.method === 'POST') {const item={...body,id:appointments.length+1,version:1,updated_at:new Date().toISOString()};appointments.push(item);return reply(res,201,[item])}
      if (req.method === 'PATCH') {const item=appointments.find(item=>`eq.${item.id}`===url.searchParams.get('id') && `eq.${item.version}`===url.searchParams.get('version'));if (!item) return reply(res,200,[]);Object.assign(item,body);return reply(res,200,[item])}
      return reply(res,200,url.searchParams.has('id')?appointments.filter(item=>`eq.${item.id}`===url.searchParams.get('id')):appointments)
    }
    reply(res, 404, {})
  })
  upstream.listen(0, '127.0.0.1'); await once(upstream, 'listening')
  const reservation = createServer(); reservation.listen(0, '127.0.0.1'); await once(reservation, 'listening')
  const port = reservation.address().port; await new Promise(resolve => reservation.close(resolve))
  baseURL = `http://127.0.0.1:${port}`
  child = spawn(process.execPath, ['.output/server/index.mjs'], { windowsHide: true, env: {
    ...process.env, PORT: String(port), HOST: '127.0.0.1',
    NUXT_SUPABASE_URL: `http://127.0.0.1:${upstream.address().port}`,
    NUXT_SUPABASE_SECRET_KEY: 'sb_secret_integration_fake', NUXT_SESSION_PASSWORD: 'local-integration-secret-not-production-123456789', NUXT_DECOLECTA_API_KEY: ''
  }, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', chunk => { output += chunk }); child.stderr.on('data', chunk => { output += chunk })
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw Error(output)
    try { if ((await request('/api/auth/session')).ok) return } catch {}
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw Error(`Server did not start: ${output}`)
})
after(async () => {
  if (child && child.exitCode === null) { child.kill(); await once(child, 'exit') }
  if (upstream) await new Promise(resolve => upstream.close(resolve))
})

test('private pages and APIs reject anonymous and forged sessions', async () => {
  for (const path of ['/', '/patients', '/patients/create', '/users', '/users/create', '/calendar', '/services', '/payments']) {
    const response = await request(path); assert.equal(response.status, 302, path); assert.equal(response.headers.get('location'), '/login')
  }
  for (const path of ['/api/users', '/api/patients', '/api/services', '/api/appointments', '/api/payments']) assert.equal((await request(path)).status, 401)
  assert.equal((await request('/api/appointments',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401)
  assert.equal((await request('/api/reniec/dni',{method:'POST',headers:{'content-type':'application/json'},body:'{"dni":"12345678"}'})).status,401)
  const result = await request('/api/auth/session', { headers: { cookie: 'crm-dental-session=admin' } })
  assert.equal((await result.json()).user, null)
})
test('login validates credentials and rejects user-editable fake roles', async () => {
  assert.equal((await signIn('admin@example.test', 'incorrect')).status, 401)
  assert.equal((await signIn('admin', '54123')).status, 401)
  assert.equal((await signIn('outsider@example.test')).status, 403)
  const response = await request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://foreign.example' }, body: JSON.stringify({ username: 'admin@example.test', password }) })
  assert.equal(response.status, 403)
})

test('DNI lookup requires valid input and same origin, and fails safely until its token is configured',async()=>{
  const cookie=cookieOf(await signIn())
  const headers={cookie,'content-type':'application/json'}
  assert.equal((await request('/api/reniec/dni',{method:'POST',headers,body:'{"dni":"123"}'})).status,400)
  assert.equal((await request('/api/reniec/dni',{method:'POST',headers:{...headers,origin:'https://foreign.example'},body:'{"dni":"12345678"}'})).status,403)
  const result=await request('/api/reniec/dni',{method:'POST',headers,body:'{"dni":"12345678"}'})
  assert.equal(result.status,503)
  assert.match((await result.json()).message,/configurada/)
})
test('administrator login, list, create and protected pages work without leaking credentials', async () => {
  const response = await signIn(); assert.equal(response.status, 200)
  const setCookie = response.headers.getSetCookie().find(cookie => cookie.includes('HttpOnly'))
  assert.match(setCookie, /SameSite=Lax/i)
  const cookie = cookieOf(response); assert.ok(cookie)
  const session = await (await request('/api/auth/session', { headers: { cookie } })).json()
  assert.equal(session.profile.role, 'admin'); assert.equal(session.user, 'admin@example.test')
  for (const path of ['/', '/users', '/users/create', '/patients', '/calendar']) assert.equal((await request(path, { headers: { cookie } })).status, 200, path)
  const listed = await (await request('/api/users', { headers: { cookie } })).json()
  assert.equal(listed.users.length, 2)
  const created = await request('/api/users', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Nuevo personal', email: 'new@example.test', password, role: 'staff' }) })
  assert.equal(created.status, 200); const data = await created.json(); assert.equal(data.role, 'staff'); assert.equal(data.password, undefined)
  const short = await request('/api/users', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Nuevo', email: 'short@example.test', password: '54123', role: 'admin' }) })
  assert.equal(short.status, 400)
  const foreign = await request('/api/users', { method: 'POST', headers: { cookie, 'content-type': 'application/json', origin: 'https://foreign.example' }, body: '{}' })
  assert.equal(foreign.status, 403)
  assert.equal((await request('/api/auth/logout', { method: 'POST', headers: { cookie } })).status, 200)
})
test('staff cannot list or create users; revoked roles invalidate existing sessions', async () => {
  const response = await signIn('staff@example.test', password, { remember: false }); assert.equal(response.status, 200)
  const cookie = cookieOf(response); assert.ok(cookie)
  const setCookie = response.headers.getSetCookie().find(value => value.startsWith(cookie))
  assert.doesNotMatch(setCookie, /Expires=|Max-Age=/i)
  assert.equal((await request('/api/patients', { headers: { cookie } })).status, 200)
  assert.equal((await request('/api/users', { headers: { cookie } })).status, 403)
  assert.equal((await request('/api/patients/1',{method:'DELETE',headers:{cookie,'content-type':'application/json'},body:'{"version":1}'})).status,403)
  assert.equal((await request('/api/patients/1/restore',{method:'POST',headers:{cookie,'content-type':'application/json'},body:'{"version":1}'})).status,403)
  assert.equal((await request('/api/services', { method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'Servicio',price:10,active:true}) })).status,403)
  assert.equal((await request('/api/services/1', { method:'PATCH',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({name:'Servicio',price:10,active:true,version:1}) })).status,403)
  assert.equal((await request('/api/users', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{}' })).status, 403)
  assert.equal((await request('/users', { headers: { cookie } })).status, 302)
  users.get('staff-test').app_metadata = {}
  assert.equal((await request('/api/patients', { headers: { cookie } })).status, 401)
})

test('authenticated appointment registration and status updates survive new requests and enforce versions and origin',async()=>{
  const cookie=cookieOf(await signIn())
  const day=new Date(); while([0].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate()+1)
  day.setUTCDate(day.getUTCDate()+7)
  const date=day.toISOString().slice(0,10)
  const body={patientId:1,date,time:'09:00',duration:45,dentist:'Profesional de prueba',consultingRoom:'Consultorio 1',treatment:'Evaluación',status:'programado'}
  const headers={cookie,'content-type':'application/json'}
  const foreign=await request('/api/appointments',{method:'POST',headers:{...headers,origin:'https://foreign.example'},body:JSON.stringify(body)})
  assert.equal(foreign.status,403)
  const created=await request('/api/appointments',{method:'POST',headers,body:JSON.stringify(body)})
  assert.equal(created.status,201);const saved=await created.json();assert.equal(saved.version,1);assert.equal(saved.consultingRoom,'Consultorio 1')
  const listed=await (await request('/api/appointments',{headers:{cookie}})).json();assert.equal(listed[0].id,saved.id)
  const updated=await request(`/api/appointments/${saved.id}`,{method:'PATCH',headers,body:JSON.stringify({changes:{status:'confirmada'},version:1})})
  assert.equal(updated.status,200);assert.equal((await updated.json()).version,2)
  const stale=await request(`/api/appointments/${saved.id}`,{method:'PATCH',headers,body:JSON.stringify({changes:{status:'cancelada'},version:1})})
  assert.equal(stale.status,409)
  assert.equal((await request(`/api/appointments/${saved.id}`,{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({version:2})})).status,401)
  assert.equal((await request(`/api/appointments/${saved.id}`,{method:'DELETE',headers:{...headers,origin:'https://foreign.test'},body:JSON.stringify({version:2})})).status,403)
  assert.equal((await request(`/api/appointments/${saved.id}`,{method:'DELETE',headers,body:JSON.stringify({version:1})})).status,409)
  assert.equal((await request(`/api/appointments/${saved.id}`,{method:'DELETE',headers,body:JSON.stringify({version:0})})).status,400)
  const removed=await request(`/api/appointments/${saved.id}`,{method:'DELETE',headers,body:JSON.stringify({version:2})})
  assert.equal(removed.status,200); assert.equal((await removed.json()).id,saved.id)
  assert.ok(!(await (await request('/api/appointments',{headers:{cookie}})).json()).some(item=>item.id===saved.id))
  assert.equal((await request(`/api/appointments/${saved.id}`,{method:'DELETE',headers,body:JSON.stringify({version:2})})).status,404)

})


test('patient attachments require authentication, respect origin and patient boundaries, and persist uploads', async () => {
  const base='/api/patients/999/attachments'
  assert.equal((await request(base)).status,401)
  assert.equal((await request(base,{method:'POST',body:'test'})).status,401)
  assert.equal((await request(base+'/invalid.pdf')).status,401)
  assert.equal((await request(base+'/invalid.pdf',{method:'DELETE'})).status,401)
  const cookie=cookieOf(await signIn()), headers={cookie,'content-type':'application/pdf','x-file-name':'placa.pdf','x-attachment-metadata':encodeURIComponent(JSON.stringify({category:'Resultado de examen',description:'Radiografía panorámica de control'}))}
  assert.equal((await request('/api/patients/998/attachments',{headers:{cookie}})).status,404)
  assert.equal((await request(base,{method:'POST',headers:{...headers,origin:'https://foreign.test'},body:'%PDF-1.4'})).status,403)
  assert.deepEqual(await (await request(base,{headers:{cookie}})).json(),[])
  assert.equal((await request(base,{method:'POST',headers,body:'not a PDF'})).status,415)
  const bytes=Buffer.from('%PDF-1.4\nTest\n%%EOF')
  const uploaded=await request(base,{method:'POST',headers,body:bytes})
  assert.equal(uploaded.status,200)
  const file=await uploaded.json()
  assert.equal(file.name,'placa.pdf')
  assert.equal(file.category,'Resultado de examen'); assert.equal(file.description,'Radiografía panorámica de control')
  const listed=await (await request(base,{headers:{cookie}})).json()
  assert.equal(listed.length,1); assert.equal(listed[0].key,file.key)
  assert.equal(listed[0].category,file.category); assert.equal(listed[0].description,file.description)
  assert.equal((await request(base,{method:'POST',headers:{...headers,'x-attachment-metadata':'%not-json'},body:bytes})).status,400)
  assert.equal((await request(base,{method:'POST',headers:{...headers,'x-attachment-metadata':encodeURIComponent(JSON.stringify({category:'Inválido'}))},body:bytes})).status,400)
  const download=await request(base+'/'+file.key,{headers:{cookie}})
  assert.equal(download.status,200)
  assert.equal(download.headers.get('cache-control'),'no-store')
  assert.equal(download.headers.get('content-type'),'application/pdf')
  assert.match(download.headers.get('content-disposition'),/^attachment;/)
  assert.deepEqual(Buffer.from(await download.arrayBuffer()),bytes)
  assert.equal((await request('/api/patients/998/attachments/'+file.key,{headers:{cookie}})).status,404)
  assert.equal((await request(base+'/'+file.key,{method:'DELETE',headers:{cookie,origin:'https://foreign.test'}})).status,403)
  assert.equal((await request('/api/patients/998/attachments/'+file.key,{method:'DELETE',headers:{cookie}})).status,404)
  assert.equal((await request(base+'/invalid.pdf',{method:'DELETE',headers:{cookie}})).status,400)
  assert.equal((await (await request(base,{headers:{cookie}})).json()).length,1)
  assert.equal((await request(base+'/'+file.key,{method:'DELETE',headers:{cookie}})).status,200)
  assert.deepEqual(await (await request(base,{headers:{cookie}})).json(),[])
  assert.equal((await request(base+'/'+file.key,{headers:{cookie}})).status,404)

})


test('payments persist exact amounts, survive retries and patient edits, and enforce ownership and CSRF',async()=>{
  assert.equal((await request('/api/payments',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401)
  const cookie=cookieOf(await signIn()),headers={cookie,'content-type':'application/json'}
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(new Date())
  const input={requestId:randomUUID(),patientId:999,date,kind:'advance',method:'yape',amountCents:5029,appointmentIds:[],notes:'Adelanto de prueba local'}
  assert.equal((await request('/api/payments',{method:'POST',headers:{...headers,origin:'https://foreign.test'},body:JSON.stringify(input)})).status,403)
  assert.equal((await request('/api/payments',{method:'POST',headers,body:JSON.stringify({...input,patientId:998})})).status,404)
  const first=await request('/api/payments',{method:'POST',headers,body:JSON.stringify(input)})
  assert.equal(first.status,201)
  const saved=await first.json();assert.equal(saved.payment.amountCents,5029)
  const retry=await request('/api/payments',{method:'POST',headers,body:JSON.stringify(input)})
  assert.equal(retry.status,200);assert.equal((await retry.json()).payment.id,saved.payment.id)
  assert.equal((await (await request('/api/payments',{headers:{cookie}})).json()).length,1)
  assert.equal((await request('/api/payments',{method:'POST',headers,body:JSON.stringify({...input,amountCents:6000})})).status,409)
  assert.equal((await request('/api/patients/999',{method:'PATCH',headers,body:JSON.stringify({version:saved.patient.version,changes:{payments:[]}})})).status,400)
  const edited=await request('/api/patients/999',{method:'PATCH',headers,body:JSON.stringify({version:saved.patient.version,changes:{phone:'999999999'}})})
  assert.equal(edited.status,200);assert.equal((await edited.json()).payments[0].id,saved.payment.id)
  const appointmentDate=new Date(date+'T12:00:00Z');appointmentDate.setUTCDate(appointmentDate.getUTCDate()+7);while(appointmentDate.getUTCDay()===0)appointmentDate.setUTCDate(appointmentDate.getUTCDate()+1)
  const appointment=await (await request('/api/appointments',{method:'POST',headers,body:JSON.stringify({patientId:999,date:appointmentDate.toISOString().slice(0,10),time:'09:00',duration:45,dentist:'Profesional de prueba',consultingRoom:'Consultorio 1',treatment:'Control',status:'programado'})})).json()
  const session={...input,method:undefined,requestId:randomUUID(),kind:'session',appointmentIds:[appointment.id],unitAmountCents:7525,amountCents:1}
  const paid=await request('/api/payments',{method:'POST',headers,body:JSON.stringify(session)})
  assert.equal(paid.status,201);const payment=(await paid.json()).payment
  assert.equal(payment.amountCents,7525);assert.equal(payment.sessions[0].treatment,'Control');assert.equal(payment.method,'not_recorded')
  assert.equal((await request('/api/payments',{method:'POST',headers,body:JSON.stringify({...session,requestId:randomUUID()})})).status,409)
  const other=await (await request('/api/appointments',{method:'POST',headers,body:JSON.stringify({...appointment,patientId:1,time:'10:00'})})).json()
  assert.equal((await request('/api/payments',{method:'POST',headers,body:JSON.stringify({...session,requestId:randomUUID(),appointmentIds:[other.id]})})).status,400)
  const manual={...input,requestId:randomUUID(),method:undefined,sessionCount:3,unitAmountCents:1029,amountCents:1}
  const manualResponse=await request('/api/payments',{method:'POST',headers,body:JSON.stringify(manual)})
  assert.equal(manualResponse.status,201)
  const manualSaved=await manualResponse.json()
  assert.equal(manualSaved.payment.amountCents,3087)
  assert.equal(manualSaved.payment.sessionCount,3)
  assert.deepEqual(manualSaved.payment.appointmentIds,[])
  assert.equal((await request('/api/payments',{method:'POST',headers,body:JSON.stringify(manual)})).status,200)
  const reloaded=await (await request('/api/payments',{headers:{cookie}})).json()
  assert.equal(reloaded.filter(item=>item.id===manual.requestId).length,1)
  assert.equal(reloaded.find(item=>item.id===manual.requestId).sessionCount,3)
  assert.equal((await request('/payments',{headers:{cookie}})).status,200)
})
