// Isolated UI verification server: fictitious records, no .env and no cloud access.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createClinicalRecord } from '../../app/utils/clinical.ts'
import { upsertEntries } from '../../app/utils/odontogram.ts'
const user = { id: 'local-admin', email: 'admin@example.test', app_metadata: { crm_dental_role: 'admin' }, user_metadata: { name: 'Profesional de prueba' } }
const patient = { name: 'Paciente de prueba local', birthday: '1990-01-01', dni: '12345678', documentType: 'DNI', status: 'consulta', clinicalRecord: createClinicalRecord('2026-01-01') }
if (process.argv.includes('--pathologies')) {
  for (const [tooth, condition, surfaces] of [[18,'fracture',['distal']],[17,'crown',[]],[16,'caries',[]],[15,'restoration',[]],[14,'missing',[]],[11,'restoration',['distal']],[26,'endodontics',[]],[27,'implant',[]],[28,'unerupted',[]],[46,'caries',['occlusal']],[46,'restoration',['mesial']]]) {
    const entries = patient.clinicalRecord.odontogram.find(item => item.tooth === tooth)?.records ?? []
    patient.clinicalRecord.odontogram = upsertEntries(patient.clinicalRecord.odontogram,tooth,[...entries,{ id:`preview-${tooth}-${condition}`,kind:'finding',condition,procedure:'',surfaces,notes:'Registro ficticio para revisión visual',professional:'Profesional de prueba',createdAt:'2026-01-01T12:00:00.000Z',status:'active',history:[] }])
  }
}
let row = { id: 1, data_json: patient, created_on: '2026-01-01', updated_at: '2026-01-01T12:00:00.000Z', version: 1 }
const response = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
const upstream = createServer(async (req, res) => {
  let text = ''; for await (const chunk of req) text += chunk
  const data = text ? JSON.parse(text) : null, url = new URL(req.url, 'http://127.0.0.1')
  if (url.pathname === '/auth/v1/token') return response(res, data.email === user.email && data.password === 'local-test-password' ? 200 : 400, data.password === 'local-test-password' && data.email === user.email ? { user } : {})
  if (url.pathname === '/auth/v1/admin/users/local-admin') return response(res, 200, user)
  if (url.pathname === '/rest/v1/crm_dental_patients') {
    if (req.method === 'PATCH') {
      if (url.searchParams.get('version') !== `eq.${row.version}`) return response(res, 200, [])
      row = { ...row, ...data, version: row.version + 1, updated_at: new Date().toISOString() }
    }
    return response(res, 200, [row])
  }
  response(res, 404, {})
})
upstream.listen(0, '127.0.0.1'); await once(upstream, 'listening')
const reserve = createServer(); reserve.listen(0, '127.0.0.1'); await once(reserve, 'listening')
const port = reserve.address().port; await new Promise(resolve => reserve.close(resolve))
const child = spawn(process.execPath, ['.output/server/index.mjs'], { windowsHide: true, env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), NUXT_SUPABASE_URL: `http://127.0.0.1:${upstream.address().port}`, NUXT_SUPABASE_SECRET_KEY: 'sb_secret_local_fake_only', NUXT_SESSION_PASSWORD: 'local-preview-isolated-secret-12345678901234567890' }, stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.on('data', () => {}); child.stderr.on('data', chunk => process.stderr.write(chunk))
child.on('exit', () => { upstream.close(); process.exit(0) })
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`http://127.0.0.1:${port}/api/auth/session`)).ok) { console.log(`Preview: http://127.0.0.1:${port}/login`); break } } catch {}
  await new Promise(resolve => setTimeout(resolve, 250))
}
function stop() { child.kill(); upstream.close(); }
process.on('SIGINT', stop); process.on('SIGTERM', stop)
