import assert from 'node:assert/strict'
import test from 'node:test'

// Run against a running Nuxt server: node --test tests/auth.integration.test.mjs
const baseURL = process.env.TEST_BASE_URL || 'http://localhost:3000'
const request = (path, options = {}) => fetch(`${baseURL}${path}`, {
  redirect: 'manual', signal: AbortSignal.timeout(15000), ...options
})
const credentials = { username: 'admin', password: '54123' }
const signIn = (body = credentials, headers = {}) => request('/api/auth/login', {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body)
})

test('private pages redirect to login and forged cookies do not authenticate', async () => {
  for (const path of ['/', '/patients', '/patients/create', '/patients/1', '/appointments', '/calendar']) {
    const response = await request(path)
    assert.equal(response.status, 302, path)
    assert.equal(response.headers.get('location'), '/login', path)
  }
  const response = await request('/api/auth/session', { headers: { cookie: 'crm-dental-session=admin' } })
  assert.deepEqual(await response.json(), { user: null })
})

test('invalid credentials and foreign origins are rejected', async () => {
  assert.equal((await signIn({ username: 'admin', password: 'incorrect' })).status, 401)
  assert.equal((await signIn({ username: 'another-user', password: '54123' })).status, 401)
  assert.equal((await signIn({}, {})).status, 401)
  assert.equal((await signIn(credentials, { origin: 'https://foreign.example' })).status, 403)
})

test('remember session can be disabled without losing authentication', async () => {
  const response = await signIn({ ...credentials, remember: false })
  assert.equal(response.status, 200)
  const cookie = response.headers.getSetCookie().find(value => value.startsWith('crm-dental-session=') && !value.startsWith('crm-dental-session=;'))
  assert.ok(cookie)
  assert.doesNotMatch(cookie, /Expires=|Max-Age=/i)
  assert.deepEqual(await (await request('/api/auth/session', { headers: { cookie: cookie.split(';')[0] } })).json(), { user: 'admin' })
})

test('login creates an HttpOnly session, opens dashboard, and logout removes access', async () => {
  const response = await signIn()
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { user: 'admin' })
  const sessionCookie = response.headers.getSetCookie().find(cookie => cookie.startsWith('crm-dental-session=') && cookie.includes('Expires='))
  assert.ok(sessionCookie)
  assert.match(sessionCookie, /HttpOnly/i)
  assert.match(sessionCookie, /SameSite=Lax/i)
  const cookie = sessionCookie.split(';')[0]
  assert.deepEqual(await (await request('/api/auth/session', { headers: { cookie } })).json(), { user: 'admin' })
  const dashboard = await request('/', { headers: { cookie } })
  assert.equal(dashboard.status, 200)
  assert.match(await dashboard.text(), /Hola, Administrador/)
  const loginPage = await request('/login', { headers: { cookie } })
  assert.equal(loginPage.status, 302)
  assert.equal(loginPage.headers.get('location'), '/')
  const logout = await request('/api/auth/logout', { method: 'POST', headers: { cookie } })
  assert.equal(logout.status, 200)
  const clearedCookie = logout.headers.getSetCookie().find(value => value.startsWith('crm-dental-session='))
  assert.ok(clearedCookie)
  assert.equal(clearedCookie.split(';')[0], 'crm-dental-session=')
  const protectedPage = await request('/patients', { headers: { cookie: clearedCookie.split(';')[0] } })
  assert.equal(protectedPage.status, 302)
  assert.equal(protectedPage.headers.get('location'), '/login')
})
