"""Verify action destinations on a running dashboard with Python Playwright."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('BASE_URL', 'http://localhost:3000')
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for width, height, motion in [(1440, 850, 'reduce'), (390, 844, 'reduce'), (1440, 850, 'no-preference')]:
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion=motion)
        page.add_init_script('''
            window.scrollCalls = [];
            const original = Element.prototype.scrollIntoView;
            Element.prototype.scrollIntoView = function(options) {
                window.scrollCalls.push({className: this.className, ...options});
                return original.call(this, options);
            };
        ''')
        page.goto(BASE)
        page.wait_for_load_state('networkidle')
        assert page.evaluate('window.scrollCalls.length') == 0, 'Initial load should preserve position'
        chart = page.get_by_role('region', name='Daily error rate', exact=True)
        overview = page.locator('.view-status')

        def check_destination(target):
            expect(target).to_be_focused()
            page.wait_for_function('''() => {
                const rect = document.activeElement.getBoundingClientRect();
                return rect.top >= -1 && rect.bottom <= window.innerHeight + 1;
            }''')
            assert page.evaluate('window.scrollCalls.at(-1).behavior') == ('instant' if motion == 'reduce' else 'smooth')

        page.get_by_role('button', name='Inspect search', exact=True).click()
        expect(page.get_by_role('combobox', name='Service', exact=True)).to_have_value('search')
        check_destination(chart)
        expect(chart).to_contain_text('search · Failed requests')
        page.get_by_role('button', name='Reset filters').click()
        expect(page.locator('.metrics')).to_contain_text('10,454,127')
        check_destination(overview)
        page.get_by_label('From', exact=True).fill('2026-10-19')
        page.get_by_label('To', exact=True).fill('2026-10-19')
        page.get_by_role('button', name='Apply filters').click()
        expect(page.get_by_text('Partial data', exact=True)).to_be_visible()
        check_destination(overview)
        page.get_by_role('button', name='Reset filters').click()
        check_destination(overview)
        search = page.get_by_role('searchbox', name='Search services')
        search.fill('PAY')
        calls = page.evaluate('window.scrollCalls.length')
        search.fill('payments')
        assert page.evaluate('window.scrollCalls.length') == calls, 'Typing must retain focus and position'
        expect(search).to_be_focused()
        page.get_by_role('button', name='payments-api', exact=True).click()
        expect(page.get_by_role('combobox', name='Service', exact=True)).to_have_value('payments-api')
        check_destination(chart)
        page.get_by_role('button', name='Oct 30, 2026', exact=False).click()
        assert page.evaluate('window.scrollCalls.at(-1).block') == 'nearest'
        expect(page.locator('.chart-reading')).to_contain_text('Oct 30, 2026')
        page.get_by_role('button', name='Reset filters').click()
        check_destination(overview)
        page.route('**/api/dashboard?*', lambda route: route.abort())
        page.get_by_role('button', name='Inspect search', exact=True).click()
        expect(page.locator('.error-box')).to_be_focused()
        expect(page.get_by_role('combobox', name='Service', exact=True)).to_have_value('')
        page.unroute('**/api/dashboard?*')
        page.get_by_role('button', name='Retry selection').click()
        expect(page.get_by_role('combobox', name='Service', exact=True)).to_have_value('search')
        check_destination(chart)
        if width > 900:
            page.get_by_role('link', name='Services', exact=True).click()
            expect(page.get_by_role('heading', name='Service breakdown', exact=True)).to_be_focused()
            page.get_by_role('link', name='Data notes', exact=True).click()
            expect(page.locator('.data-notes')).to_be_focused()
            assert page.locator('.data-notes').evaluate('(element) => element.open')
            page.get_by_role('link', name='Daily trend', exact=True).click()
            expect(page.get_by_role('heading', name='Daily error rate', exact=True)).to_be_focused()
            page.get_by_role('link', name='Overview', exact=True).click()
            expect(overview).to_be_focused()
        page.close()
        print(f'PASS: {width}px, {motion}, inspect/table/chart/apply/reset/error/retry destinations, search stability, and desktop section navigation')
    browser.close()
