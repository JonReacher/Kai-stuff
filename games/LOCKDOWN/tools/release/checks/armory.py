"""Optional end-to-end check against the standalone build in a fresh browser."""
import json
import os
from http.server import HTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from serve import Local

# Expose the session only in the in-memory test response. The checked-in HTML
# has no test accounts, debug objects, money grants or external dependencies.
html = Path(os.getenv('PAGE', 'Lockdown.html')).read_bytes()
hook = b'De=new lE(vn'
assert html.count(hook) == 1
web = HTTPServer(('127.0.0.1', 0), Local)
web.body = html.replace(hook, b'De=window.session=new lE(vn')
Thread(target=web.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{web.server_port}/'

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
        args=['--enable-unsafe-swiftshader','--enable-webgl','--use-angle=swiftshader'])
    context = browser.new_context(viewport={'width':1024,'height':640})
    errors = []

    def open_game():
        tab = context.new_page()
        tab.on('pageerror', lambda err: errors.append(str(err)))
        tab.set_default_timeout(90000)
        tab.add_init_script("""
            localStorage.lockdownSettings=JSON.stringify({
                videoVersion:1,engine:"CPU",quality:"Native",sound:false,stats:false
            })
            Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>2})
        """)
        tab.goto(url)
        return tab

    def save():
        return page.evaluate("JSON.parse(localStorage.getItem('lockdownCareer.v1'))")

    def buy(item):
        page.click('[data-pick='+item+']')
        page.click('#buy')

    page = open_game()
    assert save()['balance'] == 0
    page.click('#armory')
    page.click('#careerFile')
    assert page.locator('.payScale > div').all_text_contents() == [
        'S$300', 'A$231', 'B$178', 'C$137', 'D$105', 'F$0'
    ]
    page.click('#careerFile')
    page.click('[data-pick=g19]')
    assert page.is_disabled('#buy')
    page.keyboard.press('Escape')
    page.click('#deploy')
    assert '$105 – $300' in page.text_content('#details')
    page.click('#startMission')
    page.wait_for_function('window.session?.lot && !document.querySelector("#hud").hidden')
    print('Deployed with issued sidearm', flush=True)
    assert page.evaluate('session.p.mag') == 17
    page.evaluate('session.p.z=-17.3')
    page.keyboard.down('f')
    page.wait_for_function('!!window.session?.enemy')
    page.keyboard.up('f')
    page.wait_for_function('!session.lot && !document.querySelector("#hud").hidden && session.timer>session.enteredAt')
    assert page.locator('#location,#area,#objective,#responseClock,#stance,#reticle,#compass,#soundMark').count()==0
    assert page.locator('#aimDot').is_hidden()
    # A clean 61-second containment scores 89. An extra minute for the
    # handoff must leave the B payment intact, and replay must not double it.
    page.evaluate("""()=>{
        const s=window.session
        s.timer=s.enteredAt+61
        s.resolve(true)
        s.post.secured=s.post.reported=true
        s.timer+=60
        s.end(s.result)
    }""")
    page.wait_for_selector('#missionPay')
    assert page.text_content('#scoreLine strong') == 'B'
    assert page.locator('#missionPay b').all_text_contents() == ['$178', '$178']
    assert save()['balance'] == 178
    page.click('#replay')
    page.wait_for_selector('dialog[open]')
    page.keyboard.press('Escape')
    page.click('#quit')
    assert save()['balance'] == 178
    print('Mission payout and replay OK', flush=True)

    page.click('#armory')
    buy('mag')
    assert save()['balance'] == 129
    page.click('#careerFile')
    with page.expect_download() as exported:
        page.click('#saveCopy')
    backup = exported.value.path().read_bytes()
    assert json.loads(backup) == save()
    page.close()
    page = open_game()
    assert save()['builds']['g17'] == ['mag']
    assert save()['balance'] == 129
    page.click('#armory')
    buy('mag')
    assert save()['builds']['g17'] == []
    page.click('#careerFile')
    page.on('dialog', lambda d: d.accept())
    with page.expect_file_chooser() as chooser:
        page.click('#loadCopy')
    chooser.value.set_files({'name':'save.json','mimeType':'application/json','buffer':backup})
    page.wait_for_function("document.querySelector('#benchStatus').textContent==='Save restored'")
    assert save() == json.loads(backup)
    print('Close, reopen and backup restore OK', flush=True)

    # Supply pre-earned funds in the isolated profile for a stock purchase.
    page.evaluate("""()=>{
        const key='lockdownCareer.v1', data=JSON.parse(localStorage.getItem(key))
        data.balance=1300
        localStorage.setItem(key,JSON.stringify(data))
    }""")
    page.click('#careerFile')
    page.click('[data-pick=benelli]')
    assert page.locator('.specs b').nth(2).text_content() == '20 × 8'
    page.click('[data-pick=mag]')
    assert page.is_disabled('#buy')
    assert page.text_content('.itemTitle span') == '$49 / gun'
    buy('g19')
    assert save()['builds']['g19'] == []
    assert page.text_content('[data-pick=mag] span') == '$49'
    for part in ['optic','comp','mag']:
        buy(part)
    equipped = save()
    assert equipped['balance'] == 304
    assert equipped['attachments'] == {'g17':['mag'], 'g19':['optic','comp','mag']}
    assert equipped['builds']['g17'] == ['mag']
    assert equipped['builds']['g19'] == ['optic','comp','mag']
    page.click('[data-pick=g17]')
    assert page.text_content('[data-pick=mag] span') == 'Fitted'
    assert page.text_content('[data-pick=optic] span') == '$299'
    page.keyboard.press('Escape')
    page.click('#sandbox')
    page.click('[data-demo=range]')
    page.wait_for_function('window.session?.sandbox?.id==="range" && !document.querySelector("#hud").hidden')
    assert page.evaluate('[session.p.mag,session.p.reserve]') == [20,60]
    assert 'Glock 19' in page.text_content('#weaponName')
    page.mouse.down(button='right')
    page.wait_for_function('window.session.p.ads>.99')
    page.wait_for_function('Number(document.querySelector("#dot").style.opacity)>.8')
    page.mouse.click(512,320)
    if page.evaluate('session.p.mag') == 20:
        page.mouse.click(512,320)
    page.wait_for_function('window.session.p.mag===19')
    page.keyboard.press('r')
    page.wait_for_function('window.session.p.mag===20 && window.session.p.reserve===59')
    page.mouse.up(button='right')
    assert save() == equipped
    print('Stock purchase, per-gun builds, ADS, firing, reserve and sandbox OK', flush=True)

    page.keyboard.press('Backquote')
    page.click('[data-item=quit]:visible')
    page.click('#armory')
    page.click('[data-pick=mp7]')
    assert page.locator('.specs b').all_text_contents()[1:4] == ['40 / 160', '21', '900 rpm']
    page.click('#tryGear')
    page.wait_for_selector('#hud')
    assert 'AUTO' in page.text_content('#weaponName')
    page.mouse.down()
    page.wait_for_function('session.p.shot>=5')
    page.mouse.up()
    fired = page.evaluate('session.p.shot')
    page.wait_for_function('session.p.delay===0')
    assert page.evaluate('session.p.mag') == 40-fired
    page.keyboard.press('r')
    page.wait_for_function('session.p.mag===40')
    assert page.evaluate('session.p.reserve') == 160-fired
    assert save() == equipped
    print('MP7 A1 trial, automatic fire, release and reload OK', flush=True)
    assert not errors, errors
    browser.close()
web.shutdown()
web.server_close()
