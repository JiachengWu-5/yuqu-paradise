"""
Builds a polished 1920x1080 30fps H.264 promotional video for 轻弈棋牌 v1.3
using ONLY Python stdlib + FFmpeg (no numpy/PIL required).
"""
from __future__ import annotations

import array
import math
import os
import random
import subprocess
import wave

ROOT = r"D:\doudizhu"
VID_DIR = os.path.join(ROOT, "dist-video")
FRAMES_DIR = os.path.join(VID_DIR, "frames")
TMP_DIR = os.path.join(VID_DIR, "tmp")
FONT_BOLD = "C\\:/Windows/Fonts/msyhbd.ttc"
FONT_KAITI = "C\\:/Windows/Fonts/STKAITI.TTF"
OUT_MP4 = os.path.join(VID_DIR, "qingyi-promo.mp4")

W, H, FPS = 1920, 1080, 30
XFADE = 0.55

SCENES = [
    {
        "id": "01_intro",
        "dur": 4.2,
        "shot": "01_lobby.png",
        "title": "轻弈棋牌 v1.3",
        "sub": "四合一离线安卓棋牌大厅 · 4MB 畅玩无广告",
        "badge": "Android · 离线低功耗",
        "is_cover": True,
        "xfade": "fade",
    },
    {
        "id": "02_ddz",
        "dur": 4.6,
        "shot": "02_doudizhu.png",
        "title": "欢乐斗地主",
        "sub": "大牌面滑动连选 · 12大牌型 · 双轨积分 · 三档公平AI",
        "badge": "01 / 经典扑克",
        "is_cover": False,
        "xfade": "slideleft",
    },
    {
        "id": "03_mj",
        "dur": 5.0,
        "shot": "03_mahjong.png",
        "title": "经典大众麻将",
        "sub": "红木玉翠SVG牌面 · 5关互动教学 · AI实时陪练",
        "badge": "02 / 136张国粹",
        "is_cover": False,
        "xfade": "wipeleft",
    },
    {
        "id": "04_uno",
        "dur": 4.5,
        "shot": "04_uno.png",
        "title": "经典 UNO",
        "sub": "108张官方牌库 · +2/+4叠加罚摸 · 抓漏喊 UNO!",
        "badge": "03 / 欢乐聚会",
        "is_cover": False,
        "xfade": "smoothleft",
    },
    {
        "id": "05_xq",
        "dur": 4.8,
        "shot": "05_xiangqi.png",
        "title": "中国象棋",
        "sub": "楚河汉界木纹棋盘 · 全规则校验 · 实时步法推演",
        "badge": "04 / 智慧对弈",
        "is_cover": False,
        "xfade": "slideleft",
    },
    {
        "id": "06_outro",
        "dur": 4.8,
        "shot": "06_trainer.png",
        "title": "内置单机修改器 · 极致省电",
        "sub": "透视眼 · 定身术 · 强制点炮 · OLED纯黑护眼 · 四套主题BGM",
        "badge": "立即下载 APK 畅玩",
        "is_cover": True,
        "xfade": "circleopen",
    },
]


