import { sameOriginRequest } from '../../../../utils/auth'
import { authorizedAttachments, attachmentOperation } from '../../../../utils/attachment-api'
export default defineEventHandler(async event=>{
  const {id,storage} = await authorizedAttachments(event)
  sameOriginRequest(event)
  await attachmentOperation(()=>storage.remove(id,getRouterParam(event,'key') ?? ''))
  return {success:true}
})
