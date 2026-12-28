from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    tab = browser.new_page()
    errors = []
    tab.on('pageerror', lambda e: errors.append(str(e)))
    tab.set_default_timeout(3000)
    tab.goto(Path('index.html').resolve().as_uri())
    tab.click('#cam')
    tab.wait_for_function('video.readyState>=2')
    tab.check('#red')
    tab.click('canvas')
    tab.wait_for_timeout(200)
    tab.select_option('#source','Demo')
    tab.check('#fault')
    tab.click('#save')
    assert 'Outside' in tab.inner_text('#result')
    tab.click('text=3D board')
    tab.wait_for_timeout(200)
    tab.click('text=Health check')
    tab.select_option('#board',index=1)
    tab.select_option('#source','Manual')
    tab.fill('#manual','5')
    tab.click('#save')
    assert 'Within' in tab.inner_text('#result')
    tab.click('text=Simulator')
    assert '3.333' in tab.inner_text('output')
    tab.click('text=Reports')
    assert tab.inner_text('output')=='2'
    tab.click('#theme')
    tab.reload()
    assert tab.locator('body.light').count()==1
    assert not errors, errors
    print('Passed')
