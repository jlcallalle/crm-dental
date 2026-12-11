import { randomUUID } from 'node:crypto'
import { attachmentCategories } from '../../app/config/attachmentTypes.ts'

export const attachmentLimit = 3 * 1024 * 1024
export const attachmentBucket = 'crm-dental-attachments'
const types: Record<string,string> = { jpg:'image/jpeg', png:'image/png', webp:'image/webp', pdf:'application/pdf' }
export class AttachmentError extends Error {
  statusCode: number
  constructor(status: number, message: string) { super(message); this.statusCode = status }
}
export function validateAttachmentDetails(value: unknown = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AttachmentError(400,'Datos del adjunto no válidos.')
  const input = value as Record<string,unknown>
  const category = input.category ?? 'Otro', description = input.description ?? ''
  if (typeof category !== 'string' || !(attachmentCategories as readonly string[]).includes(category)) throw new AttachmentError(400,'Selecciona un tipo de adjunto válido.')
  if (typeof description !== 'string' || description.length > 1000) throw new AttachmentError(400,'La descripción debe tener como máximo 1000 caracteres.')
  return { category, description:description.trim() }
}
export function attachmentInfo(key: string) {
  const match = /^[a-f0-9-]{36}--([A-Za-z0-9_-]{1,650})\.(jpg|png|webp|pdf)$/.exec(key)
  if (!match) throw new AttachmentError(400,'Archivo no válido.')
  const name = Buffer.from(match[1]!, 'base64url').toString('utf8').replace(/[\x00-\x1f\x7f/\\]/g,'_')
  return { key, name, type:types[match[2]!]! }
}
export function validateAttachment(name: string, mime: string, data: Buffer) {
  if (!data.length || data.length > attachmentLimit) throw new AttachmentError(413,'El archivo debe pesar entre 1 byte y 3 MB.')
  const ext = name.split('.').at(-1)?.toLowerCase().replace('jpeg','jpg') ?? ''
  const valid = ext === 'pdf' ? data.subarray(0,5).toString() === '%PDF-' : ext === 'jpg' ? data[0] === 255 && data[1] === 216 && data[2] === 255 : ext === 'png' ? data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : ext === 'webp' ? data.subarray(0,4).toString() === 'RIFF' && data.subarray(8,12).toString() === 'WEBP' : false
  if (!valid || types[ext] !== mime) throw new AttachmentError(415,'Solo se permiten imágenes JPG, PNG, WebP y documentos PDF válidos.')
  const safeName = name.replace(/[\x00-\x1f\x7f/\\]/g,'_').replace(/\.[^.]*$/, '').slice(0,110) + '.' + ext
  return { key:`${randomUUID()}--${Buffer.from(safeName).toString('base64url')}.${ext}`, type:types[ext]! }
}
export function patientAttachments(config: { url:string; secretKey:string }, fetcher: typeof fetch = fetch) {
  let base: URL
  try { base = new URL(config.url) } catch { throw new AttachmentError(503,'Falta configurar Supabase.') }
  if ((base.protocol !== 'https:' && !(base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname))) || !config.secretKey) throw new AttachmentError(503,'Configuración de almacenamiento no válida.')
  async function request(path: string, method = 'GET', body?: BodyInit, mime?: string, extraHeaders:Record<string,string> = {}) {
    const headers: Record<string,string> = { apikey:config.secretKey,...extraHeaders }
    if (config.secretKey.startsWith('eyJ')) headers.Authorization = `Bearer ${config.secretKey}`
    if (mime) headers['Content-Type'] = mime
    try { return await fetcher(new URL(`/storage/v1/${path}`,base.origin),{method,headers,body,signal:AbortSignal.timeout(20000),redirect:'error',cache:'no-store'}) }
    catch { throw new AttachmentError(503,'No se pudo conectar con el almacenamiento. Inténtalo nuevamente.') }
  }
  const jsonRequest = (path: string, body: unknown) => request(path,'POST',JSON.stringify(body),'application/json')
  async function check(response: Response) {
    if (!response.ok) throw new AttachmentError(response.status === 404 ? 404 : 502,response.status === 404 ? 'Archivo no encontrado.' : 'No se pudo completar la operación de adjuntos en Supabase.')
  }
  async function bucket(create = false) {
    let response = await request(`bucket/${attachmentBucket}`)
    const data = await response.json().catch(()=>null)
    if (!response.ok && (response.status === 404 || data?.message === 'Bucket not found')) {
      if (!create) return false
      response = await jsonRequest('bucket',{id:attachmentBucket,name:attachmentBucket,public:false,file_size_limit:attachmentLimit,allowed_mime_types:Object.values(types)})
      if (!response.ok) {
        // A concurrent upload may have created it first; always recheck privacy.
        const retry = await request(`bucket/${attachmentBucket}`)
        await check(retry)
        if ((await retry.json()).public !== false) throw new AttachmentError(503,'El contenedor de adjuntos debe ser privado.')
      }
      return true
    }
    await check(response)
    if (data?.public !== false) throw new AttachmentError(503,'El contenedor de adjuntos debe ser privado.')
    return true
  }
  function prefix(id:number) {
    if (!Number.isSafeInteger(id) || id < 1) throw new AttachmentError(400,'Paciente no válido.')
    return `patients/${id}/`
  }
  return {
    async list(id:number) {
      const folder = prefix(id)
      if (!await bucket()) return []
      const files = []
      for (let offset=0;;offset+=100) {
        const response = await jsonRequest(`object/list/${attachmentBucket}`,{prefix:folder,limit:100,offset,sortBy:{column:'created_at',order:'desc'}})
        await check(response)
        const rows = await response.json()
        if (!Array.isArray(rows)) throw new AttachmentError(502,'Listado de adjuntos no válido.')
        const supported = rows.filter(row=>{
          if (!row.id || typeof row.name !== 'string') return false
          try { attachmentInfo(row.name); return true } catch { return false }
        })
        // Listing omits user metadata; the object info endpoint returns it.
        for (let i=0;i<supported.length;i+=10) {
          const batch = await Promise.all(supported.slice(i,i+10).map(async row=>{
            const details = await request(`object/info/${attachmentBucket}/${folder}${row.name}`)
            await check(details)
            const info = await details.json()
            return {...attachmentInfo(row.name),...validateAttachmentDetails(info.metadata ?? {}),size:Number(row.metadata?.size)||0,createdAt:row.created_at}
          }))
          files.push(...batch)
        }
        if (rows.length < 100) return files
      }
    },
    async upload(id:number, name:string, mime:string, data:Buffer, details:unknown = {}) {
      const folder = prefix(id), file = validateAttachment(name,mime,data)
      const metadata = validateAttachmentDetails(details)
      await bucket(true)
      const response = await request(`object/${attachmentBucket}/${folder}${file.key}`,'POST',new Uint8Array(data),file.type,{'x-metadata':Buffer.from(JSON.stringify(metadata)).toString('base64')})
      await check(response)
      return {...attachmentInfo(file.key),...metadata,size:data.length,createdAt:new Date().toISOString()}
    },
    async remove(id:number,key:string) {
      const folder = prefix(id), file = attachmentInfo(key)
      if (!await bucket()) throw new AttachmentError(404,'Archivo no encontrado.')
      const response = await request(`object/${attachmentBucket}`,'DELETE',JSON.stringify({prefixes:[`${folder}${file.key}`]}),'application/json')
      await check(response)
    },
    async download(id:number,key:string) {
      const folder = prefix(id), file = attachmentInfo(key)
      await bucket()
      const response = await request(`object/authenticated/${attachmentBucket}/${folder}${file.key}`)
      await check(response)
      const data = Buffer.from(await response.arrayBuffer())
      if (data.length > attachmentLimit) throw new AttachmentError(413,'El archivo supera el límite permitido.')
      validateAttachment(file.name,file.type,data)
      return {...file,data}
    }
  }
}
