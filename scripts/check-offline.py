"""Verify a production build in a fresh offline Chrome session, using Playwright."""

from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GAMES = (
    "lobby doudizhu redfive mahjong uno xiangqi ranger spider match3 lianliankan trio "
    "ludo monopoly watch squad flap blaster slice tower meadow plump arkbirds"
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


def check(base: str, captures: Path | None) -> None:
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
        page.wait_for_function("navigator.serviceWorker.controller != null")
        actual = page.evaluate(READ_CACHE)
        if actual != expected:
            diff = sorted(k for k in actual.keys() | expected.keys() if actual.get(k) != expected.get(k))
            raise SystemExit(f"Offline cache does not match local dist/ at {diff}")
        print(f"All {len(actual)} offline resources checked.")
        context.set_offline(True)
        for game in GAMES:
            width, height = (390, 844) if game == "squad" else (844, 390)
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
                if page.locator(".cover-play").count() != 21 or "羽趣乐园" not in page.title():
                    raise RuntimeError("Unexpected game count or platform name")
                page.get_by_role("button", name="战绩", exact=True).tap()
                page.wait_for_selector(".streak-row")
                ids = page.locator(".streak-row").evaluate_all("rows => rows.map(row => row.dataset.game)")
                if sorted(ids) != sorted(GAMES[1:]):
                    raise RuntimeError("The streak table must have one row for each game")
                page.get_by_role("button", name="完成", exact=True).tap()
            elif game == "squad":
                page.wait_for_selector(".sq-launch:enabled")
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
    options = parser.parse_args()
    check(options.base.rstrip("/") + "/", options.captures)
