import type { Appointment, AppointmentStatus } from '../../app/types/dashboard'
import { availableTimes, validDate } from '../../app/utils/calendar.ts'

export class AppointmentDataError extends Error {
  statusCode: number
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode }
}
export type AppointmentInput = Omit<Appointment,'id' | 'version' | 'updatedAt'>
export function validateAppointment(input: unknown, today: string, current?: Appointment): AppointmentInput {
  const invalid = (message: string): never => { throw new AppointmentDataError(400,message) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('Datos de la cita no válidos.')
  const item = input as Record<string,unknown>
  const text = (key: string, max: number) => {
    const value=item[key]
    if (typeof value !== 'string' || !value.trim() || value.length > max) invalid(`Completa ${key === 'dentist' ? 'el odontólogo' : key === 'consultingRoom' ? 'el consultorio' : 'el tratamiento'} con un texto válido.`)
    return (value as string).trim()
  }
  if (!Number.isSafeInteger(item.patientId) || (item.patientId as number) < 1) invalid('Selecciona un paciente registrado.')
  const dentist=text('dentist',150), consultingRoom=text('consultingRoom',150), treatment=text('treatment',250)
  if (typeof item.date !== 'string' || !validDate(item.date)) invalid('Fecha de cita no válida.')
  if (typeof item.time !== 'string' || !/^\d{2}:\d{2}$/.test(item.time)) invalid('Hora de cita no válida.')
  const duration=item.duration ?? 60
  if (typeof duration !== 'number' || ![15,30,45,60,90,120].includes(duration)) invalid('Duración de cita no válida.')
  if (!['programado','confirmada','asistio','cancelada','no_asistio'].includes(item.status as string)) invalid('Estado de cita no válido.')
  const date=item.date as string, time=item.time as string
  if (!availableTimes([],date,dentist,duration as number).includes(time)) invalid('El horario debe ser de lunes a sábado, de 9:00 a 20:00, con pausa de 12:00 a 14:00 y turnos cada 15 minutos.')
  const unchanged=current && current.date===date && current.time===time && current.dentist.trim().toLocaleLowerCase('es')===dentist.toLocaleLowerCase('es') && (current.duration ?? 60)===duration
  if (date < today && !unchanged) invalid('Las citas nuevas y reprogramadas deben tener una fecha desde hoy.')
  return { patientId:item.patientId as number,date,time,dentist,consultingRoom,treatment,duration:duration as number,status:item.status as AppointmentStatus }
}
interface AppointmentRow { id:number; patient_id:number; appointment_date:string; start_time:string; dentist:string; consulting_room:string; treatment:string; duration:number; status:AppointmentStatus; version:number; updated_at:string }
const columns='id,patient_id,appointment_date,start_time,dentist,consulting_room,treatment,duration,status,version,updated_at'
function hydrate(row: AppointmentRow): Appointment {
  if (!Number.isSafeInteger(row.id) || row.id < 1 || !Number.isInteger(row.version) || row.version < 1 || !Number.isSafeInteger(row.patient_id) || typeof row.start_time !== 'string') throw new AppointmentDataError(502,'Supabase devolvió una cita no válida.')
  return { id:row.id,patientId:row.patient_id,date:row.appointment_date,time:row.start_time.slice(0,5),dentist:row.dentist,consultingRoom:row.consulting_room,treatment:row.treatment,duration:row.duration,status:row.status,version:row.version,updatedAt:row.updated_at }
}
function rowInput(item: AppointmentInput) {
  return { patient_id:item.patientId,appointment_date:item.date,start_time:item.time,dentist:item.dentist,consulting_room:item.consultingRoom,treatment:item.treatment,duration:item.duration,status:item.status }
}
function privateKey(key: string) {
  if (key.startsWith('sb_secret_')) return true
  try { return JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role === 'service_role' } catch { return false }
}
export function supabaseAppointments(config: {url:string;secretKey:string}, fetcher:typeof fetch=fetch, today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(new Date())) {
  let base:URL
  try { base=new URL(config.url) } catch { throw new AppointmentDataError(503,'Configura la URL del proyecto Supabase.') }
  if (base.protocol!=='https:' && !(base.protocol==='http:' && ['127.0.0.1','localhost'].includes(base.hostname))) throw new AppointmentDataError(503,'La URL de Supabase debe usar HTTPS.')
  if (!privateKey(config.secretKey)) throw new AppointmentDataError(503,'Configura una clave privada de Supabase en el servidor.')
  async function request(query:Record<string,string>,method='GET',body?:unknown) {
    const url=new URL('/rest/v1/crm_dental_appointments',base.origin)
    url.search=new URLSearchParams({select:columns,...query}).toString()
    const headers:Record<string,string>={apikey:config.secretKey,Accept:'application/json',Prefer:method==='GET'?'count=exact':'return=representation'}
    if (config.secretKey.startsWith('eyJ')) headers.Authorization=`Bearer ${config.secretKey}`
    if (body!==undefined) headers['Content-Type']='application/json'
    let response:Response
    try { response=await fetcher(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)}) } catch { throw new AppointmentDataError(503,'No se pudo conectar con Supabase. La cita no se guardó.') }
    const data=await response.json().catch(()=>null)
    if (!response.ok) {
      if (method==='DELETE' && data?.code==='42501') throw new AppointmentDataError(503,'Falta habilitar la eliminación de citas en Supabase. Aplica la migración grant_crm_appointments_delete.')
      if (['42P01','PGRST205'].includes(data?.code)) throw new AppointmentDataError(503,'Falta crear la tabla de citas. Aplica la migración create_crm_appointments en Supabase.')
      if (data?.code==='23P01') throw new AppointmentDataError(409,'El odontólogo ya tiene una cita en ese horario. Actualiza la agenda y elige otro turno.')
      if (data?.code==='23503') throw new AppointmentDataError(400,'El paciente no existe. Actualiza el listado de pacientes.')
      if (['23514','22007','22008'].includes(data?.code)) throw new AppointmentDataError(400,'La fecha, el horario o los datos de la cita no son válidos.')
      if ([401,403].includes(response.status)) throw new AppointmentDataError(503,'Supabase rechazó la clave privada o los permisos del servidor.')
      throw new AppointmentDataError(502,'Supabase no pudo completar la operación de citas.')
    }
    if (!Array.isArray(data)) throw new AppointmentDataError(502,'Respuesta de citas no válida.')
    return {rows:data.map(hydrate),total:Number(response.headers.get('content-range')?.split('/')[1] ?? NaN)}
  }
  async function get(id:number) {
    const {rows}=await request({id:`eq.${id}`,limit:'1'})
    return rows[0]
  }
  return {
    async list() {
      const appointments:Appointment[]=[]
      for (;;) {
        const {rows,total}=await request({order:'id.asc',offset:String(appointments.length),limit:'1000'})
        appointments.push(...rows)
        if (!rows.length || (Number.isFinite(total)?appointments.length>=total:rows.length<1000)) return appointments
      }
    },
    async create(input:unknown) {
      const item=validateAppointment(input,today())
      const {rows}=await request({},'POST',rowInput(item))
      if (!rows[0]) throw new AppointmentDataError(502,'Supabase no confirmó el registro de la cita.')
      return rows[0]
    },
    async remove(id:number,version:number) {
      if (!Number.isSafeInteger(id) || id<1 || !Number.isInteger(version) || version<1) throw new AppointmentDataError(400,'Identificador o versión de cita no válidos.')
      const current=await get(id)
      if (!current) throw new AppointmentDataError(404,'Cita no encontrada.')
      if (current.version!==version) throw new AppointmentDataError(409,'La cita cambió en otra sesión. Actualiza la agenda antes de eliminar.')
      const {rows}=await request({id:`eq.${id}`,version:`eq.${version}`},'DELETE')
      if (!rows[0]) throw new AppointmentDataError(409,'La cita cambió durante la eliminación. Actualiza la agenda antes de continuar.')
      return rows[0]
    },
    async update(id:number,changes:unknown,version:number) {
      if (!Number.isSafeInteger(id) || id<1 || !Number.isInteger(version) || version<1 || !changes || typeof changes!=='object' || Array.isArray(changes)) throw new AppointmentDataError(400,'Identificador, versión o datos de cita no válidos.')
      const current=await get(id)
      if (!current) throw new AppointmentDataError(404,'Cita no encontrada.')
      if (current.version!==version) throw new AppointmentDataError(409,'La cita cambió en otra sesión. Actualiza la agenda antes de guardar.')
      const item=validateAppointment({...current,...changes},today(),current)
      const {rows}=await request({id:`eq.${id}`,version:`eq.${version}`},'PATCH',{...rowInput(item),version:version+1})
      if (!rows[0]) throw new AppointmentDataError(409,'La cita cambió durante el guardado. Actualiza la agenda antes de guardar.')
      return rows[0]
    }
  }
}
