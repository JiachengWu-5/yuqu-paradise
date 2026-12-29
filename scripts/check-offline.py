"""Verify a production build in a fresh offline Chrome session, using Playwright."""

from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GAMES = (
    "lobby doudizhu redfive mahjong uno xiangqi ranger spider match3 lianliankan trio "
    "ludo monopoly watch squad flap blaster slice tower meadow plump arkbirds rookery survivor chess"
).split()
READ_CACHE = """
async () => {
  const name = (await caches.keys()).find(n => n.startsWith("qingyi-arcade-"));
  if (!name) throw Error("Offline cache missing");
  const store = await caches.open(name);
  const records = (await store.keys()).map(async request => {
    const file = await store.match(request);
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    const relative = new URL(request.url).pathname.slice(location.pathname.length);
    return [decodeURIComponent(relative), Array.from(new Uint8Array(digest))
      .map(n => n.toString(16).padStart(2, "0")).join("")];
  });
  return Object.fromEntries(await Promise.all(records));
}
"""


def centre(locator, x=0.5, y=0.5):
    box = locator.bounding_box()
    if not box:
        raise AssertionError(f"Invisible touch target {locator}")
    return (box["x"] + x * box["width"], box["y"] + y * box["height"])


def drag(page, start, end):
    session = page.context.new_cdp_session(page)
    try:
        for step in range(13):
            x, y = (a + (b - a) * step / 12 for a, b in zip(start, end))
            session.send("Input.dispatchTouchEvent", {
                "type": "touchStart" if not step else "touchMove", "touchPoints": [{"x": x, "y": y}],
            })
            page.wait_for_timeout(12)
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    finally:
        session.detach()
    # Finish the native touch sequence before sending another gesture through Playwright.
    page.wait_for_function("() => !document.querySelector('.deploy-ghost')")
    page.wait_for_timeout(160)


