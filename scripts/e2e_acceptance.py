import functools
import http.server
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"
DIST_HTML_URL = (DIST_DIR / "DGame.html").resolve().as_uri()


def start_dist_server():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST_DIR))

    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(DIST_DIR), **kwargs)

        def log_message(self, format, *args):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}/"


def check_button_targets(page, label):
    issues = page.evaluate("""() => {
        const bad = [];
        const els = document.querySelectorAll('button, summary, input[type="number"], input[type="text"]');
        for (const el of els) {
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            if (el.closest('[hidden]')) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.height < 43.5 || r.width < 43.5) {
                bad.push({
                    tag: el.tagName,
                    cls: el.className,
                    text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
                    w: Math.round(r.width * 10) / 10,
                    h: Math.round(r.height * 10) / 10,
                });
            }
        }
        return bad;
    }""")
    assert not issues, f"{label}: Sub-44px controls found: {issues}"


def check_overflow(page, label):
    res = page.evaluate("""() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
    })""")
    assert res["scrollW"] <= res["innerW"], f"{label}: Horizontal overflow {res['scrollW']} > {res['innerW']}"


def run_acceptance():
    server, http_url = start_dist_server()
    try:
        with sync_playwright() as p:
            chrome_path = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
            launch_kwargs = {"headless": True}
            if os.path.exists(chrome_path):
                launch_kwargs["executable_path"] = chrome_path
            browser = p.chromium.launch(**launch_kwargs)

            # 1. Offline dist/DGame.html (1440x900) full Chapter 1 flow + P1 0kg isolation check
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
            page = ctx.new_page()
            page_errors = []
            page.on("pageerror", lambda err: page_errors.append(f"pageerror: {err}"))
            page.on("console", lambda msg: page_errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)

            page.goto(DIST_HTML_URL)
            page.wait_for_timeout(300)
            if page.locator("dialog.nav-backdrop[open]").count() > 0:
                page.locator("dialog.nav-backdrop button", has_text="Начать").click()
                page.wait_for_timeout(120)

            check_overflow(page, "dist_1440")
            check_button_targets(page, "dist_1440")

            # Unlock 1.1 runes (including error on first rune)
            page.locator(".grm-answers button", has_text="высота").click()
            page.locator(".grm-answers button", has_text="вес").click()
            page.locator(".grm-answers button", has_text="можно толкать").click()
            page.locator(".grm-answers button", has_text="Истина (Да) / Ложь (Нет)").click()
            page.wait_for_timeout(120)

            # Verify P1 isolation: invalid '0kg' does not leak into world physics
            page.locator(".grm-switch button", has_text="True").click()
            page.locator(".grm-number input").fill("0kg")
            page.locator("button.grm-primary", has_text="Запустить код").click()
            page.wait_for_timeout(100)
            assert "ValueError" in page.locator(".grm-feedback").inner_text()

            # Valid solve 1.1
            page.locator(".grm-number input").fill("25")
            page.locator("button.grm-primary", has_text="Запустить код").click()
            page.wait_for_timeout(100)
            for key in ["ArrowRight"] * 3 + ["ArrowDown"] * 2 + ["ArrowRight"] * 6:
                page.keyboard.press(key)
                page.wait_for_timeout(75)
            assert page.locator("dialog.nav-backdrop[open]").count() == 1
            assert page.locator("dialog.nav-backdrop .nav-dialog-heading h2").inner_text().strip() == "Уровень 1.1 пройден"

            # Reload persistence check
            page.reload()
            page.wait_for_timeout(200)
            page.locator(".game-main-nav button", has_text="Уровни").click()
            lvl_text = page.locator("dialog.nav-backdrop[open]").inner_text()
            assert "★" in lvl_text and "Доступен" in lvl_text, lvl_text
            page.keyboard.press("Escape")

            # Keyboard focus restore on Кодекс
            page.locator(".game-main-nav button", has_text="Кодекс").focus()
            page.keyboard.press("Enter")
            page.wait_for_timeout(100)
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            assert page.evaluate("() => document.activeElement?.innerText?.trim()") == "Кодекс"

            # Open Level Map -> enable Mentor Mode -> verify Stage 1.10 Creator & Stage 2.1 Python/Tracer & 2.10 Shooter
            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop input[type='checkbox']").check()
            page.wait_for_timeout(80)
            page.locator("dialog.nav-backdrop button", has_text="1.10").click()
            page.wait_for_timeout(150)
            check_overflow(page, "creator_1_10_desktop")
            check_button_targets(page, "creator_1_10_desktop")

            # Jump to Stage 2.1, solve its English runes, run range(4), inspect Chrono-Tracer
            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop button", has_text="Глава 2").click()
            page.wait_for_timeout(80)
            page.locator("dialog.nav-backdrop button", has_text="Сломанный Мост Цикла").click()
            page.wait_for_timeout(150)
            # Answer 2.1 runes (for -> для (каждого элемента в цикле), range -> spell 'a')
            page.locator(".grm-answers button", has_text="для (каждого элемента в цикле)").click()
            page.locator(".grm-spell-grid button", has_text="a").click()
            page.wait_for_timeout(120)
            page.locator("textarea.grm-py-textarea").fill("for step in range(4):\n    build_bridge(4 + step)\n")
            page.locator("button.grm-primary", has_text="Запустить код").click()
            page.wait_for_timeout(120)
            assert page.locator(".grm-tracer").count() == 1
            assert "Рунный Мост собран циклом" in page.locator(".grm-feedback").inner_text()
            check_overflow(page, "ch2_1_tracer_desktop")
            check_button_targets(page, "ch2_1_tracer_desktop")

            # Jump to Stage 2.10 Shooter Studio & check layout + touch targets
            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop button", has_text="Глава 2").click()
            page.wait_for_timeout(80)
            page.locator("dialog.nav-backdrop button", has_text="2.10").click()
            page.wait_for_timeout(150)
            page.locator(".grm-answers button", has_text="щит").click()
            page.locator(".grm-answers button", has_text="создать мишень в точке x со скоростью 2").click()
            page.wait_for_timeout(120)
            page.locator("button.grm-primary", has_text="Запустить тир и щит").click()
            page.wait_for_timeout(150)
            assert page.locator("canvas.grm-shooter-canvas").count() == 1
            check_overflow(page, "shooter_2_10_desktop")
            check_button_targets(page, "shooter_2_10_desktop")

            # Stage 3: 2D Camp World Hub + Contracts in Codex + 3.10 Golem Arena
            page.locator(".game-main-nav button", has_text="Лагерь").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop button", has_text="Войти в 2D-Лагерь").click()
            page.wait_for_timeout(120)
            assert page.locator("canvas.nav-camp-canvas").count() == 1
            check_button_targets(page, "camp_2d_desktop")
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)

            page.locator(".game-main-nav button", has_text="Кодекс").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop button", has_text="Контракты").click()
            page.wait_for_timeout(100)
            check_button_targets(page, "codex_contracts_desktop")
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)

            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop button", has_text="Глава 3").click()
            page.wait_for_timeout(80)
            page.locator("dialog.nav-backdrop button", has_text="3.10").click()
            page.wait_for_timeout(150)
            page.locator(".grm-answers button", has_text="атаковать").click()
            page.locator(".grm-spell-grid button", has_text="a").click()
            page.locator(".grm-answers button", has_text="защищаться / поднять щит").click()
            page.wait_for_timeout(120)
            page.locator("button.grm-primary", has_text="В бой на Арену!").click()
            page.wait_for_timeout(180)
            assert page.locator(".grm-shooter-arena canvas").count() == 1
            check_overflow(page, "arena_3_10_desktop")
            check_button_targets(page, "arena_3_10_desktop")

            # Stage 4: Alchemy (4.10) + Arcade (5.10) + Mini-RPG & Patent (6.10) + Sphinx/Rift + zero leaked API keys
            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.wait_for_timeout(100)
            page.locator("dialog.nav-backdrop button", has_text="Глава 4").click()
            page.locator("dialog.nav-backdrop button", has_text="4.10").click()
            page.wait_for_timeout(150)
            page.locator("button.grm-primary", has_text="Сварить зелья и сдать заказы!").click()
            page.wait_for_timeout(180)
            assert "Уровень 4.10 пройден" in page.locator("dialog.nav-backdrop").inner_text()
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)

            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.locator("dialog.nav-backdrop button", has_text="Глава 5").click()
            page.locator("dialog.nav-backdrop button", has_text="5.10").click()
            page.wait_for_timeout(150)
            page.locator("button.grm-primary", has_text="Запустить Аркаду").click()
            page.wait_for_timeout(150)
            check_button_targets(page, "arcade_5_10_desktop")

            page.locator(".game-main-nav button", has_text="Уровни").click()
            page.locator("dialog.nav-backdrop button", has_text="Глава 6").click()
            page.locator("dialog.nav-backdrop button", has_text="6.10").click()
            page.wait_for_timeout(150)
            page.locator("button.grm-primary", has_text="Проверить 3 комнаты и выпустить RPG").click()
            page.wait_for_timeout(180)
            assert "Уровень 6.10 пройден" in page.locator("dialog.nav-backdrop").inner_text()
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            page.locator("button", has_text="Открыть Королевский Патент Архимага").click()
            page.wait_for_timeout(150)
            assert page.locator("a[download='debug-gauntlet-patent.png']").count() == 1
            check_overflow(page, "patent_desktop")
            check_button_targets(page, "patent_desktop")
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)

            # Verify Codex -> Достижения -> Таверна Сфинкса и Разлом works offline
            page.locator(".game-main-nav button", has_text="Кодекс").click()
            page.locator("dialog.nav-backdrop button", has_text="Достижения").click()
            page.locator("dialog.nav-backdrop button", has_text="Таверна Сфинкса и Разлом").click()
            page.wait_for_timeout(120)
            page.locator("dialog.nav-backdrop button", has_text="Ответить Сфинксу").click()
            page.wait_for_timeout(120)
            assert "Сфинкс" in page.locator("dialog.nav-backdrop").inner_text()
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)

            # Verify zero API key or @google/genai client bundle leak in standalone HTML
            with open("dist/DGame.html", "r", encoding="utf-8") as fh:
                bundle_html = fh.read()
            assert "GEMINI_API_KEY" not in bundle_html
            assert "@google/genai" not in bundle_html

            if page_errors:
                raise AssertionError(f"Console/Page errors on dist/DGame.html: {page_errors}")
            ctx.close()

            # 2. HTTP Laptop (1180x820), Tablet (820x1180 + breakpoint 959/960), Mobile (390x844)
            for w, h, name in [(1180, 820, "1180x820"), (820, 1180, "820x1180"), (390, 844, "390x844")]:
                c = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=(w < 960))
                pg = c.new_page()
                pg.goto(http_url)
                pg.wait_for_timeout(250)
                if pg.locator("dialog.nav-backdrop button", has_text="Начать").count() > 0:
                    pg.locator("dialog.nav-backdrop button", has_text="Начать").click()
                    pg.wait_for_timeout(100)
                check_overflow(pg, name)
                check_button_targets(pg, name)
                if w < 960:
                    pg.locator(".game-main-nav button", has_text="Уровни").click()
                    pg.wait_for_timeout(80)
                    pg.locator("dialog.nav-backdrop input[type='checkbox']").check()
                    pg.locator("dialog.nav-backdrop button", has_text="Глава 2").click()
                    pg.locator("dialog.nav-backdrop button", has_text="Сломанный Мост Цикла").click()
                    pg.wait_for_timeout(120)
                    pg.locator("#tab-task").click()
                    pg.wait_for_timeout(120)
                    check_overflow(pg, f"{name}_ch2_task")
                    check_button_targets(pg, f"{name}_ch2_task")
                    pg.locator(".game-main-nav button", has_text="Уровни").click()
                    pg.locator("dialog.nav-backdrop button", has_text="Глава 6").click()
                    pg.locator("dialog.nav-backdrop button", has_text="6.10").click()
                    pg.wait_for_timeout(120)
                    pg.locator("#tab-task").click()
                    pg.wait_for_timeout(120)
                    check_overflow(pg, f"{name}_ch6_rpg")
                    check_button_targets(pg, f"{name}_ch6_rpg")
                c.close()

            browser.close()
            print("E2E ACCEPTANCE SUITE PASSED!")
    finally:
        server.shutdown()


if __name__ == "__main__":
    run_acceptance()
