// Test-only preload: synthetic DNI responses. Never imported by the production app.
const originalFetch=globalThis.fetch
globalThis.fetch=async(input,options)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url)
  if (url.origin==='https://api.decolecta.com' && url.pathname==='/v1/reniec/dni') {
    await new Promise(resolve=>setTimeout(resolve,500))
    const dni=url.searchParams.get('numero')
    const data=dni==='00000000'?{message:'No encontrado'}:{document_number:dni,full_name:dni==='12345678'?'PERSONA DE PRUEBA LOCAL':'OTRA PERSONA DE PRUEBA'}
    return new Response(JSON.stringify(data),{status:dni==='00000000'?404:200,headers:{'content-type':'application/json'}})
  }
  return originalFetch(input,options)
}
