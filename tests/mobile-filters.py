"""Check native mobile date controls and filter rows in Chromium and WebKit."""
import os
from playwright.sync_api import sync_playwright, expect

BASE=os.environ.get('BASE_URL','http://localhost:3000')
with sync_playwright() as p:
    for engine in ['chromium','webkit']:
        browser=getattr(p,engine).launch(headless=True)
        for width in [320,375,390,430,650]:
            page=browser.new_page(viewport={"width":width,"height":900},is_mobile=True,has_touch=True,device_scale_factor=2,reduced_motion='reduce')
            page.goto(BASE)
            page.wait_for_load_state('networkidle')
            start=page.get_by_label('From',exact=True)
            end=page.get_by_label('To',exact=True)
            apply=page.get_by_role('button',name='Apply filters',exact=True)
            reset=page.get_by_role('button',name='Reset filters',exact=True)
            fields=[start,end,apply,reset]
            for field in fields:
                box=field.bounding_box()
                assert box['width']>60 and box['height']>=44,(engine,width,box)
                assert box['x']>=16 and box['x']+box['width']<=width-16+1,(engine,width,box)
            for field in [start,end]:
                assert field.evaluate('element=>parseFloat(getComputedStyle(element).fontSize)')>=16
                assert field.evaluate('element=>element.getBoundingClientRect().width<=element.parentElement.getBoundingClientRect().width+1')
            boxes=[field.bounding_box() for field in fields]
            for i,a in enumerate(boxes):
                for b in boxes[i+1:]:
                    overlap_x=min(a['x']+a['width'],b['x']+b['width'])-max(a['x'],b['x'])
                    overlap_y=min(a['y']+a['height'],b['y']+b['height'])-max(a['y'],b['y'])
                    assert overlap_x<=1 or overlap_y<=1,(engine,width,a,b)
            assert boxes[2]['y']>=max(box['y']+box['height'] for box in boxes[:2])+8,(engine,width,boxes)
            assert abs(boxes[2]['y']-boxes[3]['y'])<=1
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.get_by_role('combobox',name='Service',exact=True).select_option('search')
            apply.click()
            expect(page.locator('.metrics')).to_contain_text('42,156')
            start.fill('2026-10-30')
            end.fill('2026-10-30')
            apply.click()
            expect(page.locator('.metrics')).to_contain_text('9,911')
            reset.click()
            expect(page.locator('.metrics')).to_contain_text('10,454,127')
            if width==390:
                page.evaluate('window.scrollTo(0,0)')
                page.screenshot(path=f'/tmp/safeai-mobile-filters-{engine}.png',full_page=True)
            page.close()
            print(f'PASS: {engine} {width}px, nonoverlapping controls, touch targets, date selection, apply/reset')
        browser.close()
