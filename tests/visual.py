"""Run after node build.js. Uses Python Playwright, with Chromium available."""
import os
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright, expect

out = Path(os.environ.get("REVIEW_DIR", "review"))
out.mkdir(exist_ok=True)
root = Path(__file__).resolve().parents[1]
html = root / "Continuity-02.html"

def check(browser, width, height):
    phone = width < 600
    size = f"{width}x{height}"
    errors = []
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=phone, has_touch=phone, device_scale_factor=1)
    page.set_default_timeout(4000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route("https://ikigair.test/", lambda route: route.fulfill(path=html))
    page.goto("https://ikigair.test/")
    page.evaluate("document.fonts.ready")
    def press(selector):
        el = page.locator(selector)
        el.tap() if phone else el.click()
    def capture(name, full=False):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=out / f"{size}-{name}.png", full_page=full, animations="disabled")
    for selector in ("#branch span", "#project span"):
        assert page.locator(selector).evaluate("s=>s.scrollWidth<=s.clientWidth"), (size,selector)
    capture("work",True)
    p = page.locator("[data-pic]")
    start = p.bounding_box()
    press('[data-do="point:shell:grain"]')
    expect(page.locator(".headnote")).to_contain_text("wood grain")
    assert abs(p.bounding_box()["y"] - start["y"]) < 2, size
    press("#versions")
    capture("history")
    press("#close")
    press("#project")
    capture("menu")
    press("#close")
    press("#index")
    if not phone:
        page.locator("#catalogRows button").first.hover()
        expect(page.locator("#previewItem")).to_contain_text("metallic")
        page.locator("#catalogRows button").last.hover()
        expect(page.locator("#previewItem img")).to_be_visible()
    capture("index")
    press('[data-do="grid:2"]')
    press('[data-do="jump:tone"]')
    expect(page.locator("audio")).to_have_count(1)
    capture("sound")
    press(".orb")
    expect(page.locator(".orb")).to_have_attribute("aria-label", "Pause")
    press(".mute")
    assert page.locator("audio").evaluate("a=>a.muted")
    press(".orb")
    press('[data-do="section:material"]')
    press('[data-do="continue:shell"]')
    press('[data-do="write"]')
    page.fill("#name", "Test continuation")
    page.fill("#text", "What did the repair change?")
    press("button.primary")
    expect(page.locator(".text h3")).to_have_text("Test continuation")
    press(".from")
    expect(page.locator(".headnote")).to_contain_text("wood grain")
    assert not errors, errors
    print(size, "OK")
    page.close()

with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=which("chromium")) as browser:
        for dims in [(390,844),(1440,960),(320,676),(375,812),(430,932),(768,1024),(1280,720)]:
            check(browser, *dims)
