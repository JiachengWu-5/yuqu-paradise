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

    def restart(confirm="确认重开"):
        named("重开").tap()
        named(confirm).wait_for()
        page.keyboard.press("Escape")
        named(confirm).wait_for(state="hidden")
        named("重开").tap()
        named(confirm).tap()
        named(confirm).wait_for(state="hidden")

    if game == "lobby":
        assert page.locator(".home-group").count() == 6
        assert all(group.locator(".cover-play").count() == 4 for group in page.locator(".home-group").all())
        page.set_viewport_size({"width": 568, "height": 320})
        for index, title in enumerate(("常玩", "每日挑战", "残局练习", "勋章墙")):
            button = page.locator(".home-quick button").nth(index)
            box = button.bounding_box()
            assert 0 <= box["x"] <= 568 - box["width"] and box["width"] >= 40
            button.tap()
            panel = page.get_by_role("dialog", name="护鸟手册")
            panel.wait_for()
            assert title in panel.inner_text()
            named("关闭").tap()
        page.set_viewport_size({"width": 844, "height": 390})
        page.locator(".home-quick button").nth(1).tap()
        page.wait_for_selector(".club-daily article")
        assert page.locator(".club-daily article").count() == 4
        named("勋章墙").tap()
        assert page.locator(".medal-wall button").count() == 36
        named("关闭").tap()
    elif game == "redfive":
        # Resume the final trick saved on 3.6.1, then verify the *next* deal.
        named("大厅").tap()
        page.wait_for_selector(".app-shell[data-game=lobby]")
        book = (ROOT / "tests/fixtures/redfive-361-last-trick.json").read_text(encoding="utf8")
        page.evaluate("raw => localStorage.setItem('yuqu.redfive.v2', raw)", book)
        page.set_viewport_size({"width": 568, "height": 320})
        page.locator(".cover-play[data-game=redfive]").tap()
        named("继续牌局").wait_for()
        page.wait_for_selector(".bird-opening", state="hidden")
        # An implicit grid column can spill beyond the viewport even when
        # scrollWidth matches clientWidth. Check the actual last button too.
        for width, height in ((480, 270), (667, 375), (844, 479), (568, 320)):
            page.set_viewport_size({"width": width, "height": height})
            assert page.locator(".rf-bar").evaluate("""e => e.scrollWidth <= e.clientWidth &&
                e.querySelector('.rf-tools button:last-child').getBoundingClientRect().right <= innerWidth
            """), (width, height)
        named("计分与回看").tap()
        assert "守庄可升 3 级" in page.locator(".rf-piles").inner_text()
        named("关闭").tap()
        named("继续牌局").tap()
        result = page.locator(".rf-next").inner_text()
        assert "庄方捡 140 分，升 3 级" in result and "右家坐庄 · 打 9" in result
        named("下一局").tap()
        page.wait_for_selector(".rf-table[data-stage=deal], .rf-table[data-stage=bid]")
        next_deal = page.evaluate("JSON.parse(localStorage.getItem('yuqu.redfive.v2'))")
        assert next_deal["round"] == 10 and next_deal["starter"] == 3 and next_deal["levels"] == [6, 9]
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
        page.locator(".sv-starter").tap()
        assert page.locator(".sv-selector button").count() == 24
        named("道具").tap()
        assert page.locator(".sv-items > div").count() == 9
        named("武器").tap()
        named("哨巢").tap()
        assert page.locator(".sv-path").count() == 2
        assert page.locator(".sv-link").count() == 3
        named("用哨巢起手").tap()
        page.locator(".sv-launch").tap()
        page.wait_for_timeout(650)
        named("暂停").tap()
        page.wait_for_selector(".sv-rest")
        state = "JSON.parse(localStorage.getItem('yuqu.survivor.run.v1'))?.state"
        read = state + "?.time"
        page.wait_for_function(read + " > 0")
        elapsed = page.evaluate(read)
        page.locator(".sv-rest button", has_text="超武图谱").tap()
        page.locator(".sv-path", has_text="白鹭庇护").locator("button").tap()
        named("关闭").tap()
        assert page.locator(".sv-rest", has_text="追踪 · 白鹭庇护").count() == 1
        page.wait_for_function(state + "?.focus >= 0")
        tracked = page.evaluate(state + "?.focus")
        page.locator(".sv-rest button", has_text="返回营地").tap()
        page.locator(".sv-resume").tap()
        page.wait_for_selector(".sv-meter")
        assert page.evaluate(read) >= elapsed
        assert page.evaluate(state + "?.focus") == tracked
        restart()
        page.wait_for_selector(".sv-meter")
        assert "哨巢" in page.locator(".sv-equipment").inner_text()
        page.wait_for_function(state + "?.focus === -1")
    elif game == "chess":
        named("开始对局").tap()
        assert page.locator(".ch-board .ch-sculpture").count() == 32
        named("切换棋子样式").tap()
        assert page.locator(".ch-board .ch-sculpture").count() == 0
        named("切换棋子样式").tap()
        for square in ("e2", "e4"):
            page.locator(f'[data-square="{square}"]').tap()
        page.wait_for_function("document.querySelector('.ch-history')?.innerText.includes('e4')")
        named("重开对局").tap()
        page.locator(".ch-new").tap()
        assert "e4" not in page.locator(".ch-history").inner_text()
    elif game == "rookery":
        def read():
            return page.evaluate("JSON.parse(localStorage.getItem('yuqu.rookery.1'))")

        offers = page.locator(".rk-deck .rk-offer button")
        before = read()
        offers.first.tap()
        page.locator(".rk-purchase").wait_for()
        assert before == read(), "Inspecting the shop spent currency"
        named("盟约核心").tap()
        choices = page.locator(".rk-core-grid button")
        assert choices.count() == 6
        choices.nth(1).tap()
        assert before == read()
        page.locator(".rk-core-sheet footer button").tap()
        page.wait_for_function("JSON.parse(localStorage.getItem('yuqu.rookery.1')).gold === 7")
        state = read()
        assert state["slots"][state["core"]]["bird"] == 2
        offers.first.tap()
        page.locator(".rk-purchase").tap()
        assert read()["gold"] == 6
        assert page.locator(".rk-grid .rk-slot").count() == 21
        offers.first.tap()
        page.locator(".rk-purchase").tap()
        before = read()
        named("组阵与叠放").tap()
        named("排成人字阵").tap()
        named("叠放").tap()
        page.locator('[data-square-id="9"]').tap()
        page.locator('[data-square-id="3"]').tap()
        assert "双羽齐射" in page.locator(".rfm-role[data-role=stackCore]").inner_text()
        assert read() == before, "A preview changed the stored lineup"
        named("撤销").tap()
        named("应用布阵").tap()
        assert page.locator(".rk-grid .rk-slot[data-in-formation=true]").count() == 3
        page.locator(".rk-roll button").first.tap()
        page.locator(".rk-roll button").last.tap()
        page.locator(".rk-go:enabled").tap()
        page.wait_for_selector(".rk-live-core")
        named("自动释放核心技").tap()
        named("释放核心技").wait_for()
        page.wait_for_selector('.rk-rays[width]')
        page.locator(".rk-tally .plan-pause").tap()
        assert page.locator(".rk-shell").get_attribute("data-pause") == "true"
        restart()
        assert not any(read()["slots"]) and read()["gold"] == 8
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
        restart()
        assert named("开始战斗").is_visible()
        assert page.evaluate("k=>!JSON.parse(localStorage.getItem(k))?.state?.elapsed", key)
    elif game in {"doudizhu", "xiangqi", "uno", "spider", "lianliankan", "trio"}:
        restart()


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
        pending = set()
        page.on("request", lambda request: pending.add(request))
        page.on("requestfinished", lambda request: pending.discard(request))

        def failed(request):
            pending.discard(request)
            errors.append((page.url, request.url, request.failure))

        page.on("requestfailed", failed)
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
                # New birds can start loading an atlas during a tap. Allow the
                # browser to decode the result before navigating to another game.
                page.wait_for_timeout(160)
                for _ in range(50):
                    if not any(r.resource_type in {"image", "script", "stylesheet"} for r in pending):
                        break
                    page.wait_for_timeout(80)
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
