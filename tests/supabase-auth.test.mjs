import assert from 'node:assert/strict'
import test from 'node:test'
import { crmRole, publicUser, supabaseAuth, validateNewUser } from '../server/data/supabase-auth.ts'
const config = { url: 'https://test.supabase.co', secretKey: 'sb_secret_unit_test_only' }
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status })
const input = { email: 'ADMIN@example.com ', name: 'Administración', password: 'test-password-123', role: 'admin' }

test('only server-controlled app metadata grants CRM roles', () => {
  assert.equal(crmRole({ id: '1', user_metadata: { crm_dental_role: 'admin' } }), null)
  assert.equal(crmRole({ id: '1', app_metadata: { crm_dental_role: 'admin' } }), 'admin')
  assert.equal(crmRole({ id: '1', app_metadata: { crm_dental_role: 'owner' } }), null)
  assert.equal(publicUser({ id: '1', banned_until: '2099-01-01' }).active, false)
})
test('invalid account data and public keys are rejected before network requests', () => {
  for (const change of [{ password: '54123' }, { email: 'bad' }, { name: '' }, { role: 'owner' }]) {
    assert.throws(() => validateNewUser({ ...input, ...change }), error => error.statusCode === 400)
  }
  assert.throws(() => supabaseAuth({ ...config, secretKey: 'sb_publishable_test' }), error => error.statusCode === 503)
  assert.throws(() => supabaseAuth({ ...config, url: 'http://external.example' }), error => error.statusCode === 503)
})
test('account creation writes the trusted role and returns no credentials', async () => {
  const auth = supabaseAuth(config, async (url, options) => {
    assert.equal(url.pathname, '/auth/v1/admin/users')
    assert.equal(options.method, 'POST')
    const body = JSON.parse(options.body)
    assert.equal(body.email, 'admin@example.com')
    assert.deepEqual(body.app_metadata, { crm_dental_role: 'admin' })
    assert.equal(body.user_metadata.crm_dental_role, undefined)
    return reply({ id: '1', ...body, access_token: 'must-not-return' })
  })
  const result = await auth.create(input)
  assert.equal(result.role, 'admin')
  assert.equal(result.password, undefined)
  assert.equal(result.access_token, undefined)
})
test('list excludes unrelated Supabase users and private metadata', async () => {
  const auth = supabaseAuth(config, async () => reply({ users: [
    { id: '1', email: 'crm@example.com', app_metadata: { crm_dental_role: 'staff', private: 'hidden' } },
    { id: '2', email: 'other@example.com', user_metadata: { crm_dental_role: 'admin' } }
  ] }))
  const result = await auth.list(1)
  assert.equal(result.users.length, 1)
  assert.equal(result.users[0].app_metadata, undefined)
})
test('invalid login and duplicate email produce safe errors', async () => {
  await assert.rejects(supabaseAuth(config, async () => reply({ error: 'private upstream details' }, 400)).signIn('a@b.com', 'incorrect'), error => error.statusCode === 401 && !error.message.includes('private'))
  await assert.rejects(supabaseAuth(config, async () => reply({ code: 'email_exists' }, 422)).create(input), error => error.statusCode === 409)
})
