"""
Pure-stdlib + ffmpeg asset importer for the Dress-Up Studio game.
Reads D:\\nvzhuang (STRICTLY READ-ONLY), selects clean studio faces and tasteful
realistic/anime outfits, removes uniform light studio backgrounds via border BFS
flood-fill + smooth alpha feathering, and writes compact transparent WebP cutouts
into d:\\doudizhu\\public\\dressup\\ along with a typed TS catalog.
"""
import collections
import json
import os
import re
import subprocess
import sys

NVZ_ROOT = r"D:\nvzhuang"
FFMPEG = r"D:\ffmpeg\ffmpeg-6.1.1-full_build\bin\ffmpeg.exe"
OUT_ROOT = r"d:\doudizhu\public\dressup"
CATALOG_TS = r"d:\doudizhu\src\games\dressup\engine\catalog.ts"


def parse_js_array(path: str, var_name: str):
    txt = open(path, encoding="utf-8").read()
    m = re.search(rf"const\s+{var_name}\s*=\s*(\[.*\]);", txt, re.S)
    if not m:
        raise RuntimeError(f"Could not find {var_name} in {path}")
    return json.loads(m.group(1))


def decode_rgba(src_path: str, w: int, h: int) -> bytearray:
    cmd = [
        FFMPEG, "-v", "error", "-i", src_path,
        "-vf", f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=0xf0f0f0",
        "-f", "rawvideo", "-pix_fmt", "rgba", "-",
    ]
    raw = subprocess.check_output(cmd)
    expected = w * h * 4
    if len(raw) != expected:
        raise RuntimeError(f"Unexpected raw length {len(raw)} != {expected} for {src_path}")
    return bytearray(raw)


def encode_webp(rgba: bytearray, w: int, h: int, dst_path: str, quality: int = 80):
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    cmd = [
        FFMPEG, "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-i", "-",
        "-c:v", "libwebp", "-lossless", "0", "-quality", str(quality),
        dst_path,
    ]
    proc = subprocess.run(cmd, input=bytes(rgba), check=True)
    return proc.returncode


def check_clean_studio_corners(rgba: bytearray, w: int, h: int) -> tuple[bool, tuple[float, float, float], float]:
    pts = []
    for y in range(4, 18, 4):
        for x in list(range(4, 22, 4)) + list(range(w - 22, w - 4, 4)):
            i = (y * w + x) * 4
            pts.append((rgba[i], rgba[i + 1], rgba[i + 2]))
    r0 = sum(p[0] for p in pts) / len(pts)
    g0 = sum(p[1] for p in pts) / len(pts)
    b0 = sum(p[2] for p in pts) / len(pts)
    var = sum(abs(p[0] - r0) + abs(p[1] - g0) + abs(p[2] - b0) for p in pts) / len(pts)
    is_light = (r0 + g0 + b0) / 3.0 >= 168.0
    is_uniform = var <= 18.0
    return (is_light and is_uniform), (r0, g0, b0), var


def remove_bg_floodfill(
    rgba: bytearray,
    w: int,
    h: int,
    bg_rgb: tuple[float, float, float],
    tol: float = 34.0,
    soft_band: float = 18.0,
    bottom_fade_start: float | None = None,
):
    br, bg, bb = bg_rgb
    visited = bytearray(w * h)
    q = collections.deque()

    def color_dist(idx4: int) -> float:
        r, g, b = rgba[idx4], rgba[idx4 + 1], rgba[idx4 + 2]
        # Saturation penalty: studio backdrops are neutral gray/white; colored fabrics must NOT leak!
        sat = max(r, g, b) - min(r, g, b)
        dr = r - br
        dg = g - bg
        db = b - bb
        base = (dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) ** 0.5
        return base + sat * 1.4

    def seed(x: int, y: int):
        p = y * w + x
        if visited[p]:
            return
        d = color_dist(p * 4)
        if d <= tol + soft_band:
            visited[p] = 1
            q.append(p)

    # Seed from top, left, right edges (and bottom for outfits)
    for x in range(w):
        seed(x, 0)
        if bottom_fade_start is None:
            seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    # BFS flood fill through connected background pixels
    while q:
        p = q.popleft()
        idx4 = p * 4
        d = color_dist(idx4)
        if d <= tol:
            rgba[idx4 + 3] = 0
        else:
            # Soft feather edge
            alpha = int(max(0, min(255, ((d - tol) / soft_band) * 255)))
            if alpha < rgba[idx4 + 3]:
                rgba[idx4 + 3] = alpha

        # Only expand aggressively from clearly-background pixels to prevent leaking into bright garments
        if d <= tol + soft_band * 0.35:
            x = p % w
            y = p // w
            if x > 0 and not visited[p - 1]:
                nd = color_dist((p - 1) * 4)
                if nd <= tol + soft_band:
                    visited[p - 1] = 1
                    q.append(p - 1)
            if x + 1 < w and not visited[p + 1]:
                nd = color_dist((p + 1) * 4)
                if nd <= tol + soft_band:
                    visited[p + 1] = 1
                    q.append(p + 1)
            if y > 0 and not visited[p - w]:
                nd = color_dist((p - w) * 4)
                if nd <= tol + soft_band:
                    visited[p - w] = 1
                    q.append(p - w)
            if y + 1 < h and not visited[p + w]:
                nd = color_dist((p + w) * 4)
                if nd <= tol + soft_band:
                    visited[p + w] = 1
                    q.append(p + w)

    # Optional smooth bottom shoulder/neck fade for face cutouts
    if bottom_fade_start is not None:
        start_y = int(h * bottom_fade_start)
        for y in range(start_y, h):
            factor = max(0.0, 1.0 - (y - start_y) / max(1, h - start_y))
            factor = factor ** 1.35
            row_off = y * w * 4
            for x in range(w):
                a_idx = row_off + x * 4 + 3
                rgba[a_idx] = int(rgba[a_idx] * factor)

    # Slight 1-px alpha soften on exposed edges
    orig_a = rgba[3::4]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            p = y * w + x
            if orig_a[p] > 180:
                min_nb = min(orig_a[p - 1], orig_a[p + 1], orig_a[p - w], orig_a[p + w])
                if min_nb == 0:
                    rgba[p * 4 + 3] = int(orig_a[p] * 0.72)


