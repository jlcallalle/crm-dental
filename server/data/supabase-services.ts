import type { DentalService, ServiceInput } from '../../app/types/service'

export class ServiceDataError extends Error {
  statusCode: number
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode }
}
export function validateService(input: unknown): ServiceInput {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ServiceDataError(400, 'Datos del servicio no válidos.')
  const item = input as Record<string, unknown>
  if (typeof item.name !== 'string' || item.name.trim().length < 2 || item.name.length > 200) throw new ServiceDataError(400, 'El nombre debe tener entre 2 y 200 caracteres.')
  if (typeof item.active !== 'boolean') throw new ServiceDataError(400, 'Indica si el servicio está activo.')
  if (item.price !== null && (typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0 || item.price > 1000000 || Math.abs(item.price * 100 - Math.round(item.price * 100)) > 0.00001)) throw new ServiceDataError(400, 'El costo debe ser un importe en soles con hasta dos decimales, o quedar sin asignar.')
  return { name: item.name.trim(), price: item.price as number | null, active: item.active }
}
function privateKey(key: string) {
  if (key.startsWith('sb_secret_')) return true
  try { return JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role === 'service_role' } catch { return false }
}
function hydrate(row: DentalService): DentalService {
  if (!Number.isSafeInteger(row.id) || row.id < 1 || typeof row.name !== 'string' || typeof row.active !== 'boolean' || !Number.isInteger(row.version)) throw new ServiceDataError(502, 'Respuesta de servicios no válida.')
  const price = row.price === null ? null : Number(row.price)
  if (price !== null && (!Number.isFinite(price) || price < 0)) throw new ServiceDataError(502, 'Respuesta de servicios no válida.')
  return { id: row.id, name: row.name, price, active: row.active, version: row.version }
}
export function supabaseServices(config: { url: string; secretKey: string }, fetcher: typeof fetch = fetch) {
  let base: URL
  try { base = new URL(config.url) } catch { throw new ServiceDataError(503, 'Configura la URL del proyecto Supabase.') }
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && ['127.0.0.1','localhost'].includes(base.hostname))) throw new ServiceDataError(503, 'La URL de Supabase debe usar HTTPS.')
  if (!privateKey(config.secretKey)) throw new ServiceDataError(503, 'Configura una clave privada de Supabase en el servidor.')
  async function request(query: Record<string, string>, method = 'GET', body?: unknown) {
    const url = new URL('/rest/v1/crm_dental_services', base.origin)
    url.search = new URLSearchParams(query).toString()
    const headers: Record<string, string> = { apikey: config.secretKey, Accept: 'application/json', Prefer: method === 'GET' ? 'count=exact' : 'return=representation' }
    if (config.secretKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.secretKey}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    let response: Response
    try { response = await fetcher(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) }) } catch { throw new ServiceDataError(503, 'No se pudo conectar con Supabase.') }
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      if (data?.code === '23505') throw new ServiceDataError(409, 'Ya existe un servicio con ese nombre.')
      if (['42P01','PGRST205'].includes(data?.code)) throw new ServiceDataError(503, 'Falta crear el catálogo. Aplica la migración create_crm_services en Supabase.')
      if ([401,403].includes(response.status)) throw new ServiceDataError(503, 'Supabase rechazó la clave privada o los permisos del servidor.')
      throw new ServiceDataError(502, 'No se pudo completar la operación de servicios.')
    }
    if (!Array.isArray(data)) throw new ServiceDataError(502, 'Respuesta de servicios no válida.')
    return { rows: data.map(hydrate), total: Number(response.headers.get('content-range')?.split('/')[1] ?? NaN) }
  }
  return {
    async list() {
      const services: DentalService[] = []
      for (;;) {
        const { rows, total } = await request({ select:'id,name,price,active,version',order:'id.asc',offset:String(services.length),limit:'1000' })
        services.push(...rows)
        if (!rows.length || (Number.isFinite(total) ? services.length >= total : rows.length < 1000)) return services
      }
    },
    async create(input: unknown) {
      const service = validateService(input)
      const { rows } = await request({ select:'id,name,price,active,version' }, 'POST', service)
      if (!rows[0]) throw new ServiceDataError(502, 'Supabase no confirmó el registro.')
      return rows[0]
    },
    async update(id: number, input: unknown, version: number) {
      if (!Number.isSafeInteger(id) || id < 1 || !Number.isInteger(version) || version < 1) throw new ServiceDataError(400, 'Identificador o versión de servicio no válido.')
      const service = validateService(input)
      const { rows } = await request({ id:`eq.${id}`,version:`eq.${version}`,select:'id,name,price,active,version' }, 'PATCH', { ...service, version:version + 1 })
      if (!rows[0]) throw new ServiceDataError(409, 'El servicio cambió en otra sesión o ya no está disponible. Actualiza el catálogo antes de guardar.')
      return rows[0]
    }
  }
}
