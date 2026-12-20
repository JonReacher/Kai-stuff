"""Exercise the distributable HTML with no requests to outside services."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

html = Path('Pulsebound.html').read_bytes()
rom = Path('Pulsebound.gba').read_bytes()
url = 'http://127.0.0.1/Pulsebound.html'
errors = []


def respond(route):
    if route.request.url == url:
        route.fulfill(body=html, content_type='text/html')
    else:
        errors.append(route.request.url)
        route.abort()


def visit(browser, **kwargs):
    page = browser.new_page(**kwargs)
    page.route('**/*', respond)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('api.state() === 0')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    return page


def aim(page, x, y, touch=False):
    rect = page.locator('#game').bounding_box()
    device = page.touchscreen.tap if touch else page.mouse.click
    device(rect['x'] + x * rect['width']/240, rect['y'] + y * rect['height']/160)


def check(page, screen):
    page.wait_for_function(f'api.state() === {screen}', timeout=3000)
    page.wait_for_timeout(100)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    p = visit(browser, viewport=dict(width=1366, height=768))
    p.screenshot(path='build/browser.png')
    with p.expect_download() as event:
        p.locator('nav a').click()
    assert event.value.suggested_filename == 'Pulsebound.gba'
    assert event.value.path().read_bytes() == rom
    p.locator('#sound').click()
    p.wait_for_function('api.silent()===1')
    p.reload()
    p.wait_for_function('api.silent()===1')
    p.keyboard.press('m')
    p.wait_for_function('api.silent()===0')
    aim(p, 110, 125)
    check(p, 3)
    aim(p, 200, 145)
    check(p, 1)
    p.keyboard.down('d')
    p.wait_for_timeout(310)
    p.keyboard.up('d')
    p.keyboard.press('Escape')
    check(p, 2)
    p.keyboard.press('ArrowDown')
    p.wait_for_timeout(100)
    p.keyboard.press('Enter')
    check(p, 5)
    p.keyboard.press('Escape')
    check(p, 2)
    p.locator('#pause').click()
    check(p, 1)
    p.locator('#help').click()
    assert p.locator('dialog').is_visible()
    p.locator('.primary').click()
    check(p, 2)
    p.locator('#full').click()
    p.wait_for_function('document.fullscreenElement || machine.classList.contains("expanded")')
    p.keyboard.press('f')
    p.wait_for_function('!document.fullscreenElement && !machine.classList.contains("expanded")')
    p.keyboard.press('Escape')
    check(p, 1)
    p.screenshot(path='build/browser-play.png')
    # Let the real Wasm clock expire, then reload the saved score.
    p.evaluate('for(let i=0;i<1800 && api.state()===1;i++)step();paint()')
    check(p, 4)
    before = p.evaluate('Array.from(save)')
    assert before[12] > 0
    p.reload()
    check(p, 0)
    assert p.evaluate('Array.from(save)') == before
    mobile = visit(browser, viewport=dict(width=390, height=844), has_touch=True, is_mobile=True)
    mobile.screenshot(path='build/browser-mobile.png')
    aim(mobile, 120, 106, True)
    check(mobile, 1)
    assert mobile.locator('#burst').is_visible()
    aim(mobile, 210, 30, True)
    mobile.locator('#pause').tap()
    check(mobile, 2)
    mobile.locator('#pause').tap()
    check(mobile, 1)
    assert not errors, errors
    browser.close()
    print("Browser keyboard, mouse, touch, save, fullscreen and cartridge download passed")
