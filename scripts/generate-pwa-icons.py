"""Generate crisp PNG icons (180, 192, 512) for iOS Apple Touch Icon & PWA manifest via ffmpeg."""
import os
import subprocess

FFMPEG = r"D:\ffmpeg\ffmpeg-6.1.1-full_build\bin\ffmpeg.exe"
ICON_DIR = r"d:\doudizhu\public\icons"
os.makedirs(ICON_DIR, exist_ok=True)


def make_icon(size: int, out_name: str):
    # Pure emerald-and-gold stylized rounded emblem generated via ffmpeg lavfi + drawbox
    out_path = os.path.join(ICON_DIR, out_name)
    pad = max(6, size // 12)
    inner = size - pad * 2
    border = max(3, size // 36)
    bar = max(4, size // 14)
    cmd = [
        FFMPEG, "-v", "error", "-y",
        "-f", "lavfi", "-i", f"color=c=#0a291b:s={size}x{size}:d=1",
        "-vf",
        f"drawbox=x={pad}:y={pad}:w={inner}:h={inner}:color=#f5c451:t={border},"
        f"drawbox=x={pad+bar}:y={pad+bar}:w={inner-bar*2}:h={inner-bar*2}:color=#11422c:t=fill,"
        f"drawbox=x={size//2-bar}:y={size//4}:w={bar*2}:h={size//2}:color=#f5c451:t=fill,"
        f"drawbox=x={size//4}:y={size//2-bar}:w={size//2}:h={bar*2}:color=#f5c451:t=fill,"
        f"drawbox=x={size//2-bar//2}:y={size//2-bar//2}:w={bar}:h={bar}:color=#dc2626:t=fill",
        "-frames:v", "1", out_path,
    ]
    subprocess.run(cmd, check=True)
    print(f"Generated {out_path} ({os.path.getsize(out_path)} bytes)")


if __name__ == "__main__":
    for sz in (180, 192, 512):
        make_icon(sz, f"icon-{sz}.png")
