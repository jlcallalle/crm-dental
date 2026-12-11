// Isolated, in-memory Storage backend for integration and browser verification.
export function storageMock() {
  let bucket
  const objects=new Map()
  return async(req,res)=>{
    const url=new URL(req.url,'http://localhost')
    if(!url.pathname.startsWith('/storage/v1/')) return false
    const chunks=[]; for await(const chunk of req) chunks.push(chunk)
    const data=Buffer.concat(chunks)
    const json=(value,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(value));return true}
    if(url.pathname==='/storage/v1/bucket'&&req.method==='POST') {bucket=JSON.parse(data);return json(bucket)}
    if(url.pathname.startsWith('/storage/v1/bucket/')) return json(bucket??{message:'Bucket not found'},bucket?200:404)
    if(url.pathname.startsWith('/storage/v1/object/list/')) {
      const {prefix,offset,limit}=JSON.parse(data)
      return json([...objects.entries()].filter(([key])=>key.startsWith(prefix)).slice(offset,offset+limit).map(([key,file])=>({id:key,name:key.slice(prefix.length),metadata:{size:file.data.length},created_at:file.date})))
    }
    if(req.method==='DELETE' && url.pathname==='/storage/v1/object/crm-dental-attachments') { const {prefixes}=JSON.parse(data); for(const key of prefixes) objects.delete(key); return json([]) }
    const key=url.pathname.split('/crm-dental-attachments/')[1]
    if(req.method==='POST') {objects.set(key,{data,date:new Date().toISOString(),metadata:JSON.parse(Buffer.from(req.headers['x-metadata']??'e30=','base64').toString('utf8'))});return json({Key:key})}
    const file=objects.get(key)
    if(!file) return json({},404)
    if(url.pathname.startsWith('/storage/v1/object/info/')) return json({metadata:file.metadata})
    res.writeHead(200,{'content-type':'application/octet-stream'});res.end(file.data);return true
  }
}
