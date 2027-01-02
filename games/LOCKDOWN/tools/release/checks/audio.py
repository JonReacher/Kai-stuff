"""Run the offline sound mix with real Web Audio, movement and weapon input."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright
from serve import goto


def check(browser):
    html = Path('Lockdown.html').read_bytes()
    # Only the test response exposes the game. Observe calls without
    # substituting a mock mixer or redirecting the Web Audio output.
    hook = b'De=new lE(vn'
    assert html.count(hook) == 1
    html = html.replace(hook, b'De=window.session=new lE(vn')
    page = browser.new_page(viewport={'width': 864, 'height': 486})
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("""
      localStorage.lockdownSettings=JSON.stringify({
        engine:'CPU',videoVersion:1,quality:'Native',sound:true,stats:false
      })
      Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>2})
    """)
    goto(page, html)
    page.context.set_offline(True)
    page.click('#sandbox')
    page.select_option('#sandbox-barrel', 'longcan')
    page.click('[data-demo=restaurant]')
    page.wait_for_selector('#hud')
    assert page.evaluate("""()=>{
      const s=window.mix=session.sound
      window.heard=[]
      const play=s.weapon.bind(s)
      s.weapon=(...args)=>{heard.push(args[0]);play(...args)}
      return s.ctx.state==='running'&&s.dialogue&&s.bank.sampleRate===44100&&!s.inside
    }"""), errors

    def walk(until):
        page.keyboard.down('w')
        page.wait_for_function(until)
        page.keyboard.up('w')
        page.wait_for_function('Math.abs(session.p.vx)<.05')

    walk('session.p.x>-16.1')
    page.keyboard.press('f')
    page.wait_for_function('session.lot.doors[0].rotation.y===Math.PI/2')
    walk('session.p.x>-13')
    assert page.evaluate('mix.inside')
    page.mouse.click(432, 243)
    if page.evaluate('session.p.mag===17'):
        page.mouse.click(432, 243)
    page.wait_for_function('session.p.mag===16')
    page.keyboard.press('r')
    page.wait_for_function('session.p.mag===17')
    heard = page.evaluate('heard')
    for name in ['pavement', 'latch', 'tile', 'pistolCan', 'case', 'impact', 'magOut', 'magIn']:
        assert any(key.startswith(name) for key in heard), (name, heard)
    assert heard.count('latch') == 1 and 'slide' not in heard
    page.wait_for_function('mix.voices.size===0')
    assert page.evaluate("""()=>{
      mix.set(false)
      mix.shot()
      mix.say('move')
      mix.radio()
      if(mix.voices.size)return false
      mix.set(true)
      mix.shot()
      mix.radio()
      mix.ring()
      mix.say('move')
      mix.say('drop')
      if(mix.voices.size<6)return false
      mix.reset()
      return !mix.voices.size&&!mix.speaker
    }""")
    assert not errors, errors
    print('Offline audio, doors, movement, suppressed shots, reload, mute and reset passed', heard)
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'),
                                 args=['--disable-gpu'])
    try:
        check(browser)
    finally:
        browser.close()
