import type { Patient } from '../../app/types/dashboard'
import { PatientDataError, validatePatient } from './patient-validation.ts'
import type { PaymentRecord } from '../../app/types/payment'
import { paymentFingerprint, validateStoredPayments } from './payment-validation.ts'

interface PatientRow { id: number; data_json: Record<string, unknown>; created_on: string; updated_at: string; version: number }
interface SupabaseConfig { url: string; secretKey: string }
const table = 'crm_dental_patients'

function hydrate(row: PatientRow): Patient {
  if (!Number.isSafeInteger(row.id) || row.id < 1 || !row.data_json || !Number.isInteger(row.version)) throw new PatientDataError(502, 'Supabase devolvió un registro no válido.')
  return { ...row.data_json, id: row.id, createdAt: row.created_on, updatedAt: row.updated_at, version: row.version } as Patient
}
function privateKey(key: string) {
  if (key.startsWith('sb_secret_')) return true
  try { return JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role === 'service_role' } catch { return false }
}
export function supabasePatients(config: SupabaseConfig, fetcher: typeof fetch = fetch) {
  let base: URL
  try { base = new URL(config.url) } catch { throw new PatientDataError(503, 'Configura la URL del proyecto Supabase.') }
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname))) throw new PatientDataError(503, 'La URL de Supabase debe usar HTTPS.')
  if (!config.secretKey || !privateKey(config.secretKey)) throw new PatientDataError(503, 'Falta NUXT_SUPABASE_SECRET_KEY: utiliza una clave privada de servidor, nunca una clave publicable.')
  async function request(query: Record<string, string>, method = 'GET', body?: unknown, count = false) {
    const url = new URL(`/rest/v1/${table}`, base.origin)
    url.search = new URLSearchParams(query).toString()
    const headers: Record<string, string> = { apikey: config.secretKey, Accept: 'application/json', Prefer: count ? 'count=exact' : 'return=representation' }
    if (config.secretKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.secretKey}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    let response: Response
    try { response = await fetcher(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) }) } catch { throw new PatientDataError(503, 'No se pudo conectar con Supabase. Inténtalo nuevamente.') }
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      if (data?.code === '23505') throw new PatientDataError(409, 'Ya existe un paciente con ese tipo y número de documento.')
      if (data?.code === 'PGRST205' || data?.code === '42P01') throw new PatientDataError(503, 'Falta crear las tablas de pacientes. Ejecuta la migración SQL en Supabase.')
      if ([401, 403].includes(response.status)) throw new PatientDataError(503, 'Supabase rechazó la clave privada o los permisos del servidor.')
      throw new PatientDataError(502, 'Supabase no pudo completar la operación de pacientes.')
    }
    if (!Array.isArray(data)) throw new PatientDataError(502, 'Respuesta no válida de Supabase.')
    return { rows: data as PatientRow[], total: Number(response.headers.get('content-range')?.split('/')[1] ?? NaN) }
  }
  const get = async (id: number, includeDeleted = false) => {
    const { rows } = await request({ id: `eq.${id}`, select: '*', limit: '1', ...(!includeDeleted ? { 'data_json->>deletedAt':'is.null' } : {}) })
    return rows[0] ? hydrate(rows[0]) : undefined
  }
  return {
    async list(includeDeleted = false) {
      const result: Patient[] = []
      for (;;) {
        const { rows, total } = await request({ select: '*', order: 'id.desc', offset: String(result.length), limit: '1000', ...(!includeDeleted ? {'data_json->>deletedAt':'is.null'} : {}) }, 'GET', undefined, true)
        result.push(...rows.map(hydrate))
        if (!rows.length || (Number.isFinite(total) ? result.length >= total : rows.length < 1000)) return result
      }
    },
    get,
    async create(input: unknown) {
      if(input && typeof input==='object' && Object.hasOwn(input,'payments')) throw new PatientDataError(400,'Registra los pagos desde el módulo Pagos.')
      const data = validatePatient(input)
      const { rows } = await request({ select: '*' }, 'POST', { name: data.name, birthday: data.birthday, document_type: data.documentType, document_number: data.dni, status: data.status, data_json: data })
      if (!rows[0]) throw new PatientDataError(502, 'Supabase no confirmó el registro del paciente.')
      return hydrate(rows[0])
    },
    async setDeleted(id: number, version: number, deleted: boolean) {
      if (!Number.isSafeInteger(id) || id < 1 || !Number.isInteger(version) || version < 1) throw new PatientDataError(400,'Identificador o versión del paciente no válido.')
      const current = await get(id,true)
      if (!current) throw new PatientDataError(404,'Paciente no encontrado.')
      if (current.version !== version) throw new PatientDataError(409,'El paciente cambió en otra sesión. Actualiza el listado antes de continuar.')
      const data = { ...current }
      if (deleted) data.deletedAt = new Date().toISOString()
      else delete data.deletedAt
      const { rows } = await request({ id:`eq.${id}`,version:`eq.${version}`,select:'*' },'PATCH',{data_json:data,version:version+1})
      if (!rows[0]) throw new PatientDataError(409,'El paciente cambió durante la operación. Actualiza el listado.')
      return hydrate(rows[0])
    },
    async appendPayment(id:number,payment:PaymentRecord) {
      validateStoredPayments([payment])
      const current=await get(id)
      if(!current) throw new PatientDataError(404,'Paciente no encontrado.')
      const existing=current.payments?.find(item=>item.id===payment.id)
      if(existing) {
        if(paymentFingerprint(existing)!==paymentFingerprint(payment)) throw new PatientDataError(409,'Ese identificador ya corresponde a un pago distinto. Actualiza el formulario.')
        return current
      }
      if((current.payments??[]).some(previous=>previous.appointmentIds.some(appointmentId=>payment.appointmentIds.includes(appointmentId)))) throw new PatientDataError(409,'Una de las citas seleccionadas ya tiene un pago registrado. Actualiza los pagos.')
      const data=validatePatient({...current,payments:[...(current.payments??[]),payment]})
      if(JSON.stringify(data).length>2500000) throw new PatientDataError(413,'La ficha alcanzó el tamaño máximo para nuevos pagos. Contacta al administrador.')
      const {rows}=await request({id:`eq.${id}`,version:`eq.${current.version}`,select:'*'},'PATCH',{data_json:data,version:current.version!+1})
      if(!rows[0]) {
        const latest=await get(id)
        const committed=latest?.payments?.find(item=>item.id===payment.id)
        if(latest&&committed&&paymentFingerprint(committed)===paymentFingerprint(payment)) return latest
        throw new PatientDataError(409,'La ficha cambió durante el registro. Actualiza e intenta nuevamente; el pago no se duplicará.')
      }
      return hydrate(rows[0])
    },
    async update(id: number, changes: Partial<Patient>, version: number) {
      if(Object.hasOwn(changes,'payments')) throw new PatientDataError(400,'Los pagos se gestionan exclusivamente desde el módulo Pagos.')
      const current = await get(id)
      if (!current) throw new PatientDataError(404, 'Paciente no encontrado.')
      if (current.version !== version) throw new PatientDataError(409, 'El paciente cambió en otra sesión. Recarga antes de guardar.')
      const merged = { ...current, ...changes }
      if (!Object.hasOwn(changes, 'clinicalRecord') && current.clinicalRecord) {
        merged.clinicalRecord = { ...current.clinicalRecord }
        if (Object.hasOwn(changes, 'diagnosis')) merged.clinicalRecord.diagnosis = changes.diagnosis ?? ''
        if (Object.hasOwn(changes, 'diagnosisDetail')) merged.clinicalRecord.diagnosisDetail = changes.diagnosisDetail ?? ''
      }
      const data = validatePatient(merged)
      const { rows } = await request({ id: `eq.${id}`, version: `eq.${version}`, select: '*' }, 'PATCH', { name: data.name, birthday: data.birthday, document_type: data.documentType, document_number: data.dni, status: data.status, data_json: data, version: version + 1 })
      if (!rows[0]) throw new PatientDataError(409, 'El paciente cambió durante el guardado. Recarga antes de guardar.')
      return hydrate(rows[0])
    }
  }
}
