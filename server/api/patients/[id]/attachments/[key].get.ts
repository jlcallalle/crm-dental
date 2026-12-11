import { authorizedAttachments, attachmentOperation } from '../../../../utils/attachment-api'
export default defineEventHandler(async event=>{
  const {id,storage} = await authorizedAttachments(event)
  const file = await attachmentOperation(()=>storage.download(id,getRouterParam(event,'key') ?? ''))
  setHeader(event,'Content-Type',file.type)
  setHeader(event,'X-Content-Type-Options','nosniff')
  setHeader(event,'Content-Security-Policy',"sandbox; default-src 'none'")
  setHeader(event,'Content-Disposition',`attachment; filename="adjunto.${file.key.split('.').at(-1)}"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g,'%27')}`)
  return file.data
})
