chrome.runtime.onMessage.addListener((m,s)=>{
 if(m.type==='open4'&&s.tab?.url?.startsWith('https://chatgpt.com/'))chrome.action.openPopup()
})
