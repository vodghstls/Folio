// Loaded only by the Windows development installer.
const build = chrome.runtime.getManifest().version_name
let pending = false
async function checkBuild() {
  if (pending) return
  pending = true
  try {
    const response = await fetch(chrome.runtime.getURL('manifest.json'), {cache: 'no-store'})
    const disk = await response.json()
    if (disk.name !== 'Folio Dev' || !/^dev-[a-f0-9]{40}$/.test(disk.version_name) ||
        disk.version_name === build) return
    // Don't loop if Chrome fails to adopt the new manifest.
    const key = build + '>' + disk.version_name
    const state = await chrome.storage.local.get('devReload')
    if (state.devReload === key) return
    await chrome.storage.local.set({devReload:key})
    chrome.runtime.reload()
  } catch (error) {
    console.warn('Folio Dev update check', error)
  } finally {
    pending = false
  }
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='folio-build')checkBuild()})
chrome.runtime.onMessage.addListener((m,s)=>{
  if (s.id===chrome.runtime.id && m.type==='folio-check-build') checkBuild()
})
async function startDev(){
  await chrome.alarms.create('folio-build',{periodInMinutes:1})
  await chrome.storage.local.remove('devReload')
  // Restore the reader on existing tabs without refreshing a chat or losing drafts.
  for(const tab of await chrome.tabs.query({url:'https://chatgpt.com/*'})){
    if(tab.discarded)continue
    try {
      await chrome.tabs.sendMessage(tab.id,{type:'folioDirectory',status:true})
    } catch {
      try {
        await chrome.scripting.executeScript({target:{tabId:tab.id},files:['reader.js','watch.js']})
      } catch(error){console.warn('Refresh this ChatGPT tab to reconnect Folio Dev',error)}
    }
  }
}
chrome.runtime.onInstalled.addListener(startDev)
chrome.runtime.onStartup.addListener(startDev)
