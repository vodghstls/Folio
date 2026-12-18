const list=document.querySelector('main'),note=document.querySelector('p'),count=document.querySelector('#count'),retry=document.querySelector('#retry')
const fullButton=document.querySelector('#full')
let statusTimer,activeTab
const status=stop=>chrome.tabs.sendMessage(activeTab,{type:'folioDirectory',status:true,stop},{frameId:0})
let revision=0
async function load(deep=false,force=false,noCache=false){
 if(retry.disabled)return
 const rev=++revision,epoch=directoryCache.epoch
 fullButton.disabled=!deep;gear.disabled=true
 data=null;bar.replaceChildren();retry.disabled=true
 list.replaceChildren()
 count.textContent=''
 note.textContent=o.cache&&!deep&&!force?'':tr('正在讀取對話…')
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  if(!/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(tab.url||'')){
   note.textContent=tr('請在 Chrome 開啟 chatgpt.com 的對話，再點 Folio。')
   return
  }
  activeTab=tab.id
  if(deep){
   fullButton.textContent=tr('停止')
   note.textContent=tr('正在載入最早的訊息，請暫停捲動…')
   statusTimer=setInterval(async()=>{
    const j=await status(false).catch(()=>null)
    if(j?.count!=null&&statusTimer)note.textContent=tr('掃描中 {0}% · 已找到 {1} 則',j.percent,j.count)
   },450)
  }
  async function run(arg){
   let result
   try{result=await chrome.tabs.sendMessage(tab.id,{type:'folioDirectory',target:arg,options:o},{frameId:0})}catch{}
   if(result==null){
    try{
     const [response]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collect,args:[arg,o]})
     result=response?.result
    }catch(e){
     const denied=/cannot access contents|permission|host access/i.test(e.message)
     throw Error(denied?tr('F10 · Chrome 拒絕存取，請允許 Folio 在 chatgpt.com 執行。'):'F11 · '+e.message.slice(0,130))
    }
   }
   if(result==null)throw Error(tr('F14 · 分頁未回應，請重新整理 ChatGPT。'))
   if(result.fault)throw Error(tr(result.fault))
   return result
  }
  const address=new URL(tab.url).pathname
  async function verifyTab(){
   const active=await chrome.tabs.get(tab.id)
   if(!active.url||new URL(active.url).pathname!==address)throw Error(tr('對話正在切換，請按重新讀取。'))
  }
  const selection=await run({selection:true}).catch(()=>null)
  function offerRecovery(){
   if(!selection?.available)return
   btn(bar,tr('＋ 補回選取的提問'),async e=>{
    e.currentTarget.disabled=true
    try{
     const picked=await run({selection:true,save:true})
     if(!picked.available)throw Error(tr('請重新選取提問開頭。'))
     star=pics=false;query=''
     await load(false,false,true)
     const hit=data?.rows.find(r=>r.picked&&r.q.startsWith(picked.prefix))||data?.rows.find(r=>r.q.startsWith(picked.prefix))
     const link=hit&&list.querySelector('[data-place="'+hit.key+'"]')
     if(!link)throw Error(tr('請重新選取提問開頭。'))
     const chapter=link.closest('details')
     if(chapter)chapter.open=true
     link.scrollIntoView({block:'center'})
     link.focus({preventScroll:true})
     if(o.cache&&!data.partial&&!cached)await directoryCache.write(data).catch(()=>{})
    }catch(error){note.textContent=error.message}
   })
  }
  const cached=!deep&&!force&&!noCache&&await directoryCache.read(address).catch(()=>null)
  if(!cached&&!deep)note.textContent=tr('正在讀取對話…')
  let result=cached||await run(deep?{full:true}:force?{force:true}:null)
  await verifyTab()
  if(result.changed||result.path!==address)throw Error(tr('對話正在切換，請按重新讀取。'))
  async function present(result,background=false){
  const {rows,path,partial,turns,info}=result
  if(!rows.length){
   offerRecovery()
   note.textContent=turns?tr('頁面有對話區塊，但無法辨識你的訊息（F03）。請重新整理分頁後再試。'):tr('找不到對話區塊（F02）。請確認已開啟有訊息的對話。')
   note.textContent+=' '+info
   return
  }
  count.textContent=tr('{0} 則',rows.length)
  note.textContent=result.needsOutline?tr('請再掃描整段，補齊回答段落。'):result.needsMedia?tr('請再掃描整段，補齊先前未讀取的附圖。'):partial?tr('清單可能不完整，可再掃描整段。'):result.scanned?tr('已掃描頁面可載入的訊息。'):''
  const seen=new Map()
  const key='tags'+path
  const tags=background?data.tags:(await chrome.storage.local.get(key))[key]||{}
  await verifyTab()
  if(rev!==revision)return
  let chapter=''
  for(const [i,r] of rows.entries()){
   r.i=i;r.occurrence=seen.get(r.q)||0;seen.set(r.q,r.occurrence+1)
   let hash=2166136261
   for(const c of r.q)hash=Math.imul(hash^c.charCodeAt(0),16777619)
   r.key=hash+'_'+r.occurrence
   r.tag=tags[r.key]||{}
   if(r.tag.chapter)chapter=r.tag.chapter
   r.group=chapter
  }
  data={...result,key,tags,run,offerRecovery}
  if(background){render();return}
  view={open:{},closed:{}}
  if(o.remember){
   try{Object.assign(view,JSON.parse(localStorage.getItem('view:'+path)||'{}'))}catch{}
   reverse=!!(o.sort&&view.reverse)
  }
  draw()
  if(o.remember&&view.top!=null){
   list.scrollTop=view.top
   const anchor=[...list.querySelectorAll('[data-place]')].find(n=>n.dataset.place===view.anchor)
   if(anchor?.getClientRects().length)list.scrollTop+=anchor.getBoundingClientRect().top-list.getBoundingClientRect().top-view.offset
  }else if(o.highlight)list.querySelector('.current')?.scrollIntoView({block:'center'})
  }
  await present(result)
  if(!cached){
   if(!noCache&&result.rows?.length&&(!deep||!result.partial))await directoryCache.write(result,epoch).catch(()=>{note.textContent=tr('快取空間不足，請在設定中清除快取。')})
  }else{
   const owner=data
   const known=cached.rows.map(({id,q,y},i)=>({id,q,y,i}))
   const rebuild=cached.signature!==directoryCache.signature()
   run({sync:{path:address,known,rebuild}}).then(async delta=>{
    if(rev!==revision||owner!==data||!panel.hidden||!o.cache||epoch!==directoryCache.epoch||delta.path!==address||!delta.live?.length)return
    await verifyTab()
    const rows=cached.rows.slice()
    let updated=rebuild
    let current=cached.current
    const newRows=[]
    for(const [j,item] of delta.live.entries()){
     let i=item.reuse??known.findIndex(x=>item.id?x.id===item.id:x.q===item.q&&Math.abs(item.y-x.y)<80)
     if(i<0){i=rows.length;rows.push(item);newRows.push(item);updated=true}
     else if(item.reuse!=null){rows[i].y=item.y;rows[i].extent=item.extent}
     else{
      const old=rows[i]
      if(old.q===item.q){
       if(!item.outline?.length&&old.outline?.length)item.outline=old.outline
       if(!item.thumbs?.length&&old.thumbs?.length){item.thumbs=old.thumbs;item.pic=true}
      }
      if(old.q!==item.q||old.pic!==item.pic||old.thumbs?.length!==item.thumbs?.length||JSON.stringify(old.outline)!==JSON.stringify(item.outline))updated=true
      rows[i]=item
     }
     if(j===delta.current)current=i
    }
    const active=rows[current]
    if(newRows.length)rows.sort((a,b)=>a.y-b.y)
    current=rows.indexOf(active)
    const merged={...cached,rows,current,back:delta.back}
    if(updated||o.highlight&&current!==cached.current||!!owner.back!==!!delta.back){
     if(!list.inert&&!list.querySelector('nav input')){
      
      const expanded=[...list.querySelectorAll('.tree:not([hidden])')].map(el=>el.parentElement.querySelector('[data-place]')?.dataset.place)
      await present(merged,true)
      for(const el of list.querySelectorAll('article'))if(expanded.includes(el.querySelector('[data-place]')?.dataset.place))el.querySelector('.expand[aria-expanded=false]')?.click()
     }
     await directoryCache.write(merged,epoch)
    }
   }).catch(()=>{if(rev===revision)note.textContent=tr('目前顯示快取，按 ↻ 可更新。')})
  }
 }catch(e){note.textContent=e.message}
 finally{clearInterval(statusTimer);statusTimer=null;fullButton.textContent=tr('掃描整段');fullButton.disabled=gear.disabled=retry.disabled=false}
}
const $=s=>document.querySelector(s),bar=$('#bar'),panel=$('section'),gear=$('#gear')
let data,o={},star=false,pics=false,query='',reverse=false,search=false
const sections=[
 ['清單',{outline:'回答段落目錄',remember:'記住目錄位置與展開狀態',fav:'收藏與收藏篩選',highlight:'標示目前閱讀位置',thumb:'顯示提問照片',images:'只看附圖篩選',hidePdf:'隱藏純 PDF 訊息',time:'顯示提問時間',sort:'切換新舊排序'}],
 ['整理',{cache:'對話快取',copy:'複製原文',title:'自訂標題',status:'學習狀態',chapter:'自訂章節分組'}],
 ['閱讀與快捷鍵',{search:'即時搜尋（Ctrl / ⌘ + F）',progress:'重開對話時恢復捲動位置',back:'回到跳轉前的位置',open:'開啟 Folio（Alt + Shift + F）',keys:'上／下一題（Alt + ↑ / ↓）'}]]
