import { attachmentLimit, validateAttachmentDetails } from '../../../../data/patient-attachments'
import { sameOriginRequest } from '../../../../utils/auth'
import { authorizedAttachments, attachmentOperation } from '../../../../utils/attachment-api'
export default defineEventHandler(async event=>{
  const {id,storage} = await authorizedAttachments(event)
  sameOriginRequest(event)
  let metadata:unknown
  try { metadata = JSON.parse(decodeURIComponent(getHeader(event,'x-attachment-metadata') ?? '%7B%7D')) }
  catch { throw createError({statusCode:400,message:'Datos del adjunto no válidos.'}) }
  const details = await attachmentOperation(async()=>validateAttachmentDetails(metadata))
  // A raw, single-file body avoids multipart overhead and enforces a bounded read.
  const chunks:Buffer[] = []; let size=0
  for await (const chunk of event.node.req) {
    const bytes = Buffer.from(chunk); size += bytes.length
    if (size > attachmentLimit) throw createError({statusCode:413,message:'El archivo supera los 3 MB.'})
    chunks.push(bytes)
  }
  let name:string
  try { name = decodeURIComponent(getHeader(event,'x-file-name') ?? '') } catch { throw createError({statusCode:400,message:'Nombre de archivo no válido.'}) }
  return attachmentOperation(()=>storage.upload(id,name,getHeader(event,'content-type')?.split(';')[0] ?? '',Buffer.concat(chunks),details))
})
