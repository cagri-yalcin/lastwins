"""Uses the page in Chromium, on a desk and on a phone, and asks axe-core about it.

python bench/check_page.py [axe.min.js] [--pictures]
"""

from __future__ import annotations

import functools
import pathlib
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import Page, expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
CARD = """
  .lead, .side, footer, .first, main > section { display: none !important }
  body { height: 630px; overflow: hidden } header, main { max-width: none; padding: 0 60px }
  h1 { font-size: 92px; padding-top: 40px } form { margin-top: 26px; display: block; float: left; width: 480px } label { display: none } textarea { font-size: 25px; min-height: 300px; height: 300px; line-height: 1.8; margin: 0; resize: none }
  form { margin-top: 34px } #found { margin: 0 0 0 500px; padding-top: 34px; grid-template-columns: 1fr 1fr } #found li:nth-child(n+6) { display: none } #found code { display: none } #found li { font-size: 22px } .what { font-size: 36px }
"""
WIDE = """w => [...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > w)
  .map(e => e.outerHTML.slice(0, 120)).slice(-3)"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_: object) -> None:
        pass


def use(page: Page, address: str) -> None:
    answer, why, sheets = page.locator("#answer"), page.locator("#why"), page.locator("#found > div")
    page.goto(address)
    expect(answer).to_have_text("16 programs, 2 answers.")
    expect(sheets.nth(1).locator("li")).to_have_count(2)
    expect(sheets.nth(1)).to_contain_text("MariaDB")
    page.get_by_role("button", name="Role and role").click()
    expect(sheets.nth(1)).to_contain_text("ASP.NET")
    page.get_by_role("button", name="a long number").click()
    expect(sheets.nth(1)).to_contain_text("9007199254740992")
    expect(why).to_contain_text("loses digits")
    page.get_by_role("button", name="a huge number").click()
    expect(page.locator("#found .refused")).to_have_count(1)
    page.get_by_role("button", name="a list first").click()
    expect(sheets).to_have_count(3)
    page.get_by_role("button", name="a comma too many").click()
    expect(why).to_contain_text("a comma too many")
    page.get_by_role("button", name="half an emoji").click()
    expect(answer).to_contain_text("answers")
    page.fill("#field", "<img src=x>")
    expect(page.locator("#found .absent")).to_have_count(1)
    page.fill("#json", '{"a": "<img src=x>"}')
    page.fill("#field", "a")
    expect(answer).to_have_text("They all find the same.")
    page.fill("#json", '{"a": }')
    expect(answer).to_have_text("This is no JSON.")
    page.fill("#json", "")
    expect(answer).to_have_text("Paste some JSON.")


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "site")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f"http://127.0.0.1:{server.server_port}/"
    axe = [a for a in sys.argv[1:] if a.endswith(".js")]
    with sync_playwright() as play:
        browser = play.chromium.launch()
        for width, height in ((1280, 900), (390, 844), (320, 640)):
            page = browser.new_context(viewport={"width": width, "height": height}, bypass_csp=bool(axe)).new_page()
            said: list[str] = []
            page.on("console", lambda m, said=said: said.append(m.text))
            page.on("pageerror", lambda e, said=said: said.append(str(e)))
            outside: list[str] = []
            page.on("request", lambda r, o=outside: None if r.url.startswith((address, "data:")) else o.append(r.url))
            use(page, address)
            page.goto("about:blank")
            page.goto(address)
            expect(page.locator("#answer")).to_contain_text("16 programs")
            for text in (None, '{"role": "' + "w" * 900 + '", "' + "x" * 300 + '": 1}', "x"):
                if text:
                    page.fill("#json", text)
                wide = page.evaluate(WIDE, width)
                assert page.evaluate("document.documentElement.scrollWidth") <= width, f"wider than {width}: {wide}"
                if axe:
                    page.evaluate(pathlib.Path(axe[0]).read_text("utf-8"))
                    found = page.evaluate("axe.run().then(r => r.violations.map(v => [v.id, v.nodes[0].html]))")
                    assert not found, found
            assert not said, said
            assert not outside, outside
            print(f"{width} x {height}: fine")
        if "--pictures" in sys.argv:
            card = browser.new_context(viewport={"width": 1200, "height": 630}, bypass_csp=True).new_page()
            card.goto(address)
            expect(card.locator("#answer")).to_contain_text("16")
            card.add_style_tag(content=CARD)
            card.evaluate("document.fonts.ready")
            card.screenshot(path=str(ROOT / "site" / "card.png"))
            demo = browser.new_page(viewport={"width": 1280, "height": 1230})
            demo.goto(address)
            expect(demo.locator("#answer")).to_contain_text("16")
            demo.evaluate("document.fonts.ready")
            demo.screenshot(path=str(ROOT / "docs" / "demo.png"))
        browser.close()


if __name__ == "__main__":
    main()
