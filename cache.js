const directoryCache=(()=>{
 let db,epoch=0
 function open(){
  if(!db)db=new Promise((resolve,reject)=>{
   const req=indexedDB.open('folio-index',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('threads')
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(req.error)
  })
  return db
 }
 async function transaction(mode,fn){
  const connection=await open()
  return new Promise((resolve,reject)=>{
   const tx=connection.transaction('threads',mode)
   const request=fn(tx.objectStore('threads'))
   tx.oncomplete=()=>resolve(request?.result)
   tx.onabort=()=>reject(tx.error)
  })
 }
 const signature=()=>[o.outline,o.images||o.thumb,o.time].map(Boolean).join('/')
 const allowed=path=>o.cache&&/\/c\/[^/]+\/?$/.test(path)&&!chrome.extension?.inIncognitoContext
 async function read(path){
  if(!allowed(path))return
  const v=await transaction('readonly',store=>store.get(path))
  if(v?.schema===5&&v.previewLimit===20&&v.path===path&&v.rows?.length)return v
 }
 async function write(result,version=epoch){
  if(!allowed(result.path)||version!==epoch||!result.rows?.length)return
  const {path,scanned,partial,current,withOutline,media,needsMedia,needsOutline}=result
  const rows=result.rows.map(({tag,group,key,i,occurrence,picked,...r})=>({...r,thumbs:r.thumbs?.filter(x=>x.startsWith('data:image/'))}))
  await transaction('readwrite',store=>{
   if(version===epoch&&allowed(path))return store.put({schema:5,previewLimit:20,path,scanned,partial,current,withOutline,media,needsMedia,needsOutline,signature:signature(),rows},path)
  })
 }
 async function clear(){
  epoch++
  await transaction('readwrite',store=>store.clear())
  await chrome.storage.local.set({cacheReset:Date.now()})
 }
 return {read,write,clear,signature,get epoch(){return epoch}}
})()