def midi_freq(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def synthesize_promo_bgm(wav_path: str, total_sec: float) -> None:
    """Synthesizes an upbeat stereo 44.1kHz Chinese pentatonic trailer soundtrack."""
    sr = 44100
    n_samples = int(sr * total_sec)
    left = [0.0] * n_samples
    right = [0.0] * n_samples

    def add_pluck(start_s: float, midi: int, dur_s: float, amp: float, pan: float, bright: float = 0.38):
        i0 = int(start_s * sr)
        dur = int(dur_s * sr)
        freq = midi_freq(midi)
        pl = math.cos((pan + 1.0) * math.pi / 4.0)
        pr = math.sin((pan + 1.0) * math.pi / 4.0)
        for i in range(dur):
            idx = i0 + i
            if idx >= n_samples:
                break
            t = i / sr
            att = min(1.0, i / (sr * 0.005))
            env = att * math.exp(-t * 5.2)
            val = (
                math.sin(2.0 * math.pi * freq * t)
                + bright * math.sin(4.0 * math.pi * freq * t) * math.exp(-t * 8.0)
                + bright * 0.4 * math.sin(6.0 * math.pi * freq * t) * math.exp(-t * 13.0)
            ) * env * amp
            left[idx] += val * pl
            right[idx] += val * pr

    def add_kick(start_s: float, amp: float):
        i0 = int(start_s * sr)
        dur = int(sr * 0.14)
        for i in range(dur):
            idx = i0 + i
            if idx >= n_samples:
                break
            t = i / sr
            f = 135.0 * math.exp(-t * 26.0) + 44.0
            val = math.sin(2.0 * math.pi * f * t) * math.exp(-t * 20.0) * amp
            left[idx] += val * 0.78
            right[idx] += val * 0.78

    def add_hat(start_s: float, amp: float, rng: random.Random):
        i0 = int(start_s * sr)
        dur = int(sr * 0.04)
        for i in range(dur):
            idx = i0 + i
            if idx >= n_samples:
                break
            t = i / sr
            val = (rng.random() * 2.0 - 1.0) * math.exp(-t * 95.0) * amp
            left[idx] += val * 0.6
            right[idx] += val * 0.7

    def add_impact(start_s: float, amp: float, rng: random.Random):
        i0 = int(start_s * sr)
        dur = int(sr * 0.45)
        for i in range(dur):
            idx = i0 + i
            if idx >= n_samples:
                break
            t = i / sr
            f = 110.0 * math.exp(-t * 7.5) + 32.0
            boom = math.sin(2.0 * math.pi * f * t) * math.exp(-t * 6.5) * amp
            shimmer = (rng.random() * 2.0 - 1.0) * math.exp(-t * 14.0) * amp * 0.18
            val = boom + shimmer
            left[idx] += val * 0.85
            right[idx] += val * 0.85

    rng = random.Random(2026)
    bpm = 126.0
    beat = 60.0 / bpm
    motif = [
        (0.0, 72), (0.5, 76), (1.0, 79), (1.75, 81), (2.0, 79), (2.5, 76), (3.0, 74), (3.5, 72),
        (4.0, 74), (4.5, 76), (5.0, 79), (5.5, 84), (6.0, 81), (7.0, 79),
    ]
    bass_cycle = [48, 48, 53, 55, 57, 53, 55, 48]

    bar = 0
    while bar * 4 * beat < total_sec:
        t_bar = bar * 4 * beat
        root = bass_cycle[bar % len(bass_cycle)]
        add_pluck(t_bar, root, beat * 1.4, 0.25, -0.25, 0.15)
        add_pluck(t_bar + beat * 1.5, root + 7, beat * 0.9, 0.16, 0.2, 0.2)
        add_pluck(t_bar + beat * 2.0, root + 12, beat * 1.2, 0.22, -0.15, 0.18)
        add_pluck(t_bar + beat * 3.0, root + 7, beat * 0.9, 0.16, 0.22, 0.2)

        for b in (0.0, 1.0, 2.0, 3.0):
            add_kick(t_bar + b * beat, 0.34 if b in (0.0, 2.0) else 0.22)
        for b in (0.5, 1.5, 2.5, 3.5):
            add_hat(t_bar + b * beat, 0.09, rng)

        if bar % 2 == 0:
            for mb, note in motif:
                add_pluck(t_bar + mb * beat, note, beat * 0.9, 0.21, 0.25 if int(mb) % 2 == 0 else -0.2, 0.42)
        bar += 1

    # Sync subtle cinematic boom hits to each scene transition
    cur = 0.0
    for idx, sc in enumerate(SCENES):
        if idx > 0:
            add_impact(cur - XFADE * 0.5, 0.32, rng)
        else:
            add_impact(0.05, 0.38, rng)
        cur += sc["dur"] - XFADE

    # Fade in & out + soft tanh limiter
    pcm = array.array("h")
    fade_in = int(sr * 0.25)
    fade_out = int(sr * 1.4)
    for i in range(n_samples):
        env = 1.0
        if i < fade_in:
            env = i / max(1, fade_in)
        elif i > n_samples - fade_out:
            env = (n_samples - i) / max(1, fade_out)
        lv = max(-0.98, min(0.98, math.tanh(left[i] * 1.15) * env * 0.86))
        rv = max(-0.98, min(0.98, math.tanh(right[i] * 1.15) * env * 0.86))
        pcm.append(int(lv * 32767))
        pcm.append(int(rv * 32767))

    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def write_utf8_text(name: str, text: str) -> str:
    path = os.path.join(TMP_DIR, f"{name}.txt")
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    return path.replace("\\", "/").replace(":", "\\:")


def run_cmd(cmd: list[str]) -> None:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg failed ({res.returncode}):\n{res.stderr[-2000:]}")


def find_hero_bg() -> str | None:
    cand = os.path.join(VID_DIR, "hero_bg.png")
    if os.path.exists(cand) and os.path.getsize(cand) > 10_000:
        return cand
    return None


def build_scene_clip(scene: dict, hero_bg: str | None) -> str:
    sid = scene["id"]
    dur = scene["dur"]
    shot_path = os.path.join(FRAMES_DIR, scene["shot"])
    out_clip = os.path.join(TMP_DIR, f"{sid}.mp4")

    t_file = write_utf8_text(f"{sid}_title", scene["title"])
    s_file = write_utf8_text(f"{sid}_sub", scene["sub"])
    b_file = write_utf8_text(f"{sid}_badge", scene["badge"])

    # Use hero backdrop if available, else dark emerald radial canvas
    if hero_bg:
        bg_in = ["-loop", "1", "-t", str(dur), "-i", hero_bg]
        bg_filter = f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},eq=brightness=-0.16:saturation=1.1,format=yuv420p[bg]"
    else:
        bg_in = ["-f", "lavfi", "-t", str(dur), "-i", f"color=c=#082419:s={W}x{H}:r={FPS}"]
        bg_filter = f"[0:v]format=yuv420p,drawbox=x=0:y=0:w={W}:h={H}:color=#0c3827@0.45:t=fill[bg]"

    # Frame the crisp 1280x720 screenshot inside a clean dark-gold bezel with gentle scale-in
    is_cover = scene["is_cover"]
    if is_cover:
        frame_w, frame_h, fy = 1100, 619, 250
        title_y, sub_y, badge_y = 66, 158, 916
        title_size = 76
    else:
        frame_w, frame_h, fy = 1280, 720, 210
        title_y, sub_y, badge_y = 54, 140, 962
        title_size = 62

    fx = (W - frame_w) // 2
    bezel = 8

    filter_complex = (
        f"{bg_filter};"
        f"[1:v]scale={frame_w}:{frame_h}:flags=lanczos,format=yuv420p[shot];"
        # Dark outer bezel + gold border behind screenshot
        f"[bg]drawbox=x={fx - bezel - 4}:y={fy - bezel - 4}:w={frame_w + (bezel + 4) * 2}:h={frame_h + (bezel + 4) * 2}:color=#d9a441@0.92:t=fill,"
        f"drawbox=x={fx - bezel}:y={fy - bezel}:w={frame_w + bezel * 2}:h={frame_h + bezel * 2}:color=#0b0f10@0.98:t=fill[bg2];"
        f"[bg2][shot]overlay=x={fx}:y={fy}:format=auto[comp];"
        # Subtle top & bottom gradient darkening bars for razor-sharp typography
        f"[comp]drawbox=x=0:y=0:w={W}:h=196:color=#03120c@0.68:t=fill,"
        f"drawbox=x=0:y=942:w={W}:h=138:color=#03120c@0.68:t=fill,"
        # Golden accent underline
        f"drawbox=x={(W - 220) // 2}:y={title_y + title_size + 14}:w=220:h=4:color=#f5b942@0.95:t=fill,"
        # Title
        f"drawtext=fontfile='{FONT_BOLD}':textfile='{t_file}':fontcolor=#fde68a:fontsize={title_size}:"
        f"x=(w-text_w)/2:y={title_y}:shadowcolor=black@0.75:shadowx=2:shadowy=3,"
        # Subtitle
        f"drawtext=fontfile='{FONT_BOLD}':textfile='{s_file}':fontcolor=#f1f5f9:fontsize=30:"
        f"x=(w-text_w)/2:y={sub_y}:shadowcolor=black@0.7:shadowx=1:shadowy=2,"
        # Bottom pill text
        f"drawtext=fontfile='{FONT_KAITI}':textfile='{b_file}':fontcolor=#fde68a:fontsize=34:"
        f"x=(w-text_w)/2:y={badge_y}:box=1:boxcolor=#0b2e21@0.88:boxborderw=14,"
        # Gentle fade-in of whole card on clip start
        f"format=yuv420p[outv]"
    )

    cmd = [
        "ffmpeg", "-y",
        *bg_in,
        "-loop", "1", "-t", str(dur), "-i", shot_path,
        "-filter_complex", filter_complex,
        "-map", "[outv]",
        "-r", str(FPS),
        "-t", str(dur),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        out_clip,
    ]
    run_cmd(cmd)
    return out_clip


