export type DentalRole = 'admin' | 'staff'
export interface AuthUser {
  id: string
  email?: string
  created_at?: string
  last_sign_in_at?: string
  banned_until?: string
  app_metadata?: Record<string, unknown>
  user_metadata?: Record<string, unknown>
}
export class AuthDataError extends Error {
  statusCode: number
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode }
}
export function crmRole(user: AuthUser): DentalRole | null {
  // user_metadata is editable by the user and must never grant access.
  const role = user.app_metadata?.crm_dental_role
  return role === 'admin' || role === 'staff' ? role : null
}
export function publicUser(user: AuthUser) {
  return { id: user.id, email: user.email ?? '', name: String(user.user_metadata?.name ?? user.email ?? ''),
    role: crmRole(user), active: !user.banned_until || Date.parse(user.banned_until) <= Date.now(),
    createdAt: user.created_at ?? null, lastSignInAt: user.last_sign_in_at ?? null }
}
export function validateNewUser(input: unknown) {
  const data = input as Record<string, unknown> | null
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : ''
  const name = typeof data?.name === 'string' ? data.name.trim() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new AuthDataError(400, 'Ingresa un correo válido.')
  if (name.length < 2 || name.length > 100) throw new AuthDataError(400, 'El nombre debe tener entre 2 y 100 caracteres.')
  if (typeof data?.password !== 'string' || data.password.length < 8 || data.password.length > 200) throw new AuthDataError(400, 'La contraseña debe tener entre 8 y 200 caracteres.')
  if (data.role !== 'admin' && data.role !== 'staff') throw new AuthDataError(400, 'Selecciona un rol válido.')
  return { email, name, password: data.password, role: data.role as DentalRole }
}
export function supabaseAuth(config: { url: string; secretKey: string }, fetcher: typeof fetch = fetch) {
  let base: URL
  try { base = new URL(config.url) } catch { throw new AuthDataError(503, 'Configura la URL de Supabase.') }
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname))) throw new AuthDataError(503, 'La URL de Supabase debe usar HTTPS.')
  let privateKey = config.secretKey?.startsWith('sb_secret_')
  if (!privateKey) {
    try { privateKey = JSON.parse(Buffer.from(config.secretKey.split('.')[1] ?? '', 'base64url').toString()).role === 'service_role' } catch { /* invalid configuration */ }
  }
  if (!privateKey) throw new AuthDataError(503, 'Configura la clave privada de Supabase en el servidor.')
  async function request(path: string, method = 'GET', body?: unknown) {
    let response: Response
    try {
      response = await fetcher(new URL(`/auth/v1/${path}`, base.origin), {
        method, headers: { apikey: config.secretKey, Authorization: `Bearer ${config.secretKey}`, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000)
      })
    } catch { throw new AuthDataError(503, 'No se pudo conectar con Supabase Auth.') }
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      if (path.startsWith('token') && [400, 401, 422].includes(response.status)) throw new AuthDataError(401, 'Correo o contraseña incorrectos.')
      if (data?.error_code === 'email_exists' || data?.code === 'email_exists') throw new AuthDataError(409, 'Ya existe un usuario con ese correo.')
      if (response.status === 429) throw new AuthDataError(429, 'Demasiados intentos. Espera unos minutos.')
      if (method === 'POST' && response.status === 422) throw new AuthDataError(400, 'Supabase rechazó el registro. Revisa el correo y los requisitos de contraseña.')
      if (response.status === 404) throw new AuthDataError(401, 'La cuenta ya no está disponible.')
      throw new AuthDataError(502, 'Supabase Auth no pudo completar la operación.')
    }
    if (!data || typeof data !== 'object') throw new AuthDataError(502, 'Respuesta no válida de Supabase Auth.')
    return data
  }
  return {
    async signIn(email: string, password: string): Promise<AuthUser> {
      const data = await request('token?grant_type=password', 'POST', { email, password })
      if (!data.user?.id) throw new AuthDataError(502, 'Supabase no confirmó el inicio de sesión.')
      return data.user
    },
    async get(id: string): Promise<AuthUser> { return request(`admin/users/${encodeURIComponent(id)}`) },
    async list(page: number) {
      const data = await request(`admin/users?page=${page}&per_page=50`)
      if (!Array.isArray(data.users)) throw new AuthDataError(502, 'No se pudo consultar los usuarios.')
      return { users: (data.users as AuthUser[]).filter(user => crmRole(user)).map(publicUser), hasMore: data.users.length === 50 }
    },
    async create(input: unknown) {
      const data = validateNewUser(input)
      const user: AuthUser = await request('admin/users', 'POST', {
        email: data.email, password: data.password, email_confirm: true,
        app_metadata: { crm_dental_role: data.role }, user_metadata: { name: data.name }
      })
      if (!user.id) throw new AuthDataError(502, 'Supabase no confirmó el registro del usuario.')
      return publicUser(user)
    }
  }
}
