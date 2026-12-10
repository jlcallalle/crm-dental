import assert from 'node:assert/strict'
import test from 'node:test'
import { lookupDni } from '../server/data/decolecta-dni.ts'
const dni='12345678',token='fake-decolecta-test-token'
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}})
test('DNI lookup uses the fixed endpoint, an exact eight-digit document and a private bearer token',async()=>{
  const result=await lookupDni(dni,token,async(url,options)=>{
    assert.equal(url.origin,'https://api.decolecta.com')
    assert.equal(url.pathname,'/v1/reniec/dni')
    assert.equal(url.searchParams.get('numero'),dni)
    assert.equal(options.headers.Authorization,`Bearer ${token}`)
    assert.equal(options.redirect,'error')
    return response({document_number:dni,full_name:'  PERSONA  DE PRUEBA ',other_sensitive_field:'not exposed'})
  })
  assert.deepEqual(result,{documentNumber:dni,fullName:'Persona De Prueba'})
  assert.ok(!JSON.stringify(result).includes(token))
})
test('invalid DNI and missing token fail before contacting the provider',async()=>{
  let calls=0
  const fetcher=async()=>{calls++;throw Error('Should not call')}
  for(const value of ['',12345678,'1234567','123456789','1234ABCD','12345678&x=1']) await assert.rejects(()=>lookupDni(value,token,fetcher),error=>error.statusCode===400)
  await assert.rejects(()=>lookupDni(dni,'',fetcher),error=>error.statusCode===503)
  assert.equal(calls,0)
})
test('lookup prioritizes given names before surnames and formats their capitalization',async()=>{
  const result=await lookupDni(dni,token,async()=>response({document_number:dni,first_name:'JORGE LUIS',first_last_name:'CALLALLE',second_last_name:'TORRES',full_name:'CALLALLE TORRES JORGE LUIS'}))
  assert.equal(result.fullName,'Jorge Luis Callalle Torres')
})
test('mismatched documents, invalid responses and names that cannot fit the form are rejected',async()=>{
  for(const data of [null,[],{document_number:'87654321',full_name:'OTRA PERSONA'},{document_number:dni},{document_number:dni,full_name:'x'.repeat(101)}]) await assert.rejects(()=>lookupDni(dni,token,async()=>response(data)),error=>error.statusCode===502)
})
test('provider errors are safe and leave manual entry available',async()=>{
  for(const [status,expected] of [[400,404],[404,404],[422,404],[401,503],[403,503],[429,429],[500,503]]) {
    await assert.rejects(()=>lookupDni(dni,token,async()=>response({message:`private details ${token}`},status)),error=>error.statusCode===expected && !error.message.includes(token) && !error.message.includes('private details'))
  }
  await assert.rejects(()=>lookupDni(dni,token,async()=>{throw Error(token)}),error=>error.statusCode===503 && !error.message.includes(token))
})