SEASON_META = {
    "春": ("spring", "春日"),
    "夏": ("summer", "夏日"),
    "秋": ("autumn", "秋日"),
    "冬": ("winter", "冬日"),
    "パーティ": ("party", "派对"),
}

KEYWORD_ZH = {
    "dress": "连衣裙", "mini": "短款", "midi": "中长", "skirt": "半裙",
    "blouse": "衬衫", "knit": "针织", "cardigan": "开衫", "coat": "大衣",
    "jacket": "外套", "camisole": "吊带", "ribbon": "丝带", "floral": "碎花",
    "lace": "蕾丝", "velvet": "丝绒", "satin": "缎面", "denim": "牛仔",
    "white": "白", "ivory": "米白", "beige": "米色", "pink": "粉",
    "blue": "蓝", "green": "绿", "red": "红", "black": "黑",
    "brown": "棕", "yellow": "黄", "purple": "紫", "cream": "奶油",
    "boots": "长靴", "heels": "高跟", "sneakers": "球鞋", "sandals": "凉鞋",
    "trench": "风衣", "sweater": "毛衣", "pleated": "百褶", "chiffon": "雪纺",
}


def zh_label_from_keywords(season_zh: str, kw: str, idx: int) -> str:
    tokens = kw.lower().split()
    hits = []
    for t in tokens:
        if t in KEYWORD_ZH and KEYWORD_ZH[t] not in hits:
            hits.append(KEYWORD_ZH[t])
        if len(hits) >= 2:
            break
    core = "".join(hits) if hits else "时尚穿搭"
    return f"{season_zh}{core} #{idx}"


