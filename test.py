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
    tab.click('text=3D explorer')
    tab.wait_for_timeout(200)
    tab.click('text=Health check')
    tab.select_option('#board',index=1)
    tab.select_option('#source','Manual')
    tab.click("#open")
    tab.fill('#manual','5')
    tab.click('#save')
    assert 'Within' in tab.inner_text('#result')
    tab.click('text=Simulation lab')
    assert '3.333' in tab.inner_text('output')
    tab.click('nav button[data-page="4"]')
    assert tab.inner_text('output')=='2'
    tab.click('#theme')
    tab.reload()
    assert tab.locator('body.dark').count()==1
    for width,height in [(1280,800),(900,740),(390,844)]:
        tab.set_viewport_size(dict(width=width,height=height))
        for mode in range(2):
            tab.click("#theme")
            for button in tab.locator("nav button").all():
                button.click()
                assert tab.evaluate("document.body.scrollWidth <= innerWidth"),button.inner_text()
    assert not errors, errors
    print('Passed')
