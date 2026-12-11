import { authorizedAttachments, attachmentOperation } from '../../../../utils/attachment-api'
export default defineEventHandler(async event=>{
  const {id,storage} = await authorizedAttachments(event)
  return attachmentOperation(()=>storage.list(id))
})
