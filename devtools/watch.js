;(()=>{
  if(globalThis.folioDevWatching)return
  globalThis.folioDevWatching=true
  function check(){
    if(!chrome.runtime?.id){
      clearInterval(timer)
      document.removeEventListener('visibilitychange',check)
      return
    }
    if(!document.hidden)chrome.runtime.sendMessage({type:'folio-check-build'}).catch(()=>{})
  }
  const timer=setInterval(check,5000)
  document.addEventListener('visibilitychange',check)
})()