def main():
    os.makedirs(OUT_ROOT, exist_ok=True)
    os.makedirs(os.path.dirname(CATALOG_TS), exist_ok=True)

    portraits = parse_js_array(os.path.join(NVZ_ROOT, "data-portrait.js"), "D_PORTRAIT")
    real_data = parse_js_array(os.path.join(NVZ_ROOT, "data.js"), "D")
    anime_data = parse_js_array(os.path.join(NVZ_ROOT, "data-anime.js"), "D_ANIME")

    # 1. Select 16 cleanest frontal studio faces (4 per hair length)
    face_catalog = []
    hair_groups = ["短发", "中发", "中长发", "长发"]
    for h_zh in hair_groups:
        cands = [p for p in portraits if p.get("sec") == "face" and p.get("hairZh") == h_zh]
        picked = []
        for entry in cands:
            if len(picked) >= 4:
                break
            src = os.path.join(NVZ_ROOT, "assets", "portrait", "thumbs", f"{entry['id']}.webp")
            if not os.path.exists(src):
                continue
            rgba = decode_rgba(src, 320, 400)
            ok, bg_rgb, var = check_clean_studio_corners(rgba, 320, 400)
            if not ok:
                continue
            remove_bg_floodfill(rgba, 320, 400, bg_rgb, tol=22.0, soft_band=16.0, bottom_fade_start=0.78)
            dst = os.path.join(OUT_ROOT, "faces", f"{entry['id']}.webp")
            encode_webp(rgba, 320, 400, dst, quality=78)
            idx = len(picked) + 1
            style_hint = entry.get("styleZh") or f"{h_zh}女神"
            face_catalog.append({
                "id": entry["id"],
                "name": f"{h_zh}·{idx}号",
                "hair": h_zh,
                "style": style_hint[:14],
                "src": f"./dressup/faces/{entry['id']}.webp",
            })
            picked.append(entry["id"])
        print(f"Faces [{h_zh}]: {len(picked)} selected")

    # 2. Select 30 tasteful realistic outfits (6 each: 春/夏/秋/冬/パーティ)
    real_catalog = []
    for jp_cat, (season_id, season_zh) in SEASON_META.items():
        cands = [x for x in real_data if x.get("カテゴリ") == jp_cat]
        picked = 0
        for entry in cands:
            if picked >= 6:
                break
            oid = entry["id"]
            src = os.path.join(NVZ_ROOT, "assets", "thumbs", f"{oid}.webp")
            if not os.path.exists(src):
                continue
            rgba = decode_rgba(src, 320, 480)
            ok, bg_rgb, _ = check_clean_studio_corners(rgba, 320, 480)
            if not ok:
                # Fallback light gray studio default
                bg_rgb = (205.0, 205.0, 205.0)
            remove_bg_floodfill(rgba, 320, 480, bg_rgb, tol=14.0, soft_band=9.0)
            dst = os.path.join(OUT_ROOT, "real", f"{oid}.webp")
            encode_webp(rgba, 320, 480, dst, quality=76)
            picked += 1
            kw = entry.get("キーワード", "")
            real_catalog.append({
                "id": oid,
                "kind": "real",
                "season": season_id,
                "seasonZh": season_zh,
                "name": zh_label_from_keywords(season_zh, kw, picked),
                "tags": kw.lower().split()[:6],
                "src": f"./dressup/real/{oid}.webp",
            })
        print(f"Real outfits [{season_zh}]: {picked} selected")

    # 3. Select 20 tasteful anime outfits (4 each: 春/夏/秋/冬/パーティ)
    anime_catalog = []
    for jp_cat, (season_id, season_zh) in SEASON_META.items():
        cands = [x for x in anime_data if x.get("カテゴリ") == jp_cat]
        picked = 0
        for entry in cands:
            if picked >= 4:
                break
            oid = entry["id"]
            src = os.path.join(NVZ_ROOT, "assets", "anime", "thumbs", f"{oid}.webp")
            if not os.path.exists(src):
                continue
            rgba = decode_rgba(src, 320, 480)
            ok, bg_rgb, _ = check_clean_studio_corners(rgba, 320, 480)
            if not ok:
                bg_rgb = (186.0, 186.0, 186.0)
            remove_bg_floodfill(rgba, 320, 480, bg_rgb, tol=15.0, soft_band=9.0)
            dst = os.path.join(OUT_ROOT, "anime", f"{oid}.webp")
            encode_webp(rgba, 320, 480, dst, quality=76)
            picked += 1
            kw = entry.get("キーワード", "")
            anime_catalog.append({
                "id": f"A-{oid}",
                "kind": "anime",
                "season": season_id,
                "seasonZh": season_zh,
                "name": zh_label_from_keywords(f"动漫{season_zh}", kw, picked),
                "tags": kw.lower().split()[:6],
                "src": f"./dressup/anime/{oid}.webp",
            })
        print(f"Anime outfits [{season_zh}]: {picked} selected")

    # Compute total output size
    total_bytes = 0
    for root, _, files in os.walk(OUT_ROOT):
        for fn in files:
            total_bytes += os.path.getsize(os.path.join(root, fn))
    print(f"Total dressup assets size: {total_bytes / 1024:.1f} KB ({total_bytes / (1024*1024):.2f} MB)")

    ts_content = f"""// Auto-generated by scripts/import-dressup-assets.py from local D:\\nvzhuang (read-only)
export interface FaceItem {{
  id: string;
  name: string;
  hair: string;
  style: string;
  src: string;
}}

export interface OutfitItem {{
  id: string;
  kind: 'real' | 'anime';
  season: 'spring' | 'summer' | 'autumn' | 'winter' | 'party';
  seasonZh: string;
  name: string;
  tags: string[];
  src: string;
}}

export const DRESSUP_FACES: FaceItem[] = {json.dumps(face_catalog, ensure_ascii=False, indent=2)};

export const DRESSUP_OUTFITS: OutfitItem[] = {json.dumps(real_catalog + anime_catalog, ensure_ascii=False, indent=2)};
"""
    with open(CATALOG_TS, "w", encoding="utf-8") as f:
        f.write(ts_content)
    print(f"Wrote {CATALOG_TS}")


if __name__ == "__main__":
    main()
