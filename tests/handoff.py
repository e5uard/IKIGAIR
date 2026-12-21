"""Run the built Worker in memory with two distinct, simulated site identities."""
from pathlib import Path
import base64
import json
from shutil import which
import subprocess
from playwright.sync_api import sync_playwright,expect

out = Path('review')
out.mkdir(exist_ok=True)
root='https://ikigair.test/'
errors=[]
def desktop_or_phone(user,phone=False):
    p=browser.new_page(viewport={'width':390,'height':844} if phone else {'width':1440,'height':940},
        is_mobile=phone,has_touch=phone,reduced_motion='reduce' if phone else 'no-preference')
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.set_default_timeout(5000)
    def handle(route):
        req=route.request
        data=base64.b64encode(req.post_data_buffer or b'').decode()
        worker.stdin.write(json.dumps(dict(user=user,method=req.method,url=req.url,headers=req.headers,body=data))+'\n')
        worker.stdin.flush()
        result=json.loads(worker.stdout.readline())
        result['body']=base64.b64decode(result['body'])
        route.fulfill(**result)
    p.route(root+'**',handle)
    return p

def capture(p,name):
    p.evaluate('Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))')
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.screenshot(path=out/(name+'.png'),full_page=True)

def press(p,action):
    p.locator('[data-do="'+action+'"]').click()

with sync_playwright() as pw, subprocess.Popen(['node','tests/worker.js'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as worker:
    browser=pw.chromium.launch(executable_path=which('chromium'))
    try:
        a=desktop_or_phone('one')
        b=desktop_or_phone('two',True)
        a.add_init_script('''window.pulses=[];
            Object.defineProperty(navigator,'vibrate',{value:n=>window.pulses.push(n)})''')
        a.goto(root)
        press(a,"studio")
        a.click('#project')
        assert a.evaluate("typeof audioEngine==='undefined'")
        a.locator('[data-setting=sound]').check()
        a.wait_for_function("audioEngine.state==='running'")
        a.locator('[data-setting=touch]').check()
        assert a.evaluate("pulses")==[9]
        a.click('#close')
        a.locator('[data-do="point:shell:alloy"]').press('ArrowLeft')
        expect(a.locator('.headnote')).to_contain_text('wood grain')
        press(a,'continue:shell')
        press(a,'invite:shell:grain')
        a.fill('#by','Mira')
        a.fill('#question','Can the grain tell your hand which way to slide the cover?')
        a.select_option('#audience','listed')
        capture(a,'invite')
        a.click('button.primary')
        a.wait_for_selector('#link')
        link=a.input_value('#link')
        assert '#invite/' in link
        assert a.evaluate("pulses")==[9,9]
        a.context.grant_permissions(['clipboard-read','clipboard-write'])
        press(a,'copy')
        expect(a.locator('[data-do="copy"]')).to_have_text('✓ Copied')
        assert a.evaluate('navigator.clipboard.readText()')==link
        a.click('#close')
        b.add_init_script("Object.defineProperty(navigator, 'vibrate', {value:undefined})")
        b.goto(root)
        press(b,"studio")
        b.click('#project')
        expect(b.locator('[data-setting=touch]')).to_have_count(0)
        b.click('#close')
        b.locator('#foot .find').tap()
        expect(b.locator('#questions')).to_contain_text('Mira')
        capture(b,'discovery')
        b.locator('#questions button').first.tap()
        expect(b.locator('h1')).to_contain_text('grain')
        assert b.url==link
        expect(b.locator('#visit .pin')).to_have_text('3')
        b.locator('#visit .pin').tap()
        assert not b.evaluate('document.getAnimations().length')
        capture(b,'mobile-invite')
        press(b,'respond')
        b.fill('#by','Noa')
        b.fill('#reply','Run the grain along the direction of travel. Try a shallow hollow for the thumb.')
        b.click('#edit button.primary')
        expect(b.locator('.answer')).to_contain_text('Noa')
        for position in (0,1):
            b.evaluate('n=>scrollTo(0,n*document.body.scrollHeight)',position)
            bar=b.locator('.visitActions').bounding_box()
            assert abs(bar['y']+bar['height']-844)<1
            assert b.locator('.visitBar').bounding_box()['y']==0
        a.reload()
        expect(a.locator('.answer')).to_contain_text('Noa')
        capture(a,'desktop-reply')
        a.locator('.answer .pill').click()
        expect(a.locator('.text p')).to_contain_text('hollow')
        a.click('.from')
        expect(a.locator('.headnote')).to_contain_text('wood grain')
        b.locator('.answer button').last.tap()
        b.locator('#panel .primary').tap()
        expect(b.locator('.answer')).to_have_count(0)
        press(b,'keep')
        expect(b.locator('#project')).to_contain_text('copy')
        a.goto(link)
        a.reload()
        press(a,'link')
        press(a,'closeInvite')
        a.click('#panel button.primary')
        expect(a.locator('#toast')).to_have_text('Invitation closed')
        b.reload()
        expect(b.locator('#project')).to_contain_text('copy')
        b.goto(link)
        b.reload()
        expect(b.locator('#heading')).to_have_text('Invitation unavailable')
        assert not errors,errors
        print('Two identities, audio opt-in, reduced motion, discovery, reply, personal continuation and closure passed')
    finally:
        print(errors)
        worker.stdin.close()
        browser.close()
