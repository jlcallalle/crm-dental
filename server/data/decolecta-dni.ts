export class DniLookupError extends Error {
  statusCode: number
  constructor(statusCode: number, message: string) { super(message); this.statusCode = statusCode }
}
export async function lookupDni(dni: unknown, token: string, fetcher: typeof fetch = fetch) {
  if (typeof dni !== 'string' || !/^\d{8}$/.test(dni)) throw new DniLookupError(400,'Ingresa un DNI de 8 dígitos.')
  if (typeof token !== 'string' || !token.trim()) throw new DniLookupError(503,'La consulta de DNI todavía no está configurada. Puedes ingresar el nombre manualmente.')
  const url = new URL('https://api.decolecta.com/v1/reniec/dni')
  url.searchParams.set('numero',dni)
  let response: Response
  try {
    response = await fetcher(url,{headers:{Accept:'application/json',Authorization:`Bearer ${token.trim()}`},signal:AbortSignal.timeout(10000),redirect:'error',cache:'no-store'})
  } catch { throw new DniLookupError(503,'No se pudo conectar con el servicio de DNI. Inténtalo nuevamente o ingresa el nombre manualmente.') }
  if (!response.ok) {
    if ([400,404,422].includes(response.status)) throw new DniLookupError(404,'No se encontraron datos para este DNI. Verifica el número o ingresa el nombre manualmente.')
    if (response.status === 429) throw new DniLookupError(429,'Se alcanzó el límite de consultas de DNI. Inténtalo más tarde o ingresa el nombre manualmente.')
    throw new DniLookupError(503,'El servicio de consulta de DNI no está disponible. Puedes ingresar el nombre manualmente.')
  }
  const data = await response.json().catch(()=>null)
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.document_number !== dni) throw new DniLookupError(502,'El servicio devolvió datos que no corresponden al DNI consultado.')
  const hasNameParts = typeof data.first_name === 'string' && data.first_name.trim() && typeof data.first_last_name === 'string' && data.first_last_name.trim()
  const name = hasNameParts ? [data.first_name,data.first_last_name,data.second_last_name].filter(value=>typeof value === 'string' && value.trim()).join(' ') : typeof data.full_name === 'string' ? data.full_name : ''
  const fullName = name.trim().replace(/\s+/g,' ').toLocaleLowerCase('es-PE').replace(/(^|[\s’'-])\p{L}/gu,letter=>letter.toLocaleUpperCase('es-PE'))
  if (fullName.length < 2 || fullName.length > 100) throw new DniLookupError(502,'No se recibió un nombre válido. Completa el nombre manualmente.')
  return {documentNumber:dni,fullName}
}
