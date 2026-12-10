import assert from 'node:assert/strict'
import test from 'node:test'
import { supabasePatients } from '../server/data/supabase-patients.ts'
import { createClinicalRecord } from '../app/utils/clinical.ts'

const secret = 'sb_secret_fake_for_unit_tests_only'
const config = { url: 'https://unit-test.supabase.co', secretKey: secret }
const input = { name: 'Paciente de prueba', birthday: '1990-03-15', dni: '12345678' }
const row = (id, data = input, version = 1) => ({ id, data_json: data, version, created_on: '2026-01-01', updated_at: '2026-01-01T00:00:00Z' })
const response = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } })

test('public keys cannot authorize server storage of clinical data', () => {
  for (const secretKey of ['', 'sb_publishable_not_a_server_key']) assert.throws(() => supabasePatients({ ...config, secretKey }), error => error.statusCode === 503)
  assert.throws(() => supabasePatients({ ...config, url: 'http://external.example' }), error => error.statusCode === 503)
})

test('registration validates fields and uses only a server key on the dedicated table', async () => {
  const db = supabasePatients(config, async (url, options) => {
    assert.equal(url.pathname, '/rest/v1/crm_dental_patients')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.apikey, secret)
    assert.equal(options.headers.Authorization, undefined)
    const body = JSON.parse(options.body)
    assert.equal(body.id, undefined)
    assert.equal(body.data_json.id, undefined)
    assert.equal(body.data_json.medicationAllergy, 'unknown')
    return response([row(1, body.data_json)])
  })
  const saved = await db.create({ ...input, id: 999 })
  assert.equal(saved.id, 1)
  assert.equal(saved.name, input.name)
  await assert.rejects(db.create({ ...input, medicationAllergy: 'yes' }), error => error.statusCode === 400)
})

test('list handles pagination even when the remote row cap is below the requested limit', async () => {
  let calls = 0
  const db = supabasePatients(config, async url => {
    assert.equal(url.searchParams.get('data_json->>deletedAt'),'is.null')
    const offset = Number(url.searchParams.get('offset'))
    calls++
    return response([row(offset + 1)], 200, { 'content-range': `${offset}-${offset}/2` })
  })
  assert.deepEqual((await db.list()).map(patient => patient.id), [1, 2])
  assert.equal(calls, 2)
})

test('soft deletion and restoration preserve the clinical history and check versions',async()=>{
  const record=createClinicalRecord('2026-01-01')
  let stored=row(1,{...input,clinicalRecord:record})
  const db=supabasePatients(config,async(url,options)=>{
    if (options.method==='GET') return response([stored])
    assert.equal(options.method,'PATCH')
    assert.equal(url.searchParams.get('version'),`eq.${stored.version}`)
    const body=JSON.parse(options.body)
    assert.deepEqual(body.data_json.clinicalRecord,record)
    stored={...stored,...body};return response([stored])
  })
  const removed=await db.setDeleted(1,1,true)
  assert.ok(removed.deletedAt);assert.equal(removed.version,2)
  await assert.rejects(()=>db.setDeleted(1,1,false),error=>error.statusCode===409)
  const restored=await db.setDeleted(1,2,false)
  assert.equal(restored.deletedAt,undefined);assert.equal(restored.version,3)
  assert.deepEqual(restored.clinicalRecord,record)
})

test('clinical records survive status updates and concurrent writes are rejected', async () => {
  const record = createClinicalRecord('2026-01-01', { diagnosis: 'Registro del profesional' })
  const db = supabasePatients(config, async (url, options) => {
    if (options.method === 'GET') return response([row(1, { ...input, clinicalRecord: record })])
    assert.equal(url.searchParams.get('id'), 'eq.1')
    assert.equal(url.searchParams.get('version'), 'eq.1')
    const body = JSON.parse(options.body)
    assert.deepEqual(body.data_json.clinicalRecord, record)
    assert.equal(body.data_json.status, 'activo')
    return response([]) // Another write changed the version between GET and PATCH.
  })
  await assert.rejects(db.update(1, { status: 'activo' }, 1), error => error.statusCode === 409)
  await assert.rejects(db.update(1, { name: 'Stale' }, 5), error => error.statusCode === 409)
})

test('duplicate documents and unapplied migrations produce actionable errors', async () => {
  let db = supabasePatients(config, async () => response({ code: '23505' }, 409))
  await assert.rejects(db.create(input), error => error.statusCode === 409)
  db = supabasePatients(config, async () => response({ code: 'PGRST205' }, 404))
  await assert.rejects(db.list(), error => error.statusCode === 503 && error.message.includes('migración'))
})

test('upstream errors never reveal keys or remote response bodies', async () => {
  const db = supabasePatients(config, async () => response({ message: `Sensitive upstream text ${secret}` }, 401))
  await assert.rejects(db.list(), error => error.statusCode === 503 && !error.message.includes(secret) && !error.message.includes('Sensitive'))
})

test('legacy service_role credentials use a bearer header for compatibility', async () => {
  const key = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')}.test`
  const db = supabasePatients({ ...config, secretKey: key }, async (_, options) => {
    assert.equal(options.headers.Authorization, `Bearer ${key}`)
    return response([row(1)])
  })
  assert.equal((await db.get(1)).id, 1)
})
