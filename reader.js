async function collect(target,settings){
 const sync=target?.sync
 if(sync||target?.force){
  if(target.force)globalThis.folioCache=null
  target=null
 }
 // Stop walking text once the prompt is known to exceed the preview limit.
 function previewText(root,full=false){
  const walker=root.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  let text=''
  for(let n=walker.nextNode();n;n=walker.nextNode()){
   const parent=n.parentElement
   if(parent.closest('[data-testid*=attachment],[data-file-id],[data-file-name],a[download],.sr-only,svg,style,script,[role=toolbar],[hidden],[aria-hidden=true],[data-message-author-role=assistant],[data-turn=assistant]'))continue
   if(parent.closest('button,[role=button]')&&n.length<120)continue
   if(n.length<256&&/\.pdf\s*(?:pdf)?$|^PDF$/i.test(n.data.trim()))continue
   if(text&&parent.matches('p,li,.whitespace-pre-wrap')&&parent.firstChild===n)text+='\n'
   text+=full?n.data:n.substringData(0,1024)
   if(!full&&text.trim().length>512)return Array.from(text.trimStart()).slice(0,20).join('')+'…'
  }
  return full?text.trim():null
 }
 function pdfInfo({node,q}){
  const normalize=s=>s.normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g,'').trim()
  const meta=/^(?:[\s·•|,，:：()\-–—]|pdf|file|document|檔案|文件|文档|頁面?|上傳|下載|預覽|[\d.,]+\s*(?:[kmgt]?i?b|bytes?|頁|pages?))*$/i
  const name=s=>{
   s=normalize(s)
   const i=s.toLowerCase().lastIndexOf('.pdf')
   return i>0&&meta.test(s.slice(i+4))&&!/[?？!！。]/.test(s)&&!/(請|幫我|麻煩|分析|翻譯|解釋|整理|閱讀|總結|說明|解答|怎麼|如何|可以|轉成|轉為|上傳到|\b(?:please|read|translate|explain|summarize|convert|open|review|compare)\b)/i.test(s.slice(0,i))
  }
  const card='[data-testid*="file" i],[data-testid*="attachment" i],[data-file-id],[data-file-name],[data-mime-type],[type="application/pdf"],a[download],a[href*=".pdf" i],button,[role="button"],[title*=".pdf" i],[aria-label*=".pdf" i]'
  const mark=n=>/\.pdf|application\/pdf/i.test(['title','aria-label','href','download','data-file-name','data-mime-type','type'].map(a=>n.getAttribute(a)).join(' '))
  const source=normalize(node.textContent+' '+q)
  if(!/pdf/i.test(source)&&!mark(node)&&!node.querySelector('[data-mime-type="application/pdf"],[type="application/pdf"],[title*=".pdf" i],[aria-label*=".pdf" i],[data-file-name*=".pdf" i]'))return {pdfOnly:false}
  const copy=node.cloneNode(true)
  let found=mark(node)||name(q)
  copy.querySelectorAll('svg,script,style,.sr-only,[role="toolbar"]').forEach(n=>n.remove())
  for(const el of [...copy.querySelectorAll(card)].reverse()){
   if((mark(el)||name(el.textContent)||/^PDF$/i.test(el.textContent.trim()))&&!el.querySelector('.user-message-bubble,.whitespace-pre-wrap')){
    found=true;el.remove()
   }
  }
  for(const el of [...copy.querySelectorAll('span,div,p,a')].reverse()){
   if(!el.querySelector('img,canvas,video')&&name(el.textContent)){found=true;el.remove()}
  }
  copy.querySelectorAll('button,[role="button"]').forEach(n=>n.remove())
  const rest=normalize(copy.textContent)
  const photo=!!copy.querySelector('img:not([alt*="pdf" i]),video,canvas')
  const pure=name(rest)||found&&meta.test(rest)
  return {pdfOnly:!!(pure&&!photo),photoOnly:!!(found&&pure&&photo),pdfCaption:found?(pure&&photo?'（照片）':!pure&&rest?rest:''):''}
 }
 function pdfOnly(r){return pdfInfo(r).pdfOnly}
 try{
 const path=location.pathname
 const epoch=globalThis.folioRouteEpoch
 const currentRoute=()=>path===location.pathname&&epoch===globalThis.folioRouteEpoch
 if(sync&&sync.path!==path)return {changed:true}
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const excluded='nav,aside,form,footer,textarea,[contenteditable=true],[hidden],[aria-hidden=true],[data-message-author-role=assistant],[data-role=assistant],[data-turn=assistant],[data-author=assistant],[data-testid*=assistant-message]'
 const context='[data-message-id],[data-turn],[data-testid^="conversation-turn-"],article'
 function selected(){
  const selection=window.getSelection()
  if(!selection?.rangeCount||selection.isCollapsed)return
  const range=selection.getRangeAt(0)
  const el=range.startContainer.nodeType===3?range.startContainer.parentElement:range.startContainer
  if(!el?.closest('main,[role=main],article,[data-turn]')||el.closest(excluded))return
  const text=selection.toString().trim()
  if(Array.from(text.slice(0,40)).length<4)return
  return {node:el,q:Array.from(text.slice(0,80)).slice(0,20).join('')}
 }
 if(target?.selection){
  const picked=selected()
  if(target.save&&picked){
   if(globalThis.folioPicked?.path!==path)globalThis.folioPicked={path,items:[]}
   const items=globalThis.folioPicked.items
   if(!items.some(x=>x.node===picked.node&&x.q===picked.q))items.push(picked)
  }
  return {available:!!picked,prefix:picked?.q}
 }
 function scan(){
  const rows=[],seen=new Set()
  const author='[data-message-author-role="user"],[data-turn="user"],[data-role="user"],[data-author="user"],[data-testid="user-message"],[data-testid="user-message-bubble"],.user-message-bubble'
  const user=author+',.bg-token-message-surface'
  // Image counts also look like right-aligned message bubbles. Only reject
  // numeric overlays with media evidence outside confirmed user messages.
  function galleryCount(node,text){
   if(!/^[+＋]?\s*\d{1,4}\s*(?:[+＋]|\/\s*\d{1,4})?$/.test(text)||node.closest(author)||node.querySelector(author))return false
   const gallery='[data-testid*="gallery" i],[data-testid*="carousel" i],[aria-roledescription="carousel"],[data-testid*="image-group" i]'
   if(node.closest(gallery))return true
   const media='img,picture,video,canvas,[style*="background-image"]'
   const icon=!!node.querySelector('svg,[role=img]')
   for(let el=node,depth=0;el&&depth<5;depth++,el=el.parentElement){
    if(el.matches('main,body,[role=main]')||el.querySelector(author))break
    if(el.querySelector(media)&&(depth===0||icon||getComputedStyle(node).position==="absolute"||el.matches('figure')||el.querySelector('[data-message-author-role=assistant],.markdown')))return true
    if(el.matches(turn))break
   }
   return false
  }
  const turn='[data-testid^="conversation-turn-"],article,section[data-turn],[role="article"]'
  const label=/^(you said|you|你說|你说|您說|您说|使用者|你|用戶|用户|あなた|vous avez dit)\s*[:：]?$/i
  function read(root){
   for(const el of root.querySelectorAll(user+',h1,h2,h3,h4,h5,h6,[role="heading"],.sr-only')){
    if(el.closest('nav,aside,[hidden],[inert],[data-message-author-role="assistant"],[data-turn="assistant"],[contenteditable="true"]'))continue
    const explicit=el.matches(user)
    if(!explicit&&!label.test(el.textContent.trim()))continue
    const group=el.closest(turn)
    if(!explicit&&el.closest('.markdown,pre,code,[data-role=assistant]'))continue
    let box=explicit?el:group||el.parentElement
    if(box&&getComputedStyle(box).display==='contents'&&!box.getClientRects().length){
     const child=Array.from(box.querySelectorAll('[data-message-author-role="user"],.user-message-bubble,div,p,button')).find(x=>x.getClientRects().length&&!x.closest('[hidden],[aria-hidden=true],.sr-only,[data-message-author-role="assistant"]'))
     if(child)box=child
    }
    if(!box||box.closest('[aria-hidden="true"]')||!box.getClientRects().length||getComputedStyle(box).visibility==="hidden")continue
    let key=group?.querySelectorAll(user).length>1&&group.querySelectorAll('[data-message-author-role=user]').length>1?box:group||box; if(!group)while(key.parentElement?.closest(user))key=key.parentElement.closest(user)
    if(seen.has(key))continue
    const prefix=previewText(box)
    if(prefix){
     seen.add(key)
     rows.push({node:box,q:prefix,shortened:true,promptText:true,id:box.closest('[data-message-id]')?.dataset.messageId||box.querySelector('[data-message-id]')?.dataset.messageId||group?.dataset.testid||''})
     continue
    }
    const body=box.querySelector('.user-message-bubble,[data-testid="user-message-bubble"],[data-message-author-role="user"] .whitespace-pre-wrap,.whitespace-pre-wrap,.bg-token-message-surface')||box
    let q=(body.innerText||body.textContent).trim()
    const chunks=Array.from(box.querySelectorAll('.whitespace-pre-wrap')).filter(x=>
     !x.parentElement.closest('.whitespace-pre-wrap')&&!x.closest('button,[hidden],[aria-hidden=true],[role=toolbar],[data-message-author-role=assistant]'))
    if(chunks.length>1)q=chunks.map(x=>x.textContent).join('\n').trim()
    if((body===box&&chunks.length<2)||!q){
     const copy=box.cloneNode(true)
     copy.querySelectorAll('button,svg,.sr-only,script,style,[role="toolbar"]').forEach(n=>n.remove())
     if(!explicit||label.test(copy.querySelector('h1,h2,h3,h4,h5,h6')?.textContent.trim()||''))copy.querySelector('h1,h2,h3,h4,h5,h6,[role="heading"]')?.remove()
     q=copy.textContent.trim()
    }
    // Some collapsed prompts expose the entire text inside a clickable preview.
    if(!q&&(explicit||group)){
     const preview=Array.from(box.querySelectorAll('button,[role=button]'))
      .filter(x=>!x.closest('[role=toolbar],[hidden],[aria-hidden=true]'))
      .map(x=>x.textContent.trim()).find(text=>text.length>=128)
     if(preview)q=preview
    }
    // Long pastes may be rendered as a file button without a text bubble.
    if(!q){
     const files=[]
     for(const item of box.querySelectorAll('[data-file-name],[data-file-id],[data-testid*="attachment" i],[data-testid*="file" i],button,[role="button"],a[download]')){
      const name=[item.dataset.fileName,item.getAttribute('download'),item.textContent,item.title,item.getAttribute('aria-label')]
       .map(x=>x?.trim()).find(x=>x&&(/\.(?:txt|md|csv|json|log|pdf|docx?)\b|pasted text|貼上的文字|粘贴的文本/i.test(x)||item.matches('[data-file-name],[data-file-id],[data-mime-type^="text/"]')))
      if(name&&!files.some(f=>f.includes(name)))files.push(name)
     }
     q=files.join('\n')
    }
    if(galleryCount(box,q))continue
    if(!q&&!box.querySelector('img,video,canvas'))continue
    seen.add(key)
    rows.push({node:box,attachmentOnly:!q,q:q||'（附件）',id:box.closest('[data-message-id]')?.dataset.messageId||box.querySelector('[data-message-id]')?.dataset.messageId||group?.dataset.testid||''})
   }
      const elements=root.querySelectorAll('*')
   const room=root
   const viewport=root.ownerDocument?.defaultView||root.defaultView||window
   const visible=n=>!n.closest('[hidden],[inert],[aria-hidden="true"]')&&n.getClientRects().length&&viewport.getComputedStyle(n).visibility!=='hidden'
   for(const n of elements){
    try{
    const shadow=n.shadowRoot||(n.localName.includes('-')&&globalThis.chrome?.dom?.openOrClosedShadowRoot?.(n))
    if(shadow)read(shadow)
    if(n.localName==='iframe'&&visible(n)&&n.contentDocument)read(n.contentDocument)
    }catch{}
   }
   for(const n of room.querySelectorAll('div,section,p,span,blockquote,[dir="auto"]')){
    if(n.closest('[data-role="assistant"],[data-author="assistant"],[data-testid*="assistant-message"],aside,nav,header,footer,form,button,a,pre,code,table,[hidden],[aria-hidden="true"],[role="dialog"],[role="button"],[contenteditable="true"],.markdown,[data-turn="assistant"],[data-message-author-role="assistant"]'))continue
    if(n.querySelector('textarea,input,article,.markdown'))continue
    let s; try{s=viewport.getComputedStyle(n)}catch{continue}
    if(parseFloat(s.borderTopLeftRadius)<10||!parseFloat(s.borderTopLeftRadius)||s.backgroundColor==='transparent'||s.backgroundColor.endsWith(', 0)'))continue
    if(!visible(n))continue
    const area=n.closest('main,[role="main"]')?.getBoundingClientRect()
    const bounds=area?.width?area:{left:0,width:viewport.innerWidth}
    const rect=n.getBoundingClientRect()
    if(rows.some(r=>r.node.contains(n)||n.contains(r.node)))continue
    const prefix=previewText(n)
    const [red,,blue]=(s.backgroundColor.match(/\d+/g)||[]).map(Number)
    const longBubble=!!prefix&&n.closest('main,[role=main]')&&
     (/pre-wrap|break-spaces/.test(s.whiteSpace)||blue>red+30||n.querySelector('.whitespace-pre-wrap,[style*="pre-wrap"]'))&&
     !n.querySelector('[data-message-author-role=assistant],[data-turn=assistant],[data-message-author-role=user]')
    if(!longBubble&&(n.childElementCount>30||n.querySelector('table')||rect.width>bounds.width*.94))continue
    if(rect.height<22||rect.width<22||rect.right<bounds.left+bounds.width*.55)continue
    let right=false
    for(let p=n.parentElement,i=0;p&&i<7;p=p.parentElement,i++){
     const r=p.getBoundingClientRect()
     if(r.width>rect.width+12&&Math.abs(rect.right-r.right)<48){right=true;break}
    }
    if(!longBubble&&!right&&rect.left+rect.width/2<bounds.left+bounds.width*.57)continue
    const q=prefix||n.innerText?.trim()
    if(q&&!galleryCount(n,q))rows.push({node:n,q,id:n.closest('[data-message-id]')?.dataset.messageId||''})
   }

  }
  try{read(document)}catch(e){if(!rows.length)throw e}
  // A file card and the actual message can be siblings inside the same turn.
  // Recover the text even when the first matched surface was a PDF preview.
  const checked=new Set()
  for(const row of rows.slice()){
   if(!/\.pdf/i.test(row.q))continue
   const scope=row.node.closest(turn)||row.node.closest('[data-message-author-role=user]')||row.node
   if(checked.has(scope))continue
   checked.add(scope)
   const excluded='[data-message-author-role=assistant],[data-turn=assistant],[data-role=assistant],.markdown,[hidden],[aria-hidden=true],.sr-only,[role=toolbar],nav,aside,[data-testid*=attachment],[data-file-id]'
   const candidates=[]
   for(const el of scope.querySelectorAll('div,p,span,pre,button')){
    if(el.closest(excluded)||!el.getClientRects().length||el.querySelector('[data-message-author-role=assistant],.markdown'))continue
    if(rows.some(r=>r.shortened&&(r.node.contains(el)||el.contains(r.node))))continue
    const raw=previewText(el)||el.textContent.trim()
    if(!raw||/\.pdf\s*(?:pdf)?$/i.test(raw)||el.querySelector('[data-testid*=attachment],[data-file-id]'))continue
    const style=getComputedStyle(el)
    if(!el.matches('.whitespace-pre-wrap,.user-message-bubble,[data-testid=user-message-bubble]')&&
       !(raw.length>=128&&(/pre-wrap|break-spaces/.test(style.whiteSpace)||parseFloat(style.borderRadius)>8||el.matches('button'))))continue
    if(candidates.some(c=>c.contains(el)))continue
    candidates.push(el)
   }
   if(!candidates.length)continue
   const q=previewText(candidates[0])||candidates.map(el=>el.textContent).join('\n').trim()
   const node=candidates[0]
   const existing=rows.find(r=>scope.contains(r.node)&&r.q===q)
   if(existing)continue
   if(row.node.contains(node)){
    row.q=q
    row.promptText=true
   }else if(!rows.some(r=>r.node===node||r.node.contains(node)&&r.q.includes(q))){
    rows.push({node,q,promptText:true,id:row.id?row.id+'#text':''})
   }
  }
  // Look up the text from its disclosure control, independently of file cards.
  function recover(node,text,manual=false){
   if(!node||!text)return
   const prefix=Array.from(text.trim().slice(0,80)).slice(0,20).join('')
   const q=prefix+'…'
   const owner=node.closest(context)
   const prior=rows.find(r=>r.node.contains(node)||node.contains(r.node))
   if(prior&&prior.q.startsWith(prefix))return
   if(prior&&!/\.pdf/i.test(prior.q)&&!manual&&prior.shortened)return
   const id=owner?.dataset.messageId||owner?.dataset.testid||''
   const value={node,q,shortened:true,promptText:true,id:id?id+'#prompt':''}
   if(prior&&!/\.pdf/i.test(prior.q))Object.assign(prior,value,{id:prior.id||value.id})
   else rows.push(value)
  }
  const toggle=/^(顯示較多|顯示更多|顯示較少|收合|展开|收起|显示更多|show more|show less|read more|collapse)$/i
  for(const button of document.querySelectorAll('main button, main [role=button],article button,[data-turn] button')){
   if(!toggle.test((button.textContent||button.getAttribute('aria-label')||'').trim())||button.closest(excluded))continue
   for(let n=button.parentElement;n&&!n.matches('main,body,[role=main]');n=n.parentElement){
    if(n.querySelector('[data-message-author-role=assistant],[data-turn=assistant],article')||n.closest('.markdown:not([data-message-author-role=user] .markdown)'))break
    const copy=n.cloneNode(true)
    copy.querySelectorAll('button,[role=button],.sr-only,[data-testid*=attachment],[data-file-id],svg,[hidden],[aria-hidden=true]').forEach(x=>x.remove())
    const text=copy.textContent.trim()
    if(text.length>=20){recover(n,text);break}
    if(n.matches(context))break
   }
  }
  if(globalThis.folioPicked?.path===path){
   for(const item of globalThis.folioPicked.items){
    if(item.node.isConnected&&item.node.textContent.includes(item.q)){
     recover(item.node,item.q,true)
     const hit=rows.find(r=>r.node.contains(item.node)&&r.q.startsWith(item.q))
     if(hit)hit.picked=true
    }
   }
  }
  // Several surfaces can share one message ID. Keep the prompt during a full scan.
  for(const r of rows){
   if(r.q.length>512||r.q.length<=41&&r.q.endsWith('…')&&previewText(r.node)){
    if(r.q.length>512)r.q=Array.from(r.q.slice(0,512)).slice(0,20).join('')+'…'
    r.shortened=r.promptText=true
   }
  }
  rows.sort((a,b)=>{
   const order=a.node.compareDocumentPosition(b.node)
   return order&1?0:order&4?-1:1
  })
  // A folded preview and its expanded copy may have different message IDs.
  // Walk backwards so the surviving view borders the answer.
  const byMessage=new Map(), byTurn=new Map()
  const clean=s=>s.normalize('NFKC').replace(/[\s\u200b-\u200d…]+/g,'')
  const answer='[data-message-author-role=assistant],[data-turn=assistant],[data-role=assistant],.markdown'
  function separated(a,b){
   if(a.contains(b)||b.contains(a))return false
   const range=a.ownerDocument.createRange()
   range.setStartAfter(a)
   range.setEndBefore(b)
   return Array.from(range.commonAncestorContainer.querySelectorAll(answer)).some(el=>
    range.intersectsNode(el)&&!el.contains(a)&&!el.contains(b))
  }
  for(let i=rows.length-1;i>=0;i--){
   const r=rows[i]
   if(!r.shortened)continue
   const group=r.node.closest('[data-testid^="conversation-turn-"]')||r.node.closest(turn)
   const message=r.node.closest('[data-message-id]')||r.node.querySelector('[data-message-id]')
   const mid=message?.dataset.messageId
   const tid=group?.dataset.testid
   const prefix=clean(r.q).slice(0,14)
   const bucket=tid||group||message||r.node
   const views=byTurn.get(bucket)||[]
   const prior=(mid&&byMessage.get(mid))||views.find(x=>
    x.prefix===prefix&&!separated(r.node,x.row.node))
   if(prior){
    prior.row.picked ||= r.picked
    if(mid)byMessage.set(mid,prior)
    rows.splice(i,1)
    continue
   }
   // Use the outer turn as a stable key across folding, rescans and cache sync.
   if(tid)r.id=tid+'#prompt'
   else if(mid)r.id=mid
   const record={row:r,prefix}
   views.push(record)
   byTurn.set(bucket,views)
   if(mid)byMessage.set(mid,record)
  }
  const ids=new Map()
  for(const r of rows){
   if(!r.id)continue
   const n=ids.get(r.id)||0
   ids.set(r.id,n+1)
   if(n)r.id+='#surface'+n
  }
  return rows
 }
 // History can change before the previous conversation unmounts, including
 // when a cached popup requests a background sync or a full scan.
 const pending=globalThis.folioPendingRoute
 if(pending?.path===path){
  const deadline=performance.now()+3500
  while(currentRoute()&&(performance.now()-pending.start<550||pending.hasOldMessages())){
   if(performance.now()>deadline)return {changed:true}
   await pause(75)
  }
  if(!currentRoute())return {changed:true}
  if(globalThis.folioPendingRoute===pending)globalThis.folioPendingRoute=null
 }
 if(!currentRoute())return {changed:true}
 let rows=scan()
 const opts=settings||globalThis.folioOptions||{}
 const currentIndex=()=>Math.max(0,rows.findLastIndex(r=>r.node.getBoundingClientRect().top<=innerHeight*.51))
 const full=target?.full
 const cache=globalThis.folioCache?.path===path?globalThis.folioCache:null
 const getBox=()=>{
  let p=rows[0]?.node.parentElement||document.querySelector('main .markdown,main [data-turn],main')
  while(p&&!(p.clientHeight>150&&p.scrollHeight>p.clientHeight&&/auto|scroll/.test(getComputedStyle(p).overflowY)))p=p.parentElement
  return p||[...document.querySelectorAll('main,main div,[role="main"]')].filter(x=>x.clientHeight>innerHeight*.45&&x.scrollHeight>x.clientHeight&&/auto|scroll/.test(getComputedStyle(x).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0]||document.scrollingElement
 }
 const box=getBox()
 const max=()=>Math.max(0,box.scrollHeight-box.clientHeight)
 const at=n=>box.scrollTop+n.getBoundingClientRect().top-(box===document.scrollingElement?0:box.getBoundingClientRect().top)
 const move=y=>box.scrollTo({top:y,behavior:'instant'})
 const valid=()=>currentRoute()&&box.isConnected
 if(target?.original){
  if(path!==target.path)return {missing:true}
  const matches=rows.filter(r=>r.q===target.q)
  const hit=target.id?matches.find(r=>r.id===target.id):matches.length===target.total&&matches[target.occurrence]
  if(!hit)return {missing:true}
  const turn=hit.node.closest('[data-testid^="conversation-turn-"],article,[data-turn]')||hit.node
  const controls=()=>Array.from(turn.querySelectorAll('button:not(:disabled)')).filter(b=>
   !b.closest('pre,code,form,[role=dialog],[data-testid*=attachment],[data-file-id],.markdown,[data-message-author-role=assistant],[data-turn=assistant]'))
  const label=b=>(b.getAttribute('aria-label')||b.title||b.textContent).trim()
  const success=b=>/^(copied!?|copied to clipboard|已複製|已复制|複製成功|已複製到剪貼簿)$/i.test(label(b))||b.dataset.state==='copied'
  const copy=controls().filter(b=>b.dataset.testid==='copy-turn-action-button'||/^(copy( message| prompt| text)?|複製(訊息|文字)?|复制(消息|文本)?)$/i.test(label(b)))
  const safeTurn=!turn.matches(excluded)&&!turn.querySelector('[data-message-author-role=assistant],[data-turn=assistant]')
  let attempted=false
  if(safeTurn&&copy.length===1&&!success(copy[0])){
   const b=copy[0]
   attempted=true
   try{b.click()}catch{attempted=false}
   for(let i=0;i<12;i++){
    if(!valid())return {missing:true}
    if(success(b)||controls().some(x=>x.dataset.testid==='copy-turn-action-button'&&success(x)))return {native:true}
    await pause(50)
   }
  }
  if(!hit.shortened)return {text:hit.q}
  if(!safeTurn||!turn.isConnected)return {attempted}
  const more=/^(顯示較多|顯示更多|显示更多|展开|show more|read more)$/i
  const less=/^(顯示較少|收合|收起|show less|collapse)$/i
  const toggle=controls().find(b=>more.test(label(b)))
  const top=box.scrollTop
  try{
   if(toggle){
    toggle.click()
    for(let i=0;i<15;i++){
     await pause(60)
     if(!valid()||!turn.isConnected)return {attempted}
     if(controls().some(b=>less.test(label(b)))||toggle.getAttribute('aria-expanded')==='true')break
    }
    if(!controls().some(b=>less.test(label(b)))&&toggle.getAttribute('aria-expanded')!=='true')return {attempted}
   }
   const norm=s=>s.replace(/\s+/g,'')
   const prefix=norm(hit.q.slice(0,-1))
   const texts=[]
   for(const node of new Set([hit.node, ...turn.querySelectorAll('[data-message-author-role=user],.user-message-bubble,[data-testid=user-message-bubble],.whitespace-pre-wrap'),turn])){
    if(!node.isConnected||node.closest('[data-testid*=attachment],[data-file-id]'))continue
    const clone=node.cloneNode(true)
    clone.querySelectorAll('button,[role=button],[role=toolbar],.sr-only,svg,script,style,[data-testid*=attachment],[data-file-id],[hidden],[aria-hidden=true]').forEach(n=>n.remove())
    clone.querySelectorAll('br').forEach(n=>n.replaceWith('\n'))
    const text=previewText(clone,true)
    if(norm(text).startsWith(prefix)&&norm(text).length>prefix.length&&!/(…|\.\.\.)$/.test(text))texts.push(text)
   }
   const text=texts.sort((a,b)=>b.length-a.length)[0]
   return {text,attempted}
  }finally{
   if(toggle&&valid()){
    const close=controls().find(b=>less.test(label(b)))||(toggle.getAttribute('aria-expanded')==='true'&&toggle)
    if(close)close.click()
    move(top)
   }
  }
 }
 if(sync){
  if(sync.path!==path)return {changed:true}
  const last=rows.at(-1)
  const live=rows.map((r,i)=>{
   const old=sync.known.find(x=>r.id?x.id===r.id:x.q===r.q&&Math.abs(x.y-at(r.node))<80)
   if(old&&old.q===r.q&&r!==last&&!sync.rebuild)return {reuse:old.i,y:at(r.node),extent:max()}
   return describe(r)
  })
  return {path,live,current:currentIndex(),back:!!globalThis.folioBack}
 }
 if(target?.step){
  let next=currentIndex()+target.step
  while(opts.hidePdf&&rows[next]&&pdfOnly(rows[next]))next+=target.step
  const r=rows[next]
  if(!r)return false
  target={path,q:r.q,id:r.id,occurrence:rows.slice(0,rows.indexOf(r)).filter(x=>x.q===r.q).length}
 }
 if(target?.expand){
  if(target.path!==path)return {fault:'對話已切換，請重新開啟 Folio。'}
  const before=box.scrollTop
  let located=false,moved=false
  try{
   for(let n=0;n<6&&valid();n++){
    const same=rows.filter(r=>r.q===target.q)
    const r=(target.id&&same.find(r=>r.id===target.id))||same[target.occurrence]||(same.length===1?same[0]:null)
    if(r){
     located=true
     const outline=parts(r).map(({title,index,y})=>({title,index,y}))
     if(r===rows.at(-1)&&Array.from(document.querySelectorAll('[data-testid="stop-button"],button[aria-label*="Stop generating" i],button[aria-label*="停止生成"],button[aria-label*="停止產生"]')).some(b=>b.getClientRects().length))return {generating:true}
     if(outline.length){
      const node=parts(r)[0].node
      const answer=node.closest?.('[data-message-author-role="assistant"],[data-turn="assistant"],.markdown')
      const size=answer?.innerText.trim().length
      return {outline,short:outline.length===1&&size>0&&size<=140}
     }
    }
    if(!n&&target.y!=null){moved=true;move(target.y-90)}
    await pause(350)
    rows=scan()
   }
   return {fault:(located?'A2 · 找到提問，未讀到後方文字':'A1 · 此提問尚未載入')+'（頁面有 '+rows.length+' 則提問、'+document.querySelectorAll('[data-message-author-role="assistant"],.markdown').length+' 個回答區塊）'}
  }finally{if(moved&&valid())move(before)}
 }
 if(target&&!full){
  globalThis.cancelResume?.()
  if(path!==target.path)return false
  const old=box.scrollTop
  const norm=q=>q.normalize('NFKC').replace(/[\s\u200b-\u200d]+/g,'')
  const text=norm(target.q)
  const same=r=>norm(r.q)===text
  const total=target.total||cache?.rows.filter(same).length||1
  const predicted=target.y==null?old:target.y*(target.extent&&max()?max()/target.extent:1)
  const question=()=>{
   const matches=rows.filter(same)
   const exact=target.id&&matches.find(r=>r.id===target.id)
   if(exact)return exact
   if(total===1&&matches.length===1)return matches[0]
   if(matches.length===total)return matches[target.occurrence]
   if(!target.id&&target.y!=null)return matches.find(r=>Math.abs(at(r.node)-predicted)<90)
  }
  globalThis.folioRelease?.()
  const find=()=>{
   const r=question()
   if(!target.part)return r
   if(!r&&Math.abs(box.scrollTop-target.part.y)>box.clientHeight*1.5)return
   const part=parts(r).find(x=>x.title===target.part.title&&x.index===target.part.index)
   return part&&{node:part.node,q:part.node.textContent}
  }
  let stopped=false,pinned=false
  const controls=['wheel','touchstart','pointerdown','keydown']
  const stop=()=>{
   stopped=true
   for(const event of controls)window.removeEventListener(event,stop,true)
   if(globalThis.folioRelease===stop)delete globalThis.folioRelease
  }
  globalThis.folioRelease=stop
  const ok=()=>valid()&&!stopped
  for(const event of controls)window.addEventListener(event,stop,{passive:true,capture:true})
  function pin(item){
   pinned=true
   const until=performance.now()+5500
   let anchor=at(item.node),height=max(),retries=0
   function adjust(){
    if(!ok()||performance.now()>until){stop();return}
    try{
     if(!item?.node.isConnected||!item.node.getClientRects().length||!item.node.textContent.includes(item.q.slice(0,12))){
      rows=scan()
      item=find()
     }
     if(item){
      anchor=at(item.node)
      height=max()
      retries=0
      const offset=target.part?Math.min(120,box.clientHeight*.24):Math.max(64,(box.clientHeight-item.node.getBoundingClientRect().height)/2)
      const goal=Math.max(0,Math.min(max(),anchor-offset))
      if(Math.abs(box.scrollTop-goal)>4)move(goal)
     }else if(++retries<=6){
      move(anchor*(height?max()/height:1)-box.clientHeight*.4)
     }else{stop();return}
     setTimeout(adjust,130)
    }catch{stop()}
   }
   setTimeout(adjust,100)
  }
  const land=async item=>{
   for(let i=0;i<3&&ok();i++){
    if(target.part)move(at(item.node)-Math.min(120,box.clientHeight*.24))
    else item.node.scrollIntoView({block:'center',behavior:'instant'})
    await pause(i===0?310:220)
    if(!ok())return false
    rows=scan()
    item=find()
    if(!item)return false
    const rect=item.node.getBoundingClientRect()
    const top=box===document.scrollingElement?0:box.getBoundingClientRect().top
    const goal=Math.max(0,Math.min(max(),at(item.node)-Math.min(120,box.clientHeight*.24)))
    if(target.part&&Math.abs(box.scrollTop-goal)>6)continue
    if(rect.bottom>top+45&&rect.top<top+box.clientHeight-60&&rect.bottom>0&&rect.top<innerHeight){
     if(opts.back)globalThis.folioBack=()=>move(old)
     pin(item)
     item.node.animate([{backgroundColor:'#367cff66'},{backgroundColor:'transparent'}],1800)
     return true
    }
   }
   return false
  }
  try{
   const h=Math.max(120,box.clientHeight)
   const tries=[old,...(target.part?[target.part.y-h*.35]:[]),predicted-h*.35,(target.y??old)-h*.35,predicted-h,predicted+h*.45]
   const start=Date.now()
   for(let i=0;ok()&&Date.now()-start<60000;i++){
    const y=i<tries.length?tries[i]:(i-tries.length)*h*.78
    if(i){move(y);await pause(i===1?420:210)}
    if(!ok())break
    rows=scan()
    const item=find()
    if(item&&await land(item))return true
    if(i>=tries.length&&y>=max())break
   }
   if(ok())move(old)
   return false
  }finally{if(!pinned)stop()}

 }
 if(full){
  globalThis.folioRelease?.()
  if(globalThis.folioJob)return {fault:'正在掃描，請稍後重新讀取。'}
  const job=globalThis.folioJob={count:0,percent:0}
  const saved=box.scrollTop,gap=max()-saved
  const found=new Map()
  const scanKeys=new WeakMap()
  function scanKey(r){
   if(r.id)return r.id
   const prev=scanKeys.get(r.node)
   if(prev?.q===r.q)return prev.key
   const key=r.q+'@'+Math.round(at(r.node)/12)
   scanKeys.set(r.node,{q:r.q,key})
   return key
  }
  const keep=()=>{
   for(const r of rows){
    const y=Math.round(at(r.node))
    const key=scanKey(r)
    const old=found.get(key)
    if(!old||old.q!==r.q)found.set(key,{...describe(r),y})
    else if(opts.outline&&!old.outline?.length)found.set(key,{...describe(r),y})
    else if(pictures(r.node).length>old.thumbs.length){
     const fresh=describe(r)
     if(fresh.thumbs.length>=old.thumbs.length)found.set(key,{...fresh,y})
    }
    else old.y=y
   }
   if(opts.outline&&found.size){
    const ordered=[...found.values()].sort((a,b)=>a.y-b.y)
    const append=(entry,p)=>{
     if(!entry||entry.outline.some(o=>o.title===p.title&&Math.abs(o.y-p.y)<40))return
     entry.outline.push({title:p.title,index:p.index,y:p.y})
    }
    for(const p of parts(null))append(ordered.findLast(e=>e.y<p.y),p)
    for(const r of rows){
     const entry=found.get(scanKey(r))
     if(entry)for(const p of parts(r))append(entry,p)
    }
   }
   job.count=found.size
  }
  const cancel=()=>job.stop=true
  window.addEventListener('wheel',cancel,{passive:true})
  const start=Date.now()
  let complete=false,origin=saved
  try{
   let quiet=0
   while(valid()&&!job.stop&&quiet<3&&Date.now()-start<45000){
    const size=max()
    move(0);await pause(500)
    quiet=size===max()&&box.scrollTop<2?quiet+1:0
   }
   if(!valid())return {changed:true}
   origin=max()-gap
   let bottom=0
   while(valid()&&!job.stop&&Date.now()-start<180000){
    rows=scan();await ready();if(!valid())return {changed:true};keep()
    job.percent=Math.min(99,Math.round(100*box.scrollTop/Math.max(1,max())))
    if(max()-box.scrollTop<3){
     if(++bottom>=4){complete=quiet>=3;break}
     await pause(380)
    }else{
     bottom=0
     move(Math.min(max(),box.scrollTop+Math.max(100,box.clientHeight*.76)))
     await pause(195)
    }
   }
   if(!valid())return {changed:true}
   const all=[...found.values()].sort((a,b)=>a.y-b.y)
   if(!all.length)return {fault:'未找到提問，請等對話載入後再試。'}
   const result={path,withOutline:!!opts.outline,media:!!(opts.images||opts.thumb),rows:all,partial:!complete,scanned:true,current:Math.max(0,all.findLastIndex(r=>r.y<=origin+box.clientHeight*.5))}
   if(complete||!cache)globalThis.folioCache=result
   return result
  }finally{
   window.removeEventListener('wheel',cancel)
   if(valid())move(origin)
   globalThis.folioJob=null
  }
 }
 await ready()
 if(!currentRoute())return {changed:true}
 if(cache&&cache.rows.length){
  const all=cache.rows
  for(const r of rows){
   const y=at(r.node)
   const hit=all.find(x=>r.id?x.id===r.id:x.q===r.q&&Math.abs(x.y-y)<80)
   if(hit){const fresh=describe(r);if(opts.outline&&hit.outline?.length>fresh.outline.length)fresh.outline=hit.outline;if(!fresh.thumbs.length&&hit.thumbs?.length){fresh.thumbs=hit.thumbs;fresh.pic=true}Object.assign(hit,fresh,{y})}
   else all.push({...describe(r),y})
  }
  all.sort((a,b)=>a.y-b.y)
  return {...cache,needsOutline:opts.outline&&!cache.withOutline,needsMedia:!!((opts.thumb||opts.images)&&!cache.media),back:!!globalThis.folioBack,current:Math.max(0,all.findLastIndex(r=>r.y<=box.scrollTop+box.clientHeight*.5))}
 }
 for(let i=0;!rows.length&&i<12;i++){
  await pause(i<3?250:550)
  if(path!==location.pathname)return {changed:true}
  rows=scan()
 }
 if(path!==location.pathname)return {changed:true}
 const firstIndex=()=>Number(document.querySelector('[data-testid^="conversation-turn-"]')?.dataset.testid.split('-').pop())
 if(rows.length&&firstIndex()>1){
  let box=rows[0].node.parentElement
  while(box&&!(box.scrollHeight>box.clientHeight&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement
  box=box||document.scrollingElement
  const gap=box.scrollHeight-box.scrollTop
  try{
   for(let i=0;i<6&&firstIndex()>1&&path===location.pathname;i++){
    const before=firstIndex()
    box.scrollTop=0
    await pause(500)
    if(firstIndex()===before&&i>0)break
   }
  }finally{if(path===location.pathname)box.scrollTop=box.scrollHeight-gap}
  await pause(120)
  rows=scan()
 }
 if(path!==location.pathname)return {changed:true}
 await ready()
 if(!currentRoute())return {changed:true}
 return {path,info:'M'+document.querySelectorAll('main').length+' · I'+document.querySelectorAll('iframe').length+' · D'+document.querySelectorAll('div').length,partial:firstIndex()>1,turns:document.querySelectorAll(turnSelector()).length,current:currentIndex(),back:!!globalThis.folioBack,rows:rows.map(describe)}
 function pictures(node){
  if(!opts.thumb&&!opts.images)return []
  const bot='[data-turn="assistant"],[data-message-author-role="assistant"],[data-author="assistant"],[data-role="assistant"],[data-testid*="assistant-message"],.markdown'
  const user='[data-turn="user"],[data-message-author-role="user"],[data-role="user"],[data-author="user"],[data-testid="user-message"],.user-message-bubble,[data-testid="user-message-bubble"]'
  const turn='[data-testid^="conversation-turn-"],[data-turn],article'
  if(node.closest(bot))return []
  const owner=node.closest(turn)
  const label='[data-testid*="attachment"],[data-testid*="upload"],[aria-label*="上傳"],[aria-label*="upload" i]'
  const bubble=node.querySelector('.user-message-bubble,.whitespace-pre-wrap')||node
  const b=bubble.getBoundingClientRect()
  const found=new Set()
  function inspect(scope,inside){
   const imgs=scope.matches('img')?[scope]:scope.querySelectorAll('img')
   for(const img of imgs){
    if(found.has(img)||img.closest(bot+',header,nav,aside,blockquote,pre,code,[hidden]')||/avatar|頭像|emoji/i.test(img.alt))continue
    const other=img.closest(user)
    if(other&&!other.contains(node)&&!node.contains(other))continue
    const block=img.closest(turn)
    if(block&&owner&&block!==owner&&!owner.contains(block))continue
    const upload=img.closest(label)||/uploaded|上傳|已上传|附件/i.test(img.alt)
    const r=img.getBoundingClientRect()
    if(Math.max(r.width,r.height,img.width,img.height,img.naturalWidth,img.naturalHeight)<35&&!upload&&img.complete)continue
    const gap=b.top-r.bottom
    const aligned=gap>=-10&&gap<110&&r.right>b.left-12&&r.left<b.right+12&&r.right>innerWidth*.55
    if(inside||upload||aligned)found.add(img)
   }
  }
  inspect(node,true)
  if(owner&&!owner.querySelector(bot)&&owner.querySelectorAll('[data-message-author-role="user"]').length<=1)inspect(owner,true)
  let branch=node
  for(let i=0;branch&&i<7;i++,branch=branch.parentElement){
   if(branch.matches('main,body,[role="main"]'))break
   let prev=branch.previousElementSibling
   for(let j=0;prev&&j<6;j++,prev=prev.previousElementSibling){
    if(prev.matches(bot+','+user+','+turn)||prev.querySelector(bot+','+user+','+turn))break
    if(prev.innerText?.trim()&&!prev.querySelector('img'))break
    const wrap=branch.parentElement
    const local=wrap&&!wrap.matches('main,body,[role="main"]')&&!wrap.querySelector(bot)&&wrap.childElementCount<=4&&!wrap.querySelector('article,[data-turn="assistant"]')&&i<3
    inspect(prev,local&&!prev.innerText?.trim())
   }
   if(branch===owner)break
  }
  return [...found].sort((a,b)=>a.compareDocumentPosition(b)&4?-1:1)
 }
 async function ready(){
  if(!(opts.thumb||opts.images))return
  const pending=rows.flatMap(r=>pictures(r.node)).filter(img=>(!img.complete||!img.naturalWidth)&&img.getBoundingClientRect().bottom>0&&img.getBoundingClientRect().top<innerHeight)
  for(const img of pending)if(img.loading==='lazy')img.loading='eager'
  for(let i=0;i<15&&pending.some(img=>!img.naturalWidth);i++)await pause(100)
 }
 function preview(img){
  if(img.naturalWidth)try{
   const c=document.createElement('canvas')
   const scale=Math.min(1,240/Math.max(img.naturalWidth,img.naturalHeight))
   c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale))
   c.getContext('2d').drawImage(img,0,0,c.width,c.height)
   return c.toDataURL('image/jpeg',.8)
  }catch{}
  try{
   const url=new URL(img.currentSrc||img.src)
   if(url.protocol==='https:'&&/(^|\.)(chatgpt\.com|oaiusercontent\.com)$/.test(url.hostname))return url.href
  }catch{}
  return ''
 }
 function rawParts(r){
  const start=r.node,end=rows[rows.indexOf(r)+1]?.node
  const root=start.getRootNode()
  const walk=start.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const labels=[],seen=new Map()
  walk.currentNode=start
  let leaf
  while((leaf=walk.nextNode())){
   if(end&&(leaf.compareDocumentPosition(end)&2))break
   const el=leaf.parentElement
   if(!el||start.contains(leaf)||!leaf.data.trim()||el.closest('script,style,nav,aside,button,form,textarea,svg,math,[hidden],[inert],[contenteditable=true],.sr-only,.katex'))continue
   const range=start.ownerDocument.createRange()
   range.selectNodeContents(leaf)
   if(!range.getClientRects().length)continue
   for(const m of leaf.data.matchAll(/[^\n\r]+/g)){
    const text=m[0].trim()
    if(text.length<2||/^(ChatGPT 說|ChatGPT said|複製|分享|重新產生)/i.test(text))continue
    const title=text.slice(0,48)
    const index=seen.get(title)||0
    seen.set(title,index+1)
    const line=range.cloneRange()
    line.setStart(leaf,m.index);line.setEnd(leaf,m.index+m[0].length)
    const node={get isConnected(){return el.isConnected},textContent:text,getClientRects:()=>line.getClientRects(),getBoundingClientRect:()=>line.getBoundingClientRect(),scrollIntoView:()=>move(at(node)-box.clientHeight*.35),animate:(...args)=>el.animate(...args)}
    const y=Math.round(at(node))
    const major=/^(?:第\s*[\d一二三四五六七八九十百]+\s*大?題|(?:題目|problem|question|Q|B)\s*[-.#：:]?\s*\d+)/i.test(title)
    labels.push({title,index,node,y,major,heading:major||!!el.closest('h1,h2,h3,h4,h5,h6,strong,[role=heading]')||/^\d+[.、)]/.test(title)})
   }
  }
  const big=labels.filter(x=>x.major),heads=labels.filter(x=>x.heading)
  return big.length>=2?big:heads.length>=2?heads:labels.filter((x,i)=>!i||Math.abs(x.y-labels[i-1].y)>12)
 }
 function parts(r){
  let normal=[]
  try{normal=structuredParts(r)}catch{}
  if(!r||normal.length>=2)return normal
  const raw=rawParts(r)
  return raw.length>normal.length?raw:normal
 }
 function structuredParts(r){
  const start=r?.node,end=rows[r?rows.indexOf(r)+1:0]?.node
  const scope=start?.closest('main,[role="main"]')||start?.getRootNode()||document.querySelector('main')||document
  const bot='[data-message-author-role="assistant"],[data-turn="assistant"],[data-role="assistant"],[data-author="assistant"],.markdown,[data-testid="assistant-message"]'
  const heading='h1,h2,h3,h4,h5,h6,[role="heading"]'
  const blocks=heading+',p,li,pre,table'
  const skip='nav,aside,header button,footer,button,form,textarea,script,style,[contenteditable=true],[hidden],[inert],[aria-hidden=true],.sr-only,[data-turn="user"],[data-message-author-role="user"],.user-message-bubble'
  const entries=[],seen=new Map()
  const major=/^(?:[\s#*📌🔹✅🟦⭐]*)(?:第\s*[〇零一二三四五六七八九十百兩\d０-９]+\s*(?:大?題|章|節)|(?:problem|question|題目|Q)\s*[-.:：#]?\s*\d+|[A-Z][- .]?\d{1,3}(?!\d))/iu
  const numbered=/^(?:\d{1,3}[.、)．]\s*[^\d]|[一二三四五六七八九十]+、|第.{1,4}步|步驟\s*\d|Step\s*\d)/i
  for(const node of scope.querySelectorAll(blocks+',div,section,span,strong,article')){
   if(start&&(!(start.compareDocumentPosition(node)&4)||start.contains(node))||end&&(!(node.compareDocumentPosition(end)&4)||node.contains(end)))continue
   if(node.closest(skip)||!node.getClientRects().length||node.parentElement?.closest(blocks))continue
   if(!node.matches(blocks)){
    if(node.querySelector(blocks+',div,section,article')||node.parentElement?.matches('span,strong')||node.matches('span,strong')&&node.parentElement?.matches('div,section,article')&&!node.parentElement.querySelector('div,section,article,'+blocks))continue
   }
   const text=node.innerText?.trim()
   if(!text)continue
   const marked=!!node.closest(bot)
   const strong=node.matches(heading+',strong')||node.firstElementChild?.matches('strong,b')&&text.length<100
   const lines=text.split(/\n+/).map(x=>x.trim()).filter(Boolean)
   const split=lines.length>1&&!node.matches('pre,table,li')&&(lines.some(l=>major.test(l)||numbered.test(l))||node.matches('div,section,article'))
   const walker=split?document.createTreeWalker(node,NodeFilter.SHOW_TEXT):null
   let leaf=walker?.nextNode(),offset=0
   for(const line of split?lines:[text]){
    const label=line.replace(/\s+/g,' ').trim()
    let anchor=node
    if(split&&leaf){
     while(leaf&&leaf.data.indexOf(line,offset)<0){leaf=walker.nextNode();offset=0}
     if(leaf){
      const range=document.createRange()
      offset=leaf.data.indexOf(line,offset)
      range.setStart(leaf,offset);offset+=line.length;range.setEnd(leaf,offset)
      if(range.getClientRects().length)anchor={
       get isConnected(){return node.isConnected},textContent:line,
       getBoundingClientRect:()=>range.getBoundingClientRect(),getClientRects:()=>range.getClientRects(),
       scrollIntoView:()=>move(at(anchor)-box.clientHeight*.35),
       animate:(...args)=>node.animate(...args)
      }
     }
    }
    entries.push({node:anchor,marked,major:major.test(label),head:strong||numbered.test(label),title:label.length>42?label.slice(0,42)+'…':label})
   }
  }
  const pool=entries.some(e=>e.marked)?entries.filter(e=>e.marked||e.major):entries
  const big=pool.filter(e=>e.major),heads=pool.filter(e=>e.head||e.major)
  const chosen=big.length>=2?big:heads.length>=2?heads:pool
  return chosen.map(({title,node})=>{
   const index=seen.get(title)||0
   seen.set(title,index+1)
   return {title,node,index,y:Math.round(at(node))}
  })
 }
 function describe(row){
  const {q,id,node}=row
  const outline=opts.outline?parts(row).map(({title,index,y})=>({title,index,y})):[]
  const imgs=pictures(node)
  const time=opts.time&&(node.closest('[data-turn],article')||node).querySelector('time,[data-timestamp]')
  return {q,id,picked:row.picked,shortened:row.shortened,attachmentOnly:row.attachmentOnly,...(row.promptText?{pdfOnly:false,pdfCaption:row.q}:pdfInfo(row)),outline,y:at(node),extent:max(),pic:!!imgs.length,thumbs:imgs.slice(0,6).map(preview).filter(Boolean),time:time?.dateTime||time?.dataset?.timestamp||time?.textContent||''}
 }
 function turnSelector(){return 'article,[data-turn],[data-message-author-role],[data-testid^="conversation-turn-"]'}
 }catch(e){
  if(target?.original)return {missing:true}
  if(target?.part)return false
  if(target?.selection)return {available:false}
  if(target?.expand)return {fault:'A3 · '+e.name+' '+e.message.slice(0,80)}
  const nodes=Array.from(document.querySelectorAll('[data-message-author-role="user"],.user-message-bubble,[data-turn="user"]')).filter(n=>!n.parentElement?.closest('[data-message-author-role="user"],.user-message-bubble,[data-turn="user"]'))
  const rows=nodes.map(node=>{const prefix=previewText(node),q=prefix||node.textContent.trim()||'（附件）';return {q,id:'',shortened:!!prefix,attachmentOnly:q==='（附件）',...(prefix?{pdfOnly:false}:pdfInfo({node,q}))}})
  if(target){
   const n=nodes.filter((_,i)=>rows[i].q===target.q)[target.occurrence]
   if(!n||target.path!==location.pathname)return false
   n.scrollIntoView({block:'center'})
   return true
  }
  if(rows.length)return {rows,path:location.pathname,partial:true}
  return {fault:'F12 · '+e.name+' · '+String(e.message).slice(0,110)}
 }
}

if(location.protocol==="https:"&&typeof chrome!=='undefined'&&chrome.runtime?.onMessage){
 let current=location.pathname, timer, restoring=false
 const opts=globalThis.folioOptions={}
 function scroller(n){
  for(let p=n;p&&p!==document.body;p=p.parentElement)
   if(p.scrollHeight>p.clientHeight+5&&/auto|scroll/.test(getComputedStyle(p).overflowY))return p
  return document.scrollingElement
 }
 globalThis.capturePosition=n=>{
  const box=scroller(n.parentElement)
  const saved=box.scrollTop
  return ()=>box.scrollTo({top:saved,behavior:'instant'})
 }
 globalThis.cancelResume=()=>{restoring=false}
 function restore(){
  clearTimeout(timer)
  const path=current
  if(!opts.progress||!path.includes('/c/'))return
  restoring=true
  chrome.storage.local.get('pos'+path).then(data=>{
   const pos=data['pos'+path]
   if(path!==current||!opts.progress)return
   if(!pos){restoring=false;return}
   let left=20
   const attempt=()=>{
    if(path!==current||!opts.progress||!restoring)return
    const height=n=>n.scrollHeight-n.clientHeight
    const candidates=[document.scrollingElement,...document.querySelectorAll('main,main *,[role="main"],div[class*="overflow-y"]')].filter(n=>n&&n.clientHeight>innerHeight*.4&&height(n)>0&&(n===document.scrollingElement||/auto|scroll/.test(getComputedStyle(n).overflowY)))
    const box=candidates.sort((a,b)=>Math.abs(height(a)-pos.max)-Math.abs(height(b)-pos.max))[0]
    if(box&&height(box)>=pos.y-2){box.scrollTop=pos.y;restoring=false}
    else if(--left)setTimeout(attempt,300)
    else restoring=false
   }
   setTimeout(attempt,700)
  })
 }
 chrome.storage.local.get('options').then(d=>{Object.assign(opts,d.options);restore()})
 chrome.storage.onChanged.addListener(d=>{
  if(d.cacheReset)globalThis.folioCache=null
  if(d.options){Object.assign(opts,d.options.newValue);if(!opts.progress)restoring=false;if(!opts.back)globalThis.folioBack=null}
 })
 for(const event of ['wheel','pointerdown','touchstart'])addEventListener(event,()=>{restoring=false},{passive:true,capture:true})
 document.addEventListener('scroll',e=>{
  if(globalThis.folioJob||!opts.progress||restoring||!current.includes('/c/')||current!==location.pathname)return
  const box=e.target===document?document.scrollingElement:e.target
  if(box.clientHeight<innerHeight*.4||box.closest('nav,aside,textarea,[contenteditable]'))return
  const key='pos'+current,pos={y:box.scrollTop,max:box.scrollHeight-box.clientHeight}
  clearTimeout(timer)
  timer=setTimeout(()=>chrome.storage.local.set({[key]:pos}),220)
 },true)
 document.addEventListener('keydown',e=>{
  if(!e.altKey||e.ctrlKey||e.metaKey||e.repeat||e.target.closest('input,textarea,[contenteditable=true]'))return
  if(opts.open&&e.shiftKey&&e.code==='KeyF'){e.preventDefault();chrome.runtime.sendMessage({type:'open4'})}
  if(opts.keys&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();collect({step:e.key==='ArrowUp'?-1:1})}
 },true)
 // Snapshot only outgoing message elements, never sidebar or composer text.
 let outgoing
 window.navigation?.addEventListener('navigate',event=>{
  const next=new URL(event.destination.url).pathname
  outgoing=null
  if(current===next||!current.includes('/c/'))return
  const selector='[data-message-author-role],[data-turn=user],[data-turn=assistant],.user-message-bubble,main .markdown'
  const nodes=Array.from(document.querySelectorAll(selector),node=>({
   node,id:node.getAttribute('data-message-id'),sample:node.textContent.slice(0,100)
  }))
  outgoing={next,nodes}
 })
 const route=()=>{
  if(current===location.pathname)return
  current=location.pathname
  const previous=outgoing?.next===current?outgoing.nodes:[]
  outgoing=null
  globalThis.folioRouteEpoch=(globalThis.folioRouteEpoch||0)+1
  globalThis.folioPendingRoute={
   path:current,start:performance.now(),
   hasOldMessages:()=>previous.some(({node,id,sample})=>
    node.isConnected&&node.getClientRects().length&&sample.trim()&&
    node.getAttribute('data-message-id')===id&&node.textContent.slice(0,100)===sample)
  }
  globalThis.folioCache=null
  globalThis.folioPicked=null
  globalThis.folioBack=null
  restoring=false
  restore()
 }
 window.navigation?.addEventListener('currententrychange',route)
 window.addEventListener('popstate',route)
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||msg?.type!=='folioDirectory')return
  route()
  if(msg.status){if(msg.stop&&globalThis.folioJob)globalThis.folioJob.stop=true;reply(globalThis.folioJob||{});return}
  if(msg.options)Object.assign(opts,msg.options)
  if(msg.target?.back){if(msg.target.path!==current||!globalThis.folioBack){reply(false);return}
   globalThis.folioRelease?.();globalThis.folioBack();globalThis.folioBack=null;reply(true);return}
  collect(msg.target,msg.options).then(reply,()=>reply({fault:'F13 · 頁面讀取中斷'}))
  return true
 })
}