def check_touch(page, game):
    """Exercise the packaged UI, including touch capture, not a development demo route."""
    def named(name):
        return page.get_by_role("button", name=name, exact=True)

    def pick_last():
        nav = page.locator(".roster-paper nav button")
        assert nav.count() == 6
        nav.last.tap()
        assert page.locator(".roster-flock button").count() == 12
        page.locator(".roster-flock button").last.tap()
        page.locator(".roster-paper footer button").tap()

    if game == "lobby":
        assert page.locator(".home-group").count() == 6
        assert all(group.locator(".cover-play").count() == 4 for group in page.locator(".home-group").all())
        page.locator(".home-quick button").nth(1).tap()
        assert page.locator(".club-daily article").count() == 4
        named("勋章墙").tap()
        assert page.locator(".medal-wall button").count() == 36
        named("关闭").tap()
    elif game == "blaster":
        named("选择僚鸟").tap()
        pick_last()
        named("互换位置").tap()
        assert "鹌鹑" in named("选择领队").inner_text()
        page.locator(".sky-start").tap()
        page.wait_for_selector(".sky-wings")
    elif game == "flap":
        page.locator(".flap-select").tap()
        pick_last()
        assert "鹌鹑" in page.locator(".flap-select").inner_text()
        page.touchscreen.tap(*centre(page.locator(".action-input canvas")))
        page.wait_for_selector(".flap-select", state="detached")
    elif game == "squad":
        page.locator(".sq-add-captain").first.tap()
        pick_last()
        assert "鹌鹑" in page.locator(".sq-companions [aria-pressed=true]").inner_text()
    elif game == "survivor":
        page.locator(".sv-captain").tap()
        pick_last()
        assert "鹌鹑" in page.locator(".sv-captain").inner_text()
    elif game == "chess":
        named("开始对局").tap()
        for square in ("e2", "e4"):
            page.locator(f'[data-square="{square}"]').tap()
        page.wait_for_function("document.querySelector('.ch-history')?.innerText.includes('e4')")
    elif game == "rookery":
        page.locator(".rk-deck .rk-offer").first.locator("button").first.tap()
        page.locator(".rk-roll button").first.tap()
        page.locator(".rk-roll button").last.tap()
        page.locator(".rk-go").tap()
        page.locator(".rk-tally .plan-pause").tap()
        assert page.locator(".rk-shell").get_attribute("data-pause") == "true"
    elif game in {"arkbirds", "meadow"}:
        ark = game == "arkbirds"
        canvas = page.locator("canvas")
        a = centre(canvas, .55, .25) if ark else centre(canvas, .276, .302)
        b = centre(canvas, .45, .75) if ark else centre(canvas, .503, .703)
        key = f"yuqu.{game}.run.v1"

        def state():
            page.wait_for_function("k=>!!localStorage.getItem(k)", arg=key)
            return page.evaluate("k=>JSON.parse(localStorage.getItem(k)).state", key)

        # A swipe off a tactical button must cancel. Some Chromium builds also omit the
        # compatibility click immediately after a drag. Exercise that path on meadow.
        drag(page, centre(named("开始战斗")), a)
        assert named("开始战斗").is_visible()
        drag(page, centre(page.locator(".field-hand button").first), a)
        if ark:
            named("朝右").tap()
            page.wait_for_selector('.ark-mini-row [aria-label="朝右"][aria-pressed="true"]',timeout=1500)
            named("远距").tap()
            page.wait_for_function("() => document.querySelector('.ark-mini-row[aria-label=射程] [aria-pressed=true]')?.textContent === '远距'",timeout=1500)
            page.locator(".ark-confirm").tap()
        before = state()
        if ark:
            assert before['ops'][0]['dir'] == 0 and before['ops'][0]['rangeMode'] == 'reach', before['ops']
        if not ark:
            page.evaluate("""() => {
              const block = e => { if (e.detail) e.stopImmediatePropagation() }
              window.stopSuppression = () => document.removeEventListener('click', block, true)
              document.addEventListener('click', block, true)
            }""")
        named("开始战斗").tap()
        named("战术暂停").wait_for(state="visible")
        if not ark:
            page.evaluate("() => window.stopSuppression()")
        # The running clock must have advanced in a real checkpoint, including on a slow CPU.
        page.wait_for_function("k => JSON.parse(localStorage.getItem(k))?.state?.elapsed > 0.35", arg=key)
        named("战术暂停").tap()
        named("继续战斗").wait_for(state="visible")
        drag(page, a, b)
        after = state()
        field = "ops" if ark else "plants"
        unit = after[field][0]
        assert unit["uid"] == before[field][0]["uid"]
        assert (unit["col"], unit["row"]) == (4, 4 if ark else 3)
        if ark:
            assert unit["dir"] == 0 and unit["rangeMode"] == "reach", unit
        page.wait_for_timeout(240)
        assert state()["elapsed"] == after["elapsed"]
        named("继续战斗").press("Enter")
        named("战术暂停").click()
        assert named("继续战斗").is_visible()


