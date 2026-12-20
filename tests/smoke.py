"""Смоук в браузере: каждый из четырёх обязательных интерактивов реально меняет страницу.
Запуск: python3 tests/smoke.py <адрес страницы> <папка для снимков>"""
import sys
from playwright.sync_api import sync_playwright

url, shots = sys.argv[1], sys.argv[2]
errors = []

with sync_playwright() as p:
    b = p.chromium.launch()
    for name, vp in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 360, "height": 740})):
        page = b.new_page(viewport=vp)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.goto(url)
        page.wait_for_selector("#kpis .kpi")

        # 1. период меняет KPI
        before = page.inner_text("#kpis")
        page.click("#period-switch [data-period=jun]")
        after = page.inner_text("#kpis")
        assert before != after and "92" in after, "период не меняет KPI"

        # 2. воронка
        page.click("#funnel-switch [data-funnel=hot]")
        assert "43 из 100" in page.inner_text("#funnel-body"), "воронка горячих не переключилась"
        page.click("#funnel-switch [data-funnel=warm]")
        assert "7 из 100" in page.inner_text("#funnel-body")

        # 3. слайдер: статус и нагрузка
        page.click("#period-switch [data-period=aug]")
        seen = {}
        for n in (4, 7, 12):
            page.fill("#onshift", str(n))
            page.dispatch_event("#onshift", "input")
            seen[n] = (page.inner_text("#status-pill"), page.inner_text("#load-val"))
        assert seen[4][0] == "Дефицит" and seen[7][0] == "Баланс" and seen[12][0] == "Резерв", seen
        assert seen[7][1] == "6,9", seen

        # 4. рекомендация
        page.click("#show-reco")
        assert page.is_visible("#reco"), "окно рекомендации не открылось"
        assert "Рекомендация" in page.inner_text("#reco")
        page.screenshot(path=f"{shots}/{name}-modal.png")
        page.click("#reco .btn--ghost")
        assert not page.is_visible("#reco"), "окно не закрылось"

        # горизонтального скролла нет
        sw = page.evaluate("document.documentElement.scrollWidth")
        assert sw <= vp["width"], f"горизонтальный скролл: {sw} > {vp['width']}"

        page.fill("#onshift", "7"); page.dispatch_event("#onshift", "input")
        page.screenshot(path=f"{shots}/{name}-full.png", full_page=True)
        page.close()
    b.close()

assert not errors, errors
print("SMOKE OK")
