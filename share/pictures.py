#!/usr/bin/env -S uv run --script
# /// script
# dependencies = ["playwright==1.63", "pillow"]
# ///
"""Take the pictures of site/media: share/pictures.py THEME-REPO OUT-DIR CHROMIUM

Each Steam page without the theme, then with its stylesheet for web pages in each palette.
After new pictures, run share/tones.py.
"""

import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

STORE = "https://store.steampowered.com"
VIEWS = {
	"search": f"{STORE}/search/?developer=Valve&category1=998&l=english&cc=gb",
	"game": f"{STORE}/app/70/HalfLife/?l=english&cc=gb",
	"bundle": f"{STORE}/bundle/232/?l=english&cc=gb",
	"market": "https://steamcommunity.com/market/search?appid=440&l=english",
}
# The client shows neither the header of the website nor the hint to sign in
HIDE = "#global_header, .banner_open_in_steam, #cookiePrefPopup { display: none !important }"
# For both versions. The client shows its pages in this font, a browser shows some of their text in Arial
SAME = """
body * { font-family: "Motiva Sans", Arial, sans-serif !important; text-transform: none !important }
#term, #TagSuggest { box-sizing: border-box !important; height: 27px !important }
.searchbar { box-sizing: border-box !important; height: 40px !important }
.search_results_filtered_warning { box-sizing: border-box !important; height: 34px !important }
"""
# The theme makes a few parts some pixels taller. Without that, nothing jumps at the edge of the window
ALIGN = """
input.rFKwchjD-WU- { translate: -1px 0 }
#price_range_display { margin-top: -2px !important }
.discount_prices { padding-right: 0 !important }
.search_result_row .discount_block:not(.no_discount) .discount_prices { padding-right: 6px !important }
.responsive_page_template_content { margin-top: -1px !important }
.search_collapse_block:has(#TagSuggest) { margin-bottom: 16px !important }
.tab_item_cap_img { width: 184px !important; height: 69px !important; translate: -8px -4px }
"""
SWAP = """css => {
    document.querySelector('style.theme')?.remove();
    const style = Object.assign(document.createElement('style'), { className: 'theme', textContent: css });
    document.head.append(style);
}"""

NO_COOKIE_BOX = """() => {
    for (let box of document.querySelectorAll('body *')) {
        if (box.children.length || box.textContent.trim() !== 'Reject All') continue;
        while (box && getComputedStyle(box).position !== 'fixed') box = box.parentElement;
        box?.style.setProperty('display', 'none', 'important');
    }
}"""

theme, out, chromium = (Path(argument) for argument in sys.argv[1:])
base = (theme / "webkit.pages.css").read_text() + SAME + ALIGN
LOOKS = {"stock": SAME, "olive": base}
for name in ("dark", "grey"):
	LOOKS[name] = base + (theme / f"css/config/palette-{name}.css").read_text()

with sync_playwright() as playwright:
	browser = playwright.chromium.launch(executable_path=chromium)
	context = browser.new_context(viewport={"width": 1200, "height": 600}, device_scale_factor=2)
	for name, value in {"birthtime": "0", "wants_mature_content": "1"}.items():
		context.add_cookies([{"name": name, "value": value, "url": STORE}])
	for view, address in VIEWS.items():
		page = context.new_page()
		page.goto(address)
		page.wait_for_timeout(3000)
		page.add_style_tag(content=HIDE)
		top = 0
		if view == "market":
			# Under the header of the website, which the client does not show
			page.evaluate(NO_COOKIE_BOX)
			top = 262
		page.evaluate("top => scrollTo(0, top)", top)
		for look, css in LOOKS.items():
			page.evaluate(SWAP, css)
			if view == "game":
				# A still in place of the film; the gallery moves on after a few seconds
				page.locator('img[src*="0000002343.116x65"]').first.click()
				page.evaluate("scrollTo(0, 0)")
			page.wait_for_timeout(1200)
			picture = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
			picture.save(out / f"{view}-{look}-2x.webp", quality=72, method=6)
			picture.reduce(2).save(out / f"{view}-{look}.webp", quality=84, method=6)
		page.close()
	browser.close()
