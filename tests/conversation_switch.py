"""Run with Python Playwright and Chromium. All conversation data is synthetic."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    page.route("https://chatgpt.com/**", lambda r: r.fulfill(
        content_type="text/html", body="<main></main>"))
    page.goto("https://chatgpt.com/c/a")
    page.evaluate("""() => {
      const noop = {addListener(){}}
      chrome.runtime={id:'test',onMessage:noop}
      chrome.storage={local:{get:async()=>({})},onChanged:noop}
      window.turn=(id,q)=>'<article data-turn="user" data-message-id="'+id+'">'+q+'</article>'
      document.querySelector('main').innerHTML=turn('a','Old integral')
    }""")
    page.add_script_tag(path=str(Path(__file__).parents[1]/"reader.js"))
    assert page.evaluate("async()=> (await collect(null,{})).rows[0].q") == "Old integral"
    for mode in ('sync','normal','full'):
        result = page.evaluate("""async mode=>{
          const root=document.querySelector('main')
          const path='/g/project/c/'+mode
          history.pushState({},'',path)
          setTimeout(()=>root.insertAdjacentHTML('beforeend',turn(mode,mode+'.pdf PDF')),750)
          setTimeout(()=>root.firstElementChild.remove(),1050)
          const arg=mode==='sync'?{sync:{path,known:[]}}:mode==='full'?{full:true}:null
          const result=await collect(arg,{})
          return (result.live||result.rows||[]).map(r=>r.q)
        }""",mode)
        print(mode, result)
        assert result == [mode+'.pdf PDF']
    # A slow read started on B must never finish as a successful read on C.
    assert page.evaluate("""async()=>{
      history.pushState({},'', '/c/b')
      const read=collect(null,{})
      history.pushState({},'', '/c/c')
      document.querySelector('main').innerHTML=turn('c','Current')
      return (await read).changed
    }""")
    assert page.evaluate("async()=> (await collect(null,{})).rows.map(x=>x.q)") == ['Current']
    print('rapid switch passed')
    browser.close()
