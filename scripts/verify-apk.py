"""Compare the app's installed web files with the corresponding production build."""

from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "assets/public/"
IGNORED = {"cordova.js", "cordova_plugins.js"}


def verify(apk: Path, dist: Path) -> None:
    if not (dist / "index.html").is_file() or not (dist / "sw.js").is_file():
        raise SystemExit("No web build. Run npm run build before syncing Android.")
    expected = {
        file.relative_to(dist).as_posix(): sha256(file.read_bytes()).digest()
        for file in dist.rglob("*") if file.is_file()
    }
    with ZipFile(apk) as bundle:
        error = bundle.testzip()
        if error is not None:
            raise SystemExit(f"Bad APK entry: {error}")
        files = [entry for entry in bundle.infolist()
                 if entry.filename.startswith(PREFIX) and not entry.is_dir()]
        actual = {
            entry.filename[len(PREFIX):]: sha256(bundle.read(entry)).digest()
            for entry in files
        }
        if len(files) != len(actual):
            raise SystemExit("Duplicate public entry in package")
        extra = sorted(actual.keys() - expected.keys() - IGNORED)
        changed = sorted(path for path, digest in expected.items() if actual.get(path) != digest)
        retired = sorted(path for path in actual if path.startswith(("dressup/", "art/wardrobe/", "art/looks/"))
                         or path in {"art/dressup.webp", "art/bricks.webp"})
        if extra or changed or retired:
            raise SystemExit(f"Unexpected {extra}, missing/changed {changed}, retired {retired}")
    print(f"{apk.name}  {apk.stat().st_size:,} bytes")
    print(f"All {len(expected)} production files match the APK.")
    print(f"SHA-256  {sha256(apk.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    # PowerShell pipes can default to a legacy Windows code page.
    if sys.platform == "win32" and not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("--dist", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    verify(args.apk, args.dist)