function add(parent,type,text=''){
 const el=document.createElement(type);el.textContent=text;parent.append(el);return el
}
function btn(parent,text,fn,on=false){
 const b=add(parent,'button',text);b.onclick=fn;if(on)b.className='on';return b
}
const titles=Object.assign({},...sections.map(s=>s[1]))
const original=Object.keys(titles)
let saved=[]
try{saved=JSON.parse(localStorage.getItem('settingsOrder')||'[]')}catch{}
let order=[...new Set([...(Array.isArray(saved)?saved:[]),...original])].filter(k=>original.includes(k))
const defaults=Object.fromEntries(sections.flatMap(([h,items])=>Object.keys(items).map(k=>[k,h])))
let groups={...defaults}
try{Object.assign(groups,JSON.parse(localStorage.getItem('settingsGroups')||'{}'))}catch{}
function settings(edit=false,focusKey=null){
 const scroll=panel.scrollTop
 panel.replaceChildren()
 if(!edit){
  const language=add(add(panel,'label',tr('語言')),'select')
  language.id='language'
  for(const [value,label] of [['auto',tr('跟隨瀏覽器')],['en','English'],['zh-TW','繁體中文']]){
   add(language,'option',label).value=value
  }
  language.value=localStorage.getItem('language')||'auto'
  language.onchange=()=>{
   localStorage.setItem('language',language.value)
   applyLanguage()
   settings()
   panel.querySelector('#language').focus({preventScroll:true})
  }
 }
 if(edit){
  const top=add(panel,'div');top.className='arrange'
  add(top,'b',tr('拖曳或按箭頭'))
  btn(top,tr('恢復預設順序'),()=>{
   order=original.slice();groups={...defaults}
   localStorage.removeItem('settingsOrder');localStorage.removeItem('settingsGroups')
   settings(true);panel.scrollTop=0
  })
  btn(top,tr('完成排序'),()=>{settings();panel.scrollTop=0})
 }
 order=sections.flatMap(([h])=>order.filter(k=>groups[k]===h))
 function move(k,to){
  const from=order.indexOf(k)
  if(from===to||to<0||to>=order.length)return
  groups[k]=groups[order[to]]
  localStorage.setItem("settingsGroups",JSON.stringify(groups))
  order.splice(from,1);order.splice(to,0,k)
  localStorage.setItem('settingsOrder',JSON.stringify(order))
  settings(true,k)
 }
 for(const [i,k] of order.entries()){
  const title=tr(titles[k])
  if(!i||groups[k]!==groups[order[i-1]])add(panel,'h4',tr(groups[k]))
  if(!edit){
   const field=add(add(panel,'label',title),'input')
   field.type='checkbox';field.checked=!!o[k];field.id=k
   field.onchange=()=>{o[k]=field.checked;chrome.storage.local.set({options:o}).catch(e=>note.textContent=e.message)}
   continue
  }
  const row=add(panel,'div');row.className='moveRow';row.dataset.key=k
  add(row,'b','⠿');add(row,'div',title)
  for(const d of [-1,1]){
   const arrow=btn(row,d<0?'↑':'↓',()=>move(k,i+d))
   arrow.disabled=i+d<0||i+d>=order.length
   arrow.ariaLabel=(d<0?tr('上移'):tr('下移'))+title
  }
  row.draggable=true
  row.ondragstart=e=>{e.dataTransfer.setData('text/plain',k);row.classList.add('moving')}
  row.ondragover=e=>{if(panel.querySelector('.moving')){e.preventDefault();row.classList.add('over')}}
  row.ondragleave=()=>row.classList.remove('over')
  row.ondragend=()=>panel.querySelectorAll('.moveRow').forEach(n=>n.classList.remove('moving','over'))
  row.ondrop=e=>{
   e.preventDefault()
   const active=panel.querySelector('.moving')
   if(active)move(active.dataset.key,i)
  }
 }
 if(!edit){
  const tools=add(panel,'div');tools.className='cacheTools'
  add(tools,'div',tr('快取只儲存在本機。關閉後停止使用，已存資料可另行清除。'))
  const clear=btn(tools,tr('清除快取'),async()=>{
   clear.disabled=true
   try{await directoryCache.clear();clear.textContent=tr('已清除');panel.cleared=true}
   catch{clear.textContent=tr('清除失敗，請重試');clear.disabled=false}
  })
 }
 if(!edit)add(panel,'p',tr('設定自動儲存在本機。關閉功能會保留已建立的標記。'))
 if(!edit)btn(panel,tr('調整順序'),()=>{settings(true);panel.scrollTop=0}).className='orderLink'
 panel.scrollTop=scroll
 if(focusKey){
  const row=panel.querySelector('[data-key="'+focusKey+'"]')
  row.scrollIntoView({block:'nearest'})
  row.classList.add('moved')
  row.querySelector('button:not(:disabled)').focus({preventScroll:true})
 }
}
let view={open:{},closed:{}}
function remember(place){
 if(!o.remember||!data||list.hidden||!panel.hidden)return
 if(place)view.last=place
 view.top=list.scrollTop
 view.reverse=reverse
 const top=list.getBoundingClientRect().top
 const anchor=[...list.querySelectorAll('[data-place]')].find(n=>n.getBoundingClientRect().bottom>top&&n.getClientRects().length)
 view.anchor=anchor?.dataset.place
 view.offset=anchor?anchor.getBoundingClientRect().top-top:0
 try{localStorage.setItem('view:'+data.path,JSON.stringify(view))}catch{}
}
function mark(button,id){
 button.dataset.place=id
 if(o.remember&&view.last===id)button.setAttribute('aria-current','location')
}
list.addEventListener('scroll',()=>remember())
window.addEventListener('pagehide',()=>remember())
gear.onclick=()=>{
 if(panel.hidden)remember()
 panel.hidden=!panel.hidden
 for(const el of [list,bar,note,retry,count,fullButton])el.hidden=!panel.hidden
 gear.textContent='⚙';applyLanguage()
 if(panel.hidden){star=pics=reverse=search=false;query='';load(false,false,!!panel.cleared);panel.cleared=false}
 else {settings();panel.scrollTop=0}
}
async function go(arg,place){
 if(list.inert)return
 list.inert=true
 note.textContent=tr('正在定位原文，捲動對話可停止。')
 try{if(await data.run(arg)){remember(place);window.close()}
 else note.textContent=tr('未能確認原文位置，請再掃描整段。')}catch(e){note.textContent=e.message}finally{list.inert=false}
}
function draw(){
 if(!data)return
 bar.replaceChildren()
 data.offerRecovery?.()
 if(o.fav)btn(bar,tr('★ 收藏'),()=>{star=!star;draw()},star)
 if(o.images)btn(bar,tr('附圖'),()=>{pics=!pics;draw()},pics)
 if(o.sort)btn(bar,reverse?tr('最新在前'):tr('最早在前'),()=>{reverse=!reverse;draw()})
 if(o.back&&data.back)btn(bar,tr('↩ 返回'),()=>go({path:data.path,back:true}))
 if(o.search){
  btn(bar,tr('搜尋'),()=>{search=!search;query='';draw()},search)
  if(search){const field=add(bar,'input');field.placeholder=tr('搜尋原文或標題');field.value=query;field.focus()
   field.oninput=()=>{query=field.value;render()}}
 }
 render()
}
document.onkeydown=e=>{
 if(o.search&&panel.hidden&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();search=true;draw()}
}
function render(){
 const {rows,path,key,tags}=data
 const scroll=list.scrollTop
 list.replaceChildren()
 let group='',parent=list,total=0
 for(const r of reverse?[...rows].reverse():rows){
  if(o.hidePdf&&r.pdfOnly)continue
  const prompt=r.attachmentOnly?tr('（附件）'):r.q
  const caption=r.photoOnly?tr('（照片）'):r.pdfCaption
  const t=r.tag,title=o.title&&t.title||o.hidePdf&&caption||prompt
  if(star&&!t.fav||pics&&!r.pic||!(title+' '+r.q).toLowerCase().includes(query.trim().toLowerCase()))continue
  total++
  if(o.chapter&&group!==r.group){
   group=r.group;parent=add(list,'details');parent.open=!o.remember||!view.closed[r.key];const chapter=parent
   chapter.ontoggle=()=>{if(o.remember&&chapter.isConnected){view.closed[r.key]=!chapter.open;remember()}}
   add(parent,'summary',group||tr('未分組'))
  }
  const a=add(parent,'article')
  if(o.highlight&&data.current===r.i)a.className='current'
  const dest={path,id:r.id,y:r.y,extent:r.extent,total:rows.filter(x=>x.q===r.q).length,q:r.q,occurrence:r.occurrence}
  const b=btn(a,'',()=>go(dest,r.key));mark(b,r.key)
  if(o.outline){
   a.classList.add('outlined')
   const tree=add(a,'div');tree.className='tree';tree.hidden=true
   const toggle=btn(a,'▸',async()=>{
    tree.hidden=!tree.hidden
    toggle.textContent=tree.hidden?'▸':'▾'
    toggle.setAttribute('aria-expanded',String(!tree.hidden))
    if(o.remember){view.open[r.key]=!tree.hidden;remember()}
    if(!tree.hidden&&(!r.outline?.length||r.outline.length===1||r.i===rows.length-1))refresh()
   })
   let reading=false
   function hint(text){
    const line=add(tree,'div');line.className='hint'
    line.setAttribute('role','status')
    add(line,'span',text)
    return line
   }
   async function refresh(poll=false){
    if(reading||tree.hidden||!tree.isConnected||list.hidden)return
    reading=true
    const prior=list.scrollTop
    const owner=data
    if(!poll&&!r.outline?.length){tree.replaceChildren();hint(tr('正在讀取回答…'))}
    try{
     const result=await owner.run({...dest,expand:true})
     if(owner!==data||!tree.isConnected)return
     tree.replaceChildren()
     if(result?.generating){
      hint(tr('回答生成中…'))
      setTimeout(()=>refresh(true),1800)
     }else if(result?.outline?.length){
      if(!r.outline||result.outline.length>=r.outline.length)r.outline=result.outline
      if(o.cache&&panel.hidden)directoryCache.write(owner).catch(()=>{})
      if(result.short&&r.outline.length===1){
       const line=hint(tr('此回答無需分段'))
       btn(line,tr('前往回答'),()=>go({...dest,part:r.outline[0]},r.key+'.0'))
      }else showParts()
     }else throw Error()
    }catch{
     tree.replaceChildren()
     if(r.outline?.length)showParts()
     else{
      const line=hint(tr('暫時無法讀取回答'))
      btn(line,tr('↻ 重新讀取'),()=>refresh())
      btn(line,tr('掃描整段'),()=>load(true))
     }
    }finally{
     reading=false
     if(owner===data&&tree.isConnected&&!tree.hidden)list.scrollTop=prior
    }
   }
   toggle.className='expand';toggle.setAttribute('aria-label',tr('回答段落目錄'));toggle.setAttribute('aria-expanded','false')
   function showParts(){
   tree.replaceChildren()
   r.outline.forEach((part,j)=>{
    const place=r.key+'.'+j
    const link=btn(tree,'',()=>go({...dest,part},place));mark(link,place)
    add(link,'b',(r.i+1)+'.'+(j+1))
    add(link,'span',part.title)
   })
   }
   if(r.outline?.length)showParts()
   if(o.remember&&view.open[r.key]){
    tree.hidden=false;toggle.textContent='▾';toggle.setAttribute('aria-expanded','true')
    if(!r.outline?.length||!o.cache&&(r.outline.length===1||r.i===rows.length-1))setTimeout(()=>refresh(),0)
   }
  }
  add(b,'b',String(r.i+1).padStart(2,'0'))
  if((o.thumb||pics)&&r.pic){
   const strip=add(a,'div');strip.className='photos'
   if(!r.thumbs?.length)add(strip,'small',tr('縮圖尚未載入，點題目查看原圖'))
   for(const src of r.thumbs||[]){
    const image=add(strip,'img')
    image.alt=tr('附圖');image.referrerPolicy='no-referrer'
    image.onerror=()=>image.replaceWith(document.createTextNode(tr('縮圖不可用，點題目查看原圖')))
    image.onclick=()=>image.classList.toggle('large')
    image.src=src
   }
  }
  add(b,'span',title);b.title=prompt
  if(o.time){
   const d=new Date(/^\d+$/.test(r.time)?Number(r.time)*(r.time.length<=10?1000:1):r.time)
   add(a,'time',!r.time?tr('時間未提供'):isNaN(d)?r.time:d.toLocaleString(locale))
  }
  const nav=add(a,'nav')
  async function save(k,v){
   tags[r.key]={...t,[k]:v}
   try{await chrome.storage.local.set({[key]:tags})}catch(e){note.textContent=e.message;return}
   t[k]=v
   let g=''
   for(const item of rows){if(item.tag.chapter)g=item.tag.chapter;item.group=g}
   render()
  }
  if(o.fav)btn(nav,t.fav?tr('★ 已收藏'):tr('☆ 收藏'),()=>save('fav',!t.fav))
  if(o.copy)btn(nav,tr('複製'),async e=>{
   const button=e.currentTarget
   button.disabled=true
   button.textContent=tr('複製中…')
   try{
    const result=await data.run({...dest,original:true})
    if(!result?.native){
     const text=result?.text||(!r.shortened&&result?.missing?r.q:null)
     if(!text){
      button.textContent=tr(result?.attempted?'未確認複製':'無法取得全文')
      note.textContent=tr('請跳到該則提問，再用下方的複製按鈕。')
      return
     }
     await navigator.clipboard.writeText(text)
    }
    button.textContent=tr('已複製')
   }catch{button.textContent=tr('複製失敗')}
   finally{button.disabled=false}
  })
  if(o.status){
   const select=add(nav,'select');select.ariaLabel=tr('學習狀態')
   for(const s of ['未標記','🟢 已理解','🟡 需複習','🔴 還不會'])add(select,'option',tr(s)).value=s
   select.value=t.status||'未標記';select.onchange=()=>save('status',select.value)
  }
  function edit(k,caption,hint){
   btn(nav,caption,()=>{
    nav.replaceChildren()
    const input=add(nav,'input');input.value=t[k]||'';input.placeholder=hint;input.focus()
    const commit=()=>save(k,input.value.trim())
    btn(nav,tr('儲存'),commit);btn(nav,tr('取消'),render)
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)commit()}
   })
  }
  if(o.title)edit('title',tr('標題'),tr('留白恢復原文'))
  if(o.chapter)edit('chapter',tr('章節'),tr('從這題起分組，留白取消分界'))
 }
 count.textContent=tr('{0} 則',total)
 if(!total)add(list,'p',o.hidePdf&&rows.every(r=>r.pdfOnly)?tr('這段對話只有 PDF 訊息，可在設定中取消隱藏。'):tr('沒有符合條件的項目。'))
 list.scrollTop=scroll
}
retry.onclick=()=>load(false,true)
fullButton.onclick=()=>{if(statusTimer)status(true).catch(()=>{});else load(true)}
chrome.storage.local.get('options').then(d=>{o={outline:true,remember:true,thumb:true,cache:true,search:true,...d.options};applyLanguage();load()})

// Show the revision Chrome actually loaded for Folio Dev.
{
  const revision = chrome.runtime.getManifest?.().version_name;
  const logo = document.querySelector('header img');
  if (logo && /^dev-[a-f0-9]{40}$/.test(revision)) {
    const label = document.createElement('span');
    label.textContent = 'Folio Dev';
    label.title = revision.slice(4, 11);
    if (logo.nextSibling?.textContent === 'Folio') logo.nextSibling.replaceWith(label);
  }
}