def main() -> None:
    os.makedirs(TMP_DIR, exist_ok=True)
    hero_bg = find_hero_bg()
    print(f"Hero backdrop: {hero_bg or 'procedural dark emerald'}")

    clips: list[str] = []
    for sc in SCENES:
        print(f"Rendering scene {sc['id']} ({sc['dur']}s)...")
        clips.append(build_scene_clip(sc, hero_bg))

    total_dur = sum(s["dur"] for s in SCENES) - XFADE * (len(SCENES) - 1)
    wav_path = os.path.join(TMP_DIR, "promo-bgm.wav")
    print(f"Synthesizing {total_dur:.2f}s stereo promo soundtrack...")
    synthesize_promo_bgm(wav_path, total_dur + 0.5)

    # Chain all 6 clips using smooth xfade transitions
    inputs: list[str] = []
    for c in clips:
        inputs.extend(["-i", c])
    inputs.extend(["-i", wav_path])

    xf_parts: list[str] = []
    prev_label = "[0:v]"
    offset = 0.0
    for i in range(1, len(SCENES)):
        offset += SCENES[i - 1]["dur"] - XFADE
        next_label = f"[v{i}]" if i < len(SCENES) - 1 else "[finalv]"
        tr = SCENES[i]["xfade"]
        xf_parts.append(
            f"{prev_label}[{i}:v]xfade=transition={tr}:duration={XFADE}:offset={offset:.3f}{next_label}"
        )
        prev_label = next_label

    filter_chain = ";".join(xf_parts)
    audio_idx = len(SCENES)
    cmd = [
        "ffmpeg", "-y",
        *inputs,
        "-filter_complex", filter_chain,
        "-map", "[finalv]",
        "-map", f"{audio_idx}:a",
        "-t", f"{total_dur:.2f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "44100",
        "-movflags", "+faststart",
        OUT_MP4,
    ]
    print("Compositing final 1080p MP4 with xfade transitions and AAC audio...")
    run_cmd(cmd)
    size_mb = os.path.getsize(OUT_MP4) / (1024 * 1024)
    print(f"DONE: {OUT_MP4} ({size_mb:.2f} MB, {total_dur:.2f}s)")


if __name__ == "__main__":
    main()
