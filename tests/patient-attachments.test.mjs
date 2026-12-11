import assert from 'node:assert/strict'
import test from 'node:test'
import { patientAttachments, validateAttachment, attachmentInfo, attachmentLimit, validateAttachmentDetails } from '../server/data/patient-attachments.ts'
const config={url:'https://example.supabase.co',secretKey:'sb_secret_fake'}
const pdf=Buffer.from('%PDF-1.4\nTest document\n%%EOF')
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}})
test('validates signatures, MIME types, limits and safe names',()=>{
  const file=validateAttachment('Placa dental.pdf','application/pdf',pdf)
  assert.equal(attachmentInfo(file.key).name,'Placa dental.pdf')
  for(const [name,mime,data] of [['x.svg','image/svg+xml',Buffer.from('<svg/>')],['x.png','image/png',pdf],['x.pdf','image/png',pdf],['x.pdf','application/pdf',Buffer.alloc(0)],['x.pdf','application/pdf',Buffer.alloc(attachmentLimit+1)]]) assert.throws(()=>validateAttachment(name,mime,data))
  for(const key of ['../x.pdf','patients/2/x.pdf','bad','a'.repeat(36)+'--YQ.svg']) assert.throws(()=>attachmentInfo(key))
  const long=validateAttachment('á'.repeat(150)+'.pdf','application/pdf',pdf)
  assert.ok(attachmentInfo(long.key).name.endsWith('.pdf'))
})
test('creates a private restricted bucket on first upload and uses patient-specific paths',async()=>{
  const calls=[]
  const storage=patientAttachments(config,async(url,options)=>{
    calls.push({url,options})
    if(options.method==='GET') return json({message:'Bucket not found'},404)
    return json({})
  })
  const saved=await storage.upload(12,'placa.pdf','application/pdf',pdf,{category:'Resultado de examen',description:'Radiografía de control'})
  const body=JSON.parse(calls[1].options.body)
  assert.equal(body.public,false); assert.equal(body.file_size_limit,attachmentLimit)
  assert.deepEqual(body.allowed_mime_types,['image/jpeg','image/png','image/webp','application/pdf'])
  assert.match(calls[2].url.pathname,/\/patients\/12\//)
  assert.equal(calls[2].options.headers.apikey,config.secretKey)
  assert.equal(saved.size,pdf.length)
  assert.equal(saved.description,'Radiografía de control')
  assert.deepEqual(JSON.parse(Buffer.from(calls[2].options.headers['x-metadata'],'base64').toString()),{category:'Resultado de examen',description:'Radiografía de control'})
})
test('rejects public buckets and invalid uploads before writing',async()=>{
  let calls=0
  const storage=patientAttachments(config,async()=>{calls++;return json({public:true})})
  await assert.rejects(()=>storage.upload(1,'x.pdf','application/pdf',pdf),/privado/)
  assert.equal(calls,1)
  await assert.rejects(()=>storage.upload(1,'x.png','image/png',pdf))
  assert.equal(calls,1)
})
test('lists only supported files and paginates within the patient folder',async()=>{
  const file=validateAttachment('placa.pdf','application/pdf',pdf)
  let lists=0
  const storage=patientAttachments(config,async(url,options)=>{
    if(url.pathname.includes('/object/info/')) return json({metadata:{category:'Informe externo',description:'Prueba'}})
    if(options.method==='GET') return json({public:false})
    const body=JSON.parse(options.body)
    assert.equal(body.prefix,'patients/7/')
    assert.equal(body.offset,lists*100)
    lists++
    return json(lists===1?Array.from({length:100},()=>({id:'id',name:file.key,metadata:{size:pdf.length}})):[])
  })
  const files=await storage.list(7)
  assert.equal(files.length,100); assert.equal(lists,2)
  assert.equal(files[0].category,'Informe externo'); assert.equal(files[0].description,'Prueba')
})
test('download cannot escape patient folder and validates stored content',async()=>{
  const file=validateAttachment('x.pdf','application/pdf',pdf)
  const storage=patientAttachments(config,async(url)=>{
    if(url.pathname.includes('/bucket/')) return json({public:false})
    assert.equal(url.pathname,`/storage/v1/object/authenticated/crm-dental-attachments/patients/7/${file.key}`)
    return new Response(pdf)
  })
  assert.deepEqual((await storage.download(7,file.key)).data,pdf)
  await assert.rejects(()=>storage.download(7,'../x.pdf'))
  await assert.rejects(()=>storage.list(-1))
})
test('missing bucket lists empty and provider errors are safely reported',async()=>{
  assert.deepEqual(await patientAttachments(config,async()=>json({message:'Bucket not found'},404)).list(1),[])
  await assert.rejects(()=>patientAttachments(config,async()=>{throw Error('secret')}).list(1),error=>!error.message.includes('secret')&&error.statusCode===503)
})

test('attachment details validate category and description and support existing files',()=>{
  assert.deepEqual(validateAttachmentDetails(),{category:'Otro',description:''})
  assert.deepEqual(validateAttachmentDetails({category:'Orden médica',description:'  Control anual  '}),{category:'Orden médica',description:'Control anual'})
  for(const value of [null,[],{category:'Inventado'},{category:2},{description:123},{description:'x'.repeat(1001)}]) assert.throws(()=>validateAttachmentDetails(value))
})

test('deletion targets exactly one file under the current patient and rejects path traversal',async()=>{
  const file=validateAttachment('x.pdf','application/pdf',pdf)
  const calls=[]
  const storage=patientAttachments(config,async(url,options)=>{
    calls.push({url,options})
    return json(options.method==='DELETE'?[]:{public:false})
  })
  await storage.remove(7,file.key)
  assert.equal(calls[1].options.method,'DELETE')
  assert.equal(calls[1].url.pathname,'/storage/v1/object/crm-dental-attachments')
  assert.deepEqual(JSON.parse(calls[1].options.body),{prefixes:[`patients/7/${file.key}`]})
  const count=calls.length
  await assert.rejects(()=>storage.remove(7,'../'+file.key))
  await assert.rejects(()=>storage.remove(-1,file.key))
  assert.equal(calls.length,count)
})
test('deletion rejects public buckets and propagates storage failures safely',async()=>{
  const file=validateAttachment('x.pdf','application/pdf',pdf)
  await assert.rejects(()=>patientAttachments(config,async()=>json({public:true})).remove(1,file.key),/privado/)
  await assert.rejects(()=>patientAttachments(config,async(url,options)=>json(options.method==='DELETE'?{error:'private upstream details'}:{public:false},options.method==='DELETE'?500:200)).remove(1,file.key),error=>error.statusCode===502&&!error.message.includes('private upstream'))
})
