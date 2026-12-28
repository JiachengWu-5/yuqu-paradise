"""
Builds the 1920x1080 30fps H.264 + AAC promotional video for 《羽趣乐园 3.2》
using ONLY Python stdlib + FFmpeg (no numpy/PIL/cv2 required).
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys

ROOT = r"D:\doudizhu"
ART_DIR = os.path.join(ROOT, "public", "art")
AUDIO_DIR = os.path.join(ROOT, "public", "audio")
CALLS_DIR = os.path.join(ROOT, "public", "calls")
PREV_DIR = os.path.join(ROOT, "dist-apk", "previews32")
SCREENS_DIR = os.path.join(PREV_DIR, "screens")

VID_DIR = os.path.join(ROOT, "dist-video")
TMP_DIR = os.path.join(VID_DIR, "tmp_yuqu")
OUT_MP4 = os.path.join(VID_DIR, "yuqu-promo-3.2.mp4")

FFMPEG = r"D:\ffmpeg\ffmpeg-6.1.1-full_build\bin\ffmpeg.exe"
if not os.path.exists(FFMPEG):
    FFMPEG = shutil.which("ffmpeg") or "ffmpeg"

FFPROBE = r"D:\ffmpeg\ffmpeg-6.1.1-full_build\bin\ffprobe.exe"
if not os.path.exists(FFPROBE):
    FFPROBE = shutil.which("ffprobe") or "ffprobe"

FONT_BOLD = "C\\:/Windows/Fonts/msyhbd.ttc"
FONT_REG = "C\\:/Windows/Fonts/msyh.ttc"
FONT_KAITI = "C\\:/Windows/Fonts/STKAITI.TTF"

W, H, FPS = 1920, 1080, 30
XFADE = 0.55

SCENES = [
    {"id": "01_intro", "dur": 4.5, "xfade": "fade"},
    {"id": "02_lobby", "dur": 5.0, "xfade": "fade"},
    {"id": "03_squad", "dur": 5.2, "xfade": "smoothleft"},
    {"id": "04_ranger", "dur": 5.0, "xfade": "wipeleft"},
    {"id": "05_watch_guide", "dur": 5.4, "xfade": "smoothleft"},
    {"id": "06_board_cards", "dur": 5.6, "xfade": "slideleft"},
    {"id": "07_puzzle_casual", "dur": 5.6, "xfade": "wipeleft"},
    {"id": "08_arcade", "dur": 5.4, "xfade": "smoothleft"},
    {"id": "09_outro", "dur": 5.5, "xfade": "circleopen"},
]


def art(name: str) -> str:
    return os.path.join(ART_DIR, name)


def prev(name: str) -> str:
    return os.path.join(PREV_DIR, name)


def scr(name: str) -> str:
    return os.path.join(SCREENS_DIR, name)


def audio(name: str) -> str:
    return os.path.join(AUDIO_DIR, name)


def call(name: str) -> str:
    return os.path.join(CALLS_DIR, name)


def write_utf8_text(name: str, text: str) -> str:
    path = os.path.join(TMP_DIR, f"{name}.txt")
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    return path.replace("\\", "/").replace(":", "\\:")


def ease_y(fy: int, d0: float, travel: int = 38, span: float = 0.55) -> str:
    return f"{fy}+round({travel}*pow(1-min(max(t-{d0:.2f},0)/{span:.2f},1),3))"


def make_bg_filter(dur: float, sigma: float, brightness: float, sat: float, reverse: bool = False) -> str:
    if reverse:
        pan_x = f"(in_w-{W})*(1-t/{dur:.2f})"
    else:
        pan_x = f"(in_w-{W})*t/{dur:.2f}"
    # Scale tall enough so horizontal pan always has generous room (in_w >= 2160, in_h >= 1180)
    return (
        f"[0:v]scale='max(2240,iw*1180/ih)':'max(1180,ih*2240/iw)':flags=lanczos,"
        f"gblur=sigma={sigma},"
        f"eq=brightness={brightness}:saturation={sat},"
        f"crop={W}:{H}:x='{pan_x}':y='(in_h-{H})/2',"
        f"format=rgba[bg0]"
    )


def standard_header_footer(
    sid: str,
    title: str,
    sub: str,
    badge: str,
    alpha: str = "min(t/0.45,1)",
) -> str:
    tf = write_utf8_text(f"{sid}_title", title)
    sf = write_utf8_text(f"{sid}_sub", sub)
    bf = write_utf8_text(f"{sid}_badge", badge)
    return (
        f"drawbox=x=0:y=0:w={W}:h=180:color=#061d15@0.74:t=fill,"
        f"drawbox=x=0:y=958:w={W}:h=122:color=#061d15@0.74:t=fill,"
        f"drawbox=x={(W - 220) // 2}:y=154:w=220:h=3:color=#e8bf63@0.92:t=fill,"
        f"drawtext=fontfile='{FONT_BOLD}':textfile='{tf}':fontcolor=#fff2c2:fontsize=54:"
        f"x=(w-text_w)/2:y=32:shadowcolor=black@0.72:shadowx=2:shadowy=3:alpha='{alpha}',"
        f"drawtext=fontfile='{FONT_REG}':textfile='{sf}':fontcolor=#eef6f1:fontsize=27:"
        f"x=(w-text_w)/2:y=106:shadowcolor=black@0.65:shadowx=1:shadowy=2:alpha='{alpha}',"
        f"drawtext=fontfile='{FONT_KAITI}':textfile='{bf}':fontcolor=#fde68a:fontsize=32:"
        f"x=(w-text_w)/2:y=994:box=1:boxcolor=#0b2f22@0.90:boxborderw=14:alpha='{alpha}'"
    )


def framed_card(
    in_idx: int,
    label: str,
    w: int,
    h: int,
    pad_inner: int = 8,
    pad_gold: int = 3,
    inner_color: str = "#0c1f18",
    gold_color: str = "#e8bf63",
    pre_crop: str | None = None,
) -> str:
    crop_seg = f"{pre_crop}," if pre_crop else ""
    tot_in = pad_inner * 2
    tot_g = pad_gold * 2
    return (
        f"[{in_idx}:v]{crop_seg}scale={w}:{h}:flags=lanczos,"
        f"pad=iw+{tot_in}:ih+{tot_in}:{pad_inner}:{pad_inner}:color={inner_color},"
        f"pad=iw+{tot_g}:ih+{tot_g}:{pad_gold}:{pad_gold}:color={gold_color},"
        f"format=rgba[{label}]"
    )


def encode_scene(sid: str, dur: float, inputs: list[tuple[str, bool]], filter_complex: str, out_label: str = "outv") -> str:
    out_clip = os.path.join(TMP_DIR, f"{sid}.mp4")
    cmd = [FFMPEG, "-y"]
    for path, is_img in inputs:
        if is_img:
            cmd.extend(["-loop", "1", "-t", f"{dur:.2f}", "-framerate", str(FPS), "-i", path])
        else:
            cmd.extend(["-i", path])
    cmd.extend([
        "-filter_complex", filter_complex,
        "-map", f"[{out_label}]",
        "-r", str(FPS),
        "-t", f"{dur:.2f}",
        "-video_track_timescale", "15360",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "19",
        "-pix_fmt", "yuv420p",
        out_clip,
    ])
    run_cmd(cmd, f"scene {sid}")
    return out_clip


def run_cmd(cmd: list[str], label: str) -> str:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg failed on {label} ({res.returncode}):\n{res.stderr[-2500:]}")
    return res.stderr


def build_01_intro(dur: float) -> str:
    sid = "01_intro"
    tf = write_utf8_text(f"{sid}_title", "羽趣乐园 3.2")
    sf1 = write_utf8_text(f"{sid}_sub1", "18 款爱鸟护鸟主题离线小游戏馆")
    sf2 = write_utf8_text(f"{sid}_sub2", "棋牌 · 益智 · 休闲 · 街机  |  72种鸟友图鉴  |  62段实录鸟鸣")
    bf = write_utf8_text(f"{sid}_badge", "零广告 · 零流量 · 20MB 装进全生态")

    alpha = "min(t/0.55,1)"
    fc = ";".join([
        make_bg_filter(dur, sigma=1.5, brightness=-0.16, sat=1.15, reverse=False),
        "[bg0]drawbox=x=0:y=0:w=1920:h=1080:color=#04150f@0.38:t=fill[bg]",
        framed_card(1, "mascot", 280, 280, pad_inner=10, pad_gold=4, inner_color="#0d261d", gold_color="#f0c869"),
        f"[bg][mascot]overlay=x=806:y='{ease_y(118, 0.05, 34, 0.65)}':format=auto[c1]",
        (
            f"[c1]drawbox=x=810:y=572:w=300:h=4:color=#f0c869@0.95:t=fill,"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{tf}':fontcolor=#fff4cc:fontsize=92:"
            f"x=(w-text_w)/2:y=452:shadowcolor=black@0.75:shadowx=3:shadowy=4:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{sf1}':fontcolor=#f8fafc:fontsize=40:"
            f"x=(w-text_w)/2:y=604:shadowcolor=black@0.72:shadowx=2:shadowy=3:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_REG}':textfile='{sf2}':fontcolor=#d9f99d:fontsize=29:"
            f"x=(w-text_w)/2:y=680:shadowcolor=black@0.72:shadowx=1:shadowy=2:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_KAITI}':textfile='{bf}':fontcolor=#fde68a:fontsize=34:"
            f"x=(w-text_w)/2:y=812:box=1:boxcolor=#0a2c20@0.88:boxborderw=16:alpha='{alpha}',"
            f"fade=t=in:st=0:d=0.45,format=yuv420p[outv]"
        ),
    ])
    return encode_scene(sid, dur, [(art("lotus.webp"), True), (art("mascot.webp"), True)], fc)


def build_02_lobby(dur: float) -> str:
    sid = "02_lobby"
    fc = ";".join([
        make_bg_filter(dur, sigma=10, brightness=-0.16, sat=1.15, reverse=True),
        framed_card(1, "card", 1380, 675, pad_inner=8, pad_gold=3, pre_crop="crop=2208:1080:132:0"),
        f"[bg0][card]overlay=x=259:y='{ease_y(214, 0.05)}':format=auto[c1]",
        f"[c1]{standard_header_footer(sid, '手绘自然大厅 · 18 款主题小游戏', '四大分区随心切换 · 单项连胜徽章 · 战绩与鸟友图鉴实时同步', '01 / 全新主题馆 · 四大分区一屏直达')},format=yuv420p[outv]",
    ])
    return encode_scene(sid, dur, [(art("dusk.webp"), True), (scr("lobby-01.png"), True)], fc)


def build_03_squad(dur: float) -> str:
    sid = "03_squad"
    l1 = write_utf8_text(f"{sid}_l1", "编队整备 · 武器与信物")
    l2 = write_utf8_text(f"{sid}_l2", "实机激战 · 开笼放飞")
    l3 = write_utf8_text(f"{sid}_l3", "肉鸽选门 · 领航鸟觉醒")
    alpha = "min(max(t-0.18,0)/0.45,1)"

    fc = ";".join([
        make_bg_filter(dur, sigma=10, brightness=-0.16, sat=1.15, reverse=False),
        framed_card(1, "p1", 316, 684, pad_inner=8, pad_gold=3),
        framed_card(2, "p2", 316, 684, pad_inner=8, pad_gold=5, gold_color="#f5cb66"),
        framed_card(3, "p3", 316, 684, pad_inner=8, pad_gold=3),
        f"[bg0][p1]overlay=x=342:y='{ease_y(212, 0.05, 42)}':format=auto[c1]",
        f"[c1][p3]overlay=x=1240:y='{ease_y(212, 0.28, 42)}':format=auto[c2]",
        f"[c2][p2]overlay=x=789:y='{ease_y(194, 0.16, 48)}':format=auto[c3]",
        (
            f"[c3]{standard_header_footer(sid, '竖屏动作肉鸽 · 护羽行动', '4 大章节 48 道关卡门 · 72 枚鸟类信物 · 放飞受困飞鸟齐射突围', '02 / 招牌新作 · 单手竖屏爽快救援')},"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{l1}':fontcolor=#fde68a:fontsize=21:"
            f"x=511-text_w/2:y=876:box=1:boxcolor=#071d15@0.88:boxborderw=8:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{l2}':fontcolor=#fff4cc:fontsize=22:"
            f"x=960-text_w/2:y=860:box=1:boxcolor=#071d15@0.90:boxborderw=8:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{l3}':fontcolor=#fde68a:fontsize=21:"
            f"x=1409-text_w/2:y=876:box=1:boxcolor=#071d15@0.88:boxborderw=8:alpha='{alpha}',"
            f"format=yuv420p[outv]"
        ),
    ])
    return encode_scene(
        sid, dur,
        [(art("lotus.webp"), True), (prev("squad.png"), True), (scr("squad-05.png"), True), (scr("squad-08.png"), True)],
        fc,
    )


def build_dual_scene(
    sid: str,
    dur: float,
    bg_path: str,
    reverse: bool,
    left_path: str,
    right_path: str,
    title: str,
    sub: str,
    badge: str,
    left_cap: str,
    right_cap: str,
) -> str:
    cl = write_utf8_text(f"{sid}_capl", left_cap)
    cr = write_utf8_text(f"{sid}_capr", right_cap)
    alpha = "min(max(t-0.18,0)/0.45,1)"
    fc = ";".join([
        make_bg_filter(dur, sigma=10, brightness=-0.16, sat=1.15, reverse=reverse),
        framed_card(1, "left", 816, 377, pad_inner=8, pad_gold=3),
        framed_card(2, "right", 816, 377, pad_inner=8, pad_gold=3),
        f"[bg0][left]overlay=x=96:y='{ease_y(296, 0.05)}':format=auto[c1]",
        f"[c1][right]overlay=x=986:y='{ease_y(296, 0.22)}':format=auto[c2]",
        (
            f"[c2]{standard_header_footer(sid, title, sub, badge)},"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{cl}':fontcolor=#fde68a:fontsize=25:"
            f"x=515-text_w/2:y=734:box=1:boxcolor=#071f17@0.88:boxborderw=11:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{cr}':fontcolor=#fde68a:fontsize=25:"
            f"x=1405-text_w/2:y=734:box=1:boxcolor=#071f17@0.88:boxborderw=11:alpha='{alpha}',"
            f"format=yuv420p[outv]"
        ),
    ])
    return encode_scene(sid, dur, [(bg_path, True), (left_path, True), (right_path, True)], fc)


def build_grid_scene(
    sid: str,
    dur: float,
    bg_path: str,
    reverse: bool,
    items: list[tuple[str, str]],
    title: str,
    sub: str,
    badge: str,
) -> str:
    # 2x2 grid: each screenshot 756x349 + 12 inner (6 each side) + 6 gold (3 each side) = 774x367
    coords = [(166, 198, 0.04), (980, 198, 0.14), (166, 578, 0.24), (980, 578, 0.34)]
    alpha = "min(max(t-0.25,0)/0.45,1)"
    parts = [make_bg_filter(dur, sigma=10, brightness=-0.16, sat=1.15, reverse=reverse)]
    prev_lbl = "bg0"
    tag_draws = []
    for i, ((img_path, tag), (fx, fy, d0)) in enumerate(zip(items, coords)):
        clbl = f"g{i}"
        nlbl = f"c{i}"
        parts.append(framed_card(i + 1, clbl, 756, 349, pad_inner=6, pad_gold=3))
        parts.append(f"[{prev_lbl}][{clbl}]overlay=x={fx}:y='{ease_y(fy, d0, 30)}':format=auto[{nlbl}]")
        prev_lbl = nlbl
        tf = write_utf8_text(f"{sid}_tag{i}", tag)
        tag_draws.append(
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{tf}':fontcolor=#fff4cc:fontsize=22:"
            f"x={fx + 22}:y={fy + 314}:box=1:boxcolor=#061e16@0.90:boxborderw=8:alpha='{alpha}'"
        )
    parts.append(
        f"[{prev_lbl}]{standard_header_footer(sid, title, sub, badge)},{','.join(tag_draws)},format=yuv420p[outv]"
    )
    inputs = [(bg_path, True)] + [(p, True) for p, _ in items]
    return encode_scene(sid, dur, inputs, ";".join(parts))


def build_08_arcade(dur: float) -> str:
    sid = "08_arcade"
    t0 = write_utf8_text(f"{sid}_t0", "八哥突围 · 9 波星际救援弹幕")
    t1 = write_utf8_text(f"{sid}_t1", "扑扑飞鸟")
    t2 = write_utf8_text(f"{sid}_t2", "护鸟食堂")
    t3 = write_utf8_text(f"{sid}_t3", "鸟屋叠叠乐")
    alpha = "min(max(t-0.25,0)/0.45,1)"

    fc = ";".join([
        make_bg_filter(dur, sigma=8, brightness=-0.16, sat=1.18, reverse=True),
        framed_card(1, "hero", 1120, 518, pad_inner=8, pad_gold=3),
        framed_card(2, "s1", 490, 227, pad_inner=5, pad_gold=3),
        framed_card(3, "s2", 490, 227, pad_inner=5, pad_gold=3),
        framed_card(4, "s3", 490, 227, pad_inner=5, pad_gold=3),
        f"[bg0][hero]overlay=x=96:y='{ease_y(282, 0.06, 36)}':format=auto[c1]",
        f"[c1][s1]overlay=x=1306:y='{ease_y(194, 0.16, 28)}':format=auto[c2]",
        f"[c2][s2]overlay=x=1306:y='{ease_y(449, 0.26, 28)}':format=auto[c3]",
        f"[c3][s3]overlay=x=1306:y='{ease_y(704, 0.36, 28)}':format=auto[c4]",
        (
            f"[c4]{standard_header_footer(sid, '极速街机挑战 · 爽快连击', '八哥突围星港激光战 · 扑扑飞鸟穿网 · 护鸟食堂切果 · 鸟屋叠叠乐', '07 / 街机专区 · 随时随地来一局高分冲榜')},"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{t0}':fontcolor=#fff4cc:fontsize=25:"
            f"x=124:y=766:box=1:boxcolor=#061e16@0.90:boxborderw=10:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{t1}':fontcolor=#fff4cc:fontsize=21:"
            f"x=1326:y=390:box=1:boxcolor=#061e16@0.90:boxborderw=7:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{t2}':fontcolor=#fff4cc:fontsize=21:"
            f"x=1326:y=645:box=1:boxcolor=#061e16@0.90:boxborderw=7:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{t3}':fontcolor=#fff4cc:fontsize=21:"
            f"x=1326:y=900:box=1:boxcolor=#061e16@0.90:boxborderw=7:alpha='{alpha}',"
            f"format=yuv420p[outv]"
        ),
    ])
    return encode_scene(
        sid, dur,
        [(art("orbit.webp"), True), (scr("blaster-03.png"), True), (prev("flap.png"), True), (prev("slice.png"), True), (prev("tower.png"), True)],
        fc,
    )


def build_09_outro(dur: float) -> str:
    sid = "09_outro"
    tg1 = write_utf8_text(f"{sid}_tg1", "16 条护鸟小贴士 · 科普相伴")
    tg2 = write_utf8_text(f"{sid}_tg2", "我的战绩 · 单项连胜统计")
    title = write_utf8_text(f"{sid}_title", "羽趣乐园 3.2 · 与飞鸟同行")
    l1 = write_utf8_text(f"{sid}_l1", "18 款离线小游戏 · 72 种飞鸟图鉴 · 62 段真实鸟鸣 · 原创配乐")
    l2 = write_utf8_text(f"{sid}_l2", "纯本地运行 · 零广告 · 零联网 · 仅 20MB 畅玩全生态")
    cta = write_utf8_text(f"{sid}_cta", "Android APK (20MB) · iPhone / Mac 离线即玩")
    alpha = "min(max(t-0.12,0)/0.5,1)"

    fc = ";".join([
        make_bg_filter(dur, sigma=5, brightness=-0.18, sat=1.12, reverse=False),
        "[bg0]drawbox=x=0:y=0:w=1920:h=1080:color=#04150f@0.42:t=fill[bg]",
        framed_card(1, "left", 760, 351, pad_inner=7, pad_gold=3),
        framed_card(2, "right", 760, 351, pad_inner=7, pad_gold=3, pre_crop="crop=2208:1020:132:30"),
        f"[bg][left]overlay=x=148:y='{ease_y(84, 0.06, 30)}':format=auto[c1]",
        f"[c1][right]overlay=x=992:y='{ease_y(84, 0.18, 30)}':format=auto[c2]",
        (
            f"[c2]"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{tg1}':fontcolor=#fde68a:fontsize=23:"
            f"x=538-text_w/2:y=476:box=1:boxcolor=#061e16@0.90:boxborderw=9:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{tg2}':fontcolor=#fde68a:fontsize=23:"
            f"x=1382-text_w/2:y=476:box=1:boxcolor=#061e16@0.90:boxborderw=9:alpha='{alpha}',"
            f"drawbox=x=240:y=530:w=1440:h=446:color=#051b13@0.82:t=fill,"
            f"drawbox=x=240:y=530:w=1440:h=3:color=#f0c869@0.90:t=fill,"
            f"drawbox=x=240:y=973:w=1440:h=3:color=#f0c869@0.90:t=fill,"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{title}':fontcolor=#fff4cc:fontsize=70:"
            f"x=(w-text_w)/2:y=568:shadowcolor=black@0.75:shadowx=2:shadowy=3:alpha='{alpha}',"
            f"drawbox=x=810:y=666:w=300:h=4:color=#f0c869@0.95:t=fill,"
            f"drawtext=fontfile='{FONT_BOLD}':textfile='{l1}':fontcolor=#f8fafc:fontsize=31:"
            f"x=(w-text_w)/2:y=698:shadowcolor=black@0.7:shadowx=1:shadowy=2:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_REG}':textfile='{l2}':fontcolor=#bbf7d0:fontsize=27:"
            f"x=(w-text_w)/2:y=760:shadowcolor=black@0.65:shadowx=1:shadowy=2:alpha='{alpha}',"
            f"drawtext=fontfile='{FONT_KAITI}':textfile='{cta}':fontcolor=#fde68a:fontsize=36:"
            f"x=(w-text_w)/2:y=848:box=1:boxcolor=#0b3526@0.92:boxborderw=16:alpha='{alpha}',"
            f"fade=t=out:st={dur - 0.75:.2f}:d=0.75,format=yuv420p[outv]"
        ),
    ])
    return encode_scene(
        sid, dur,
        [(art("dusk.webp"), True), (scr("guide-04.png"), True), (scr("lobby-02.png"), True)],
        fc,
    )


def main() -> None:
    os.makedirs(TMP_DIR, exist_ok=True)
    # Validate all required media inputs exist before starting
    required = [
        art("lotus.webp"), art("mascot.webp"), art("dusk.webp"), art("canopy.webp"),
        art("shore.webp"), art("tropical.webp"), art("garden.webp"), art("orbit.webp"),
        scr("lobby-01.png"), scr("lobby-02.png"),
        prev("squad.png"), scr("squad-05.png"), scr("squad-08.png"),
        scr("ranger-03.png"), scr("ranger-05.png"),
        prev("watch.png"), scr("guide-02.png"), scr("guide-04.png"),
        prev("doudizhu.png"), prev("redfive.png"), prev("mahjong.png"), prev("xiangqi.png"),
        prev("trio.png"), prev("monopoly.png"), prev("ludo.png"), prev("lianliankan.png"),
        scr("blaster-03.png"), prev("flap.png"), prev("slice.png"), prev("tower.png"),
        audio("marsh.mp3"), audio("flight.mp3"), audio("wings.mp3"),
        call("01.mp3"), call("03.mp3"),
    ]
    missing = [p for p in required if not os.path.exists(p)]
    if missing:
        print("MISSING INPUTS:\n" + "\n".join(missing), file=sys.stderr)
        sys.exit(1)

    print("Rendering 9 scenes at 1920x1080 @ 30fps...")
    clips = [
        build_01_intro(SCENES[0]["dur"]),
        build_02_lobby(SCENES[1]["dur"]),
        build_03_squad(SCENES[2]["dur"]),
        build_dual_scene(
            "04_ranger", SCENES[3]["dur"], art("canopy.webp"), True,
            scr("ranger-03.png"), scr("ranger-05.png"),
            "策略卡牌肉鸽 · 羽林远征",
            "6 位护鸟人 · 9 场递进关卡 · 出牌连携与遗物构筑守护栖息地",
            "03 / 深度构筑 · 每一局都是全新远征",
            "实战对决 · 81 种鸟牌 × 24 件遗物联动",
            "林间奇遇 · 6 位护鸟人多线剧情抉择",
        ),
        build_dual_scene(
            "05_watch_guide", SCENES[4]["dur"], art("shore.webp"), False,
            prev("watch.png"), scr("guide-02.png"),
            "观鸟摄影 × 72 种鸟友图鉴",
            "走进荷塘浅滩、翡翠雨林与金色旷野 · 收集百鸟档案聆听真实鸣唱",
            "04 / 自然科普 · 边玩边识中国百鸟",
            "林间快门 · 6 处观鸟地长按对焦拍百鸟",
            "鸟友图鉴 · 72 种中国飞鸟 + 62 段野外实录鸟鸣",
        ),
        build_grid_scene(
            "06_board_cards", SCENES[5]["dur"], art("tropical.webp"), True,
            [
                (prev("doudizhu.png"), "智斗鸟贼 · 斗地主"),
                (prev("redfive.png"), "四人红五 · 双副牌升级"),
                (prev("mahjong.png"), "经典麻将 · 五关互动教学"),
                (prev("xiangqi.png"), "中国象棋 · 六档大师 AI"),
            ],
            "经典棋牌全面焕新 · 离线智斗",
            "智斗鸟贼 · 四人红五 · 经典麻将 · 六档大师象棋 · 经典 UNO",
            "05 / 棋牌专区 · 新手/进阶/大师三档 AI 陪练",
        ),
        build_grid_scene(
            "07_puzzle_casual", SCENES[6]["dur"], art("garden.webp"), False,
            [
                (prev("trio.png"), "鸟了个鸟 · 活局保护三消"),
                (prev("monopoly.png"), "湿地大亨 · 生态修复大富翁"),
                (prev("ludo.png"), "候鸟飞行棋 · 迁徙竞速"),
                (prev("lianliankan.png"), "百鸟连连看 · 三种重力"),
            ],
            "益智消除 × 湿地休闲桌游",
            "鸟了个鸟 · 湿地大亨 · 候鸟飞行棋 · 百鸟连连看 · 翠鸟寻宝 · 蜘蛛纸牌",
            "06 / 益智 & 休闲 · 碎片时间轻松解压",
        ),
        build_08_arcade(SCENES[7]["dur"]),
        build_09_outro(SCENES[8]["dur"]),
    ]

    # Compute exact scene start times for synced audio cues & final composition
    t_scene = [0.0]
    for i in range(1, len(SCENES)):
        t_scene.append(t_scene[-1] + SCENES[i - 1]["dur"] - XFADE)
    total_dur = t_scene[-1] + SCENES[-1]["dur"]
    print(f"Scene start times: {[round(x, 2) for x in t_scene]} | Total: {total_dur:.2f}s")

    inputs: list[str] = []
    for c in clips:
        inputs.extend(["-i", c])

    a_base = len(clips)
    audio_files = [
        audio("marsh.mp3"),   # a_base + 0
        audio("flight.mp3"),  # a_base + 1
        call("01.mp3"),       # a_base + 2
        audio("wings.mp3"),   # a_base + 3
        call("03.mp3"),       # a_base + 4
        audio("wings.mp3"),   # a_base + 5
    ]
    for af in audio_files:
        inputs.extend(["-i", af])

    # Chain xfade transitions
    v_parts = []
    prev_v = "[0:v]"
    offset = 0.0
    for i in range(1, len(SCENES)):
        offset += SCENES[i - 1]["dur"] - XFADE
        next_v = f"[v{i}]" if i < len(SCENES) - 1 else "[finalv]"
        tr = SCENES[i]["xfade"]
        v_parts.append(f"{prev_v}[{i}:v]xfade=transition={tr}:duration={XFADE}:offset={offset:.3f}{next_v}")
        prev_v = next_v

    # Audio mix: marsh intro -> flight adventure + real bird calls & wing swoops
    sfx3_ms = int((t_scene[4] + 0.55) * 1000)
    sfx4_ms = int((t_scene[8] + 0.15) * 1000)
    a_parts = [
        f"[{a_base}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:10.4,asetpts=PTS-STARTPTS,volume=+6dB,afade=t=in:st=0:d=0.5[bed1]",
        f"[{a_base + 1}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:34.6,asetpts=PTS-STARTPTS,volume=+6dB[bed2]",
        f"[bed1][bed2]acrossfade=d=1.8:c1=tri:c2=tri,atrim=0:{total_dur:.2f},afade=t=out:st={total_dur - 2.2:.2f}:d=2.2[bgm]",
        f"[{a_base + 2}:a]aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:st=0:d=0.08,afade=t=out:st=2.10:d=0.3,volume=-4dB,adelay=450|450[sfx1]",
        f"[{a_base + 3}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=-2dB,adelay=3850|3850[sfx2]",
        f"[{a_base + 4}:a]aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:st=0:d=0.08,afade=t=out:st=2.10:d=0.3,volume=-3dB,adelay={sfx3_ms}|{sfx3_ms}[sfx3]",
        f"[{a_base + 5}:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=-3dB,adelay={sfx4_ms}|{sfx4_ms}[sfx4]",
        "[bgm][sfx1][sfx2][sfx3][sfx4]amix=inputs=5:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92:attack=5:release=50[finala]",
    ]

    filter_complex = ";".join(v_parts + a_parts)
    cmd = [
        FFMPEG, "-y",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[finalv]",
        "-map", "[finala]",
        "-t", f"{total_dur:.2f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "44100",
        "-movflags", "+faststart",
        OUT_MP4,
    ]
    print("Compositing final 1080p MP4 with xfade transitions & real bird soundtrack...")
    run_cmd(cmd, "final compose")

    size_mb = os.path.getsize(OUT_MP4) / (1024 * 1024)
    print(f"DONE: {OUT_MP4} ({size_mb:.2f} MB, {total_dur:.2f}s)")


if __name__ == "__main__":
    main()
