import type { Patient } from '../../app/types/dashboard'
import type { ClinicalRecord, OdontogramEntry, OdontogramStatus, ToothSurface } from '../../app/types/clinical'
import { toothRows, toothConditions } from '../../app/utils/clinical.ts'
import { validateStoredPayments, PaymentError } from './payment-validation.ts'

export class PatientDataError extends Error {
  statusCode: number
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode }
}
const invalid = (message: string): never => { throw new PatientDataError(400, message) }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('El registro debe ser un objeto.')
  return value as Record<string, unknown>
}
function text(value: unknown, name: string, max = 3000) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string' || value.length > max) invalid(`${name}: texto no válido o demasiado largo.`)
  return (value as string).trim()
}
function date(value: unknown, name: string) {
  const result = text(value, name, 10)
  const parsed = new Date(`${result}T12:00:00Z`)
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date())
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== result || result > today) invalid(`${name}: fecha no válida.`)
  return result
}
function amount(value: unknown, name: string, max = 1000000) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) invalid(`${name}: importe no válido.`)
  return Math.round((value as number) * 100) / 100
}
function array(value: unknown, max: number) {
  if (!Array.isArray(value) || value.length > max) invalid('La lista de registros no es válida.')
  return value as unknown[]
}
function dentalSurfaces(value: unknown): ToothSurface[] {
  const surfaces = array(value, 5)
  if (new Set(surfaces).size !== surfaces.length || surfaces.some(surface => !['vestibular', 'lingual', 'mesial', 'distal', 'occlusal'].includes(String(surface)))) invalid('Superficies dentales no válidas.')
  return surfaces as ToothSurface[]
}
function timestamp(value: unknown, name: string, allowEmpty = false) {
  const result = text(value, name, 30)
  if (allowEmpty && !result) return ''
  if (!result || !Number.isFinite(Date.parse(result)) || new Date(result).toISOString() !== result) invalid(`${name}: fecha y hora no válidas.`)
  return result
}
function dentalEntry(value: unknown): OdontogramEntry {
  const item = object(value)
  const id = text(item.id, 'Identificador odontológico', 100)
  if (!id || !['finding', 'treatment'].includes(String(item.kind))) invalid('Tipo de registro odontológico no válido.')
  if (!toothConditions.some(condition => condition.value === item.condition)) invalid('Condición dental no válida.')
  const procedure = text(item.procedure, 'Procedimiento', 200)
  if (item.kind === 'treatment' && !procedure) invalid('El procedimiento es obligatorio.')
  const createdAt = timestamp(item.createdAt, 'Fecha del registro odontológico', id.startsWith('legacy-'))
  let current: OdontogramStatus = item.kind === 'finding' ? 'active' : 'planned'
  let previousDate = createdAt
  const history = array(item.history, 10).map(value => {
    const event = object(value)
    const allowed = item.kind === 'finding' ? current === 'active' ? ['resolved', 'discarded'] : [] : current === 'planned' ? ['in_progress', 'completed', 'cancelled'] : current === 'in_progress' ? ['completed', 'cancelled'] : []
    if (!allowed.includes(String(event.status))) invalid('Cambio de estado odontológico no válido.')
    const reason = text(event.reason, 'Motivo odontológico', 1500), professional = text(event.professional, 'Profesional', 150)
    if (!reason || !professional) invalid('El motivo y el profesional son obligatorios en el historial odontológico.')
    const date = timestamp(event.date, 'Fecha del cambio odontológico')
    if (previousDate && date < previousDate) invalid('El historial odontológico debe estar en orden cronológico.')
    current = event.status as OdontogramStatus
    previousDate = date
    return { status: current, reason, professional, date }
  })
  if (item.status !== current) invalid('El estado del registro no coincide con su historial.')
  let reset: OdontogramEntry['reset']
  if (item.reset !== undefined) {
    const value = object(item.reset)
    const date = timestamp(value.date, 'Fecha de restablecimiento')
    const professional = text(value.professional, 'Profesional de restablecimiento', 150)
    const reason = text(value.reason, 'Motivo de restablecimiento', 1500)
    if (!professional || !reason || (previousDate && date < previousDate)) invalid('El restablecimiento requiere motivo, profesional y una fecha posterior al registro.')
    reset = { date, professional, reason }
  }
  return { id, kind: item.kind as OdontogramEntry['kind'], condition: item.condition as OdontogramEntry['condition'], procedure,
    createdAt, surfaces: dentalSurfaces(item.surfaces), notes: text(item.notes, 'Notas odontológicas', 1500),
    professional: text(item.professional, 'Profesional', 150), status: current, history, ...(reset ? { reset } : {}) }
}
function clinical(value: unknown): ClinicalRecord {
  const source = object(value)
  const teeth = new Set(toothRows.flatMap(row => row.teeth))
  const seen = new Set<number>()
  const record: ClinicalRecord = {
    date: date(source.date, 'Fecha de historia clínica'), dentist: text(source.dentist, 'Odontólogo', 150),
    extraoral: text(source.extraoral, 'Examen extraoral', 4000), intraoral: text(source.intraoral, 'Examen intraoral', 4000),
    diagnosis: text(source.diagnosis, 'Diagnóstico', 250), diagnosisDetail: text(source.diagnosisDetail, 'Detalle del diagnóstico'),
    treatmentPlan: text(source.treatmentPlan, 'Plan de tratamiento', 6000), observations: text(source.observations, 'Observaciones', 4000),
    odontogram: array(source.odontogram, 52).map(value => {
      const item = object(value)
      if (typeof item.tooth !== 'number' || !teeth.has(item.tooth) || seen.has(item.tooth)) invalid('Pieza dental no válida o duplicada.')
      seen.add(item.tooth as number)
      if (!toothConditions.some(condition => condition.value === item.condition)) invalid('Condición dental no válida.')
      const surfaces = dentalSurfaces(item.surfaces)
      const records = item.records === undefined ? undefined : array(item.records, 200).map(dentalEntry)
      if (records && new Set(records.map(entry => entry.id)).size !== records.length) invalid('Hay registros duplicados en una pieza dental.')
      return { tooth: item.tooth, condition: item.condition, surfaces, notes: text(item.notes, 'Notas de pieza', 1500), ...(records === undefined ? {} : { records }) } as ClinicalRecord['odontogram'][number]
    }),
    budget: array(source.budget, 1000).map(value => {
      const item = object(value)
      if (!Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 100) invalid('Cantidad de servicios no válida.')
      const service = text(item.service, 'Servicio', 200), id = text(item.id, 'Identificador', 100)
      if (!service || !id) invalid('El servicio y su identificador son obligatorios.')
      return { id, service, tooth: text(item.tooth, 'Piezas', 80), quantity: Number(item.quantity), unitPrice: amount(item.unitPrice, 'Costo unitario') }
    }),
    evolution: array(source.evolution, 10000).map(value => {
      const item = object(value)
      const id = text(item.id, 'Identificador', 100), treatment = text(item.treatment, 'Tratamiento realizado'), dentist = text(item.dentist, 'Profesional', 150)
      if (!id || !treatment || !dentist) invalid('Completa el tratamiento y el profesional de cada evolución.')
      return { id, date: date(item.date, 'Fecha de atención'), treatment, dentist, payment: amount(item.payment, 'Abono') }
    })
  }
  if (new Set(record.budget.map(item => item.id)).size !== record.budget.length || new Set(record.evolution.map(item => item.id)).size !== record.evolution.length) invalid('Hay identificadores duplicados en la historia clínica.')
  return record
}
export function validatePatient(value: unknown): Omit<Patient, 'id' | 'version' | 'updatedAt' | 'createdAt'> {
  const input = object(value)
  const name = text(input.name, 'Nombre', 100)
  if (name.length < 2) invalid('Ingresa el nombre completo del paciente.')
  const documentType = input.documentType ?? 'DNI', status = input.status ?? 'consulta', allergy = input.medicationAllergy ?? 'unknown'
  if (typeof documentType !== 'string' || !['DNI', 'CE', 'Pasaporte', 'Otro'].includes(documentType)) invalid('Tipo de documento no válido.')
  if (typeof status !== 'string' || !['activo', 'alta', 'consulta', 'en proceso', 'evaluacion', 'inactivo'].includes(status)) invalid('Estado del paciente no válido.')
  if (typeof allergy !== 'string' || !['unknown', 'yes', 'no'].includes(allergy)) invalid('Estado de alergias no válido.')
  const dni = text(input.dni, 'Documento', 20).toUpperCase()
  if (dni && documentType === 'DNI' && !/^\d{8}$/.test(dni)) invalid('El DNI debe tener 8 dígitos.')
  const allergyDetails = allergy === 'yes' ? text(input.allergyDetails, 'Alergias', 500) : ''
  if (allergy === 'yes' && !allergyDetails) invalid('Indica a qué medicamento es alérgico el paciente.')
  const email = text(input.email, 'Correo', 150)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid('Correo electrónico no válido.')
  if (!Number.isInteger(input.painScore ?? 0)) invalid('EVA debe ser un entero entre 0 y 10.')
  const record = input.clinicalRecord == null ? undefined : clinical(input.clinicalRecord)
  let payments:Patient['payments']
  try { payments=validateStoredPayments(input.payments) } catch(error) { if(error instanceof PaymentError) invalid(error.message); throw error }
  return {
    name, birthday: date(input.birthday, 'Fecha de nacimiento'), dni, documentType: documentType as Patient['documentType'], status: status as Patient['status'],
    phone: text(input.phone, 'Celular', 20), email, address: text(input.address, 'Dirección', 250), referralSource: text(input.referralSource, 'Origen', 100),
    diagnosis: record?.diagnosis ?? text(input.diagnosis, 'Diagnóstico', 250), diagnosisDetail: record?.diagnosisDetail ?? text(input.diagnosisDetail, 'Detalle del diagnóstico'),
    history: text(input.history, 'Antecedentes personales'), occupation: text(input.occupation, 'Ocupación', 100), painScore: amount(input.painScore ?? 0, 'EVA', 10),
    civilStatus: text(input.civilStatus, 'Estado civil', 100), landline: text(input.landline, 'Telefono', 20), origin: text(input.origin, 'Procedencia', 150),
    familyHistory: text(input.familyHistory, 'Antecedentes familiares'), medicationAllergy: allergy as Patient['medicationAllergy'], allergyDetails, clinicalRecord: record, payments
  }
}