def check(base: str, captures: Path | None, touch: bool = False) -> None:
    root = ROOT / "dist"
    expected = {
        p.relative_to(root).as_posix(): sha256(p.read_bytes()).hexdigest()
        for p in root.rglob("*") if p.is_file() and p.name != "sw.js"
    }
    if "index.html" not in expected:
        raise SystemExit("Run npm run build first.")
    if captures is not None:
        captures.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(
            viewport={"width": 844, "height": 390}, device_scale_factor=1.5,
            is_mobile=True, has_touch=True, service_workers="allow",
        )
        page = context.new_page()
        page.set_default_timeout(20000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("requestfailed", lambda request: errors.append((request.url, request.failure)))
        page.on("response", lambda response: errors.append((response.url, response.status))
                if response.status >= 400 else None)
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.goto(base)
        page.wait_for_selector(".app-shell[data-game=lobby]")
        page.wait_for_function("navigator.serviceWorker.controller != null", timeout=60000)
        actual = page.evaluate(READ_CACHE)
        if actual != expected:
            diff = sorted(k for k in actual.keys() | expected.keys() if actual.get(k) != expected.get(k))
            raise SystemExit(f"Offline cache does not match local dist/ at {diff}")
        print(f"All {len(actual)} offline resources checked.")
        context.set_offline(True)
        for game in GAMES:
            width, height = (390, 844) if game in {"squad", "survivor"} else (844, 390)
            page.set_viewport_size({"width": width, "height": height})
            response = page.goto(base + "?demo=" + game)
            if not response.from_service_worker or page.evaluate("navigator.onLine"):
                raise RuntimeError(f"Expected an offline navigation for {game}")
            page.wait_for_selector(".bird-opening", state="hidden")
            if game != "lobby" and page.locator(".app-shell").get_attribute("data-game") == "lobby":
                card = page.locator(f".cover-play[data-game={game}]")
                card.scroll_into_view_if_needed()
                card.tap()
            page.wait_for_selector(f".app-shell[data-game={game}]")
            page.wait_for_selector(".bird-opening", state="hidden")
            if game == "lobby":
                if page.locator(".cover-play").count() != len(GAMES) - 1 or "羽趣乐园" not in page.title():
                    raise RuntimeError("Unexpected game count or platform name")
                page.get_by_role("button", name="战绩", exact=True).tap()
                page.wait_for_selector(".streak-row")
                ids = page.locator(".streak-row").evaluate_all("rows => rows.map(row => row.dataset.game)")
                if sorted(ids) != sorted(GAMES[1:]):
                    raise RuntimeError("The streak table must have one row for each game")
                page.get_by_role("button", name="完成", exact=True).tap()
            elif game == "squad":
                page.wait_for_selector(".sq-launch:enabled")
            elif game == "survivor":
                page.wait_for_selector(".sv-launch:enabled")
            elif game == "rookery":
                page.wait_for_selector(".rk-slot")
            elif game == "chess":
                page.wait_for_selector(".ch-board button")
            elif game == "blaster":
                page.wait_for_selector(".sky-start:enabled")
            elif game == "redfive":
                page.wait_for_selector(".rf-hand button")
                # Stop at the first interactive decision rather than photographing a partial deal.
                page.wait_for_selector(
                    ".rf-table:is([data-stage=bid],[data-stage=play],[data-stage=bury])[data-turn='0'], "
                    ".rf-table[data-stage=redeal]"
                )
                if page.locator(".rf-hand button").count() != sum(
                    int(n) for n in page.locator(".rf-tab small").all_inner_texts()
                ):
                    raise RuntimeError("Cards missing from suit groups")
            elif game in {"flap", "slice", "tower"}:
                page.wait_for_selector(".action-keyboard:enabled", state="attached")
            elif game == "watch":
                page.wait_for_selector(".wt-species")
            page.wait_for_selector(".app-shell button", state="attached")
            page.wait_for_function("[...document.images].every(img => img.complete)")
            page.wait_for_timeout(860 if captures else 270)
            if page.evaluate("[...document.images].some(img => !img.naturalWidth)"):
                raise RuntimeError(f"Undecoded images in {game}")
            if page.locator(".portrait-overlay").count():
                raise RuntimeError(f"Unexpected rotation prompt in {game}")
            if captures:
                page.screenshot(path=captures / (game + ".png"))
            if touch:
                check_touch(page, game)
            print("OK", game, flush=True)
        for retired in ["dressup", "bricks"]:
            page.goto(base + "?demo=" + retired)
            page.wait_for_selector(".app-shell[data-game=lobby]")
        if errors:
            raise RuntimeError(errors)
        browser.close()


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:5318/")
    parser.add_argument("--captures", type=Path)
    parser.add_argument('--touch', action='store_true', help='Exercise offline gestures and self-picked rosters')
    options = parser.parse_args()
    check(options.base.rstrip("/") + "/", options.captures, options.touch)
