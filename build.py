"""Build a single Windows EXE. Build requirements: pyinstaller, Pillow."""
import argparse
import hashlib
import subprocess
import sys
import sysconfig
import tempfile
from importlib.metadata import distribution
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image, ImageDraw

from app import ASSETS

ROOT = Path(__file__).resolve().parent


def make_icon(path):
    base = Image.new("RGBA", (512, 512))
    ImageDraw.Draw(base).rounded_rectangle((10, 10, 502, 502), radius=112, fill="#111613")
    glyph = Image.new("RGBA", base.size)
    pen = ImageDraw.Draw(glyph)
    for index, (top, bottom) in enumerate([(215, 323), (132, 363), (76, 436), (151, 380), (181, 294)]):
        x = 256 + (index - 2) * 75
        pen.rounded_rectangle((x-25, top, x+25, bottom),radius=25,fill="#bafa48")
    glyph = glyph.transform(glyph.size, Image.Transform.AFFINE, (1, .22, -56, 0, 1, 0),
                             Image.Resampling.BICUBIC)
    base.alpha_composite(glyph)
    base.save(path, sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])


def package_release(destination):
    """Package only the executable, public documentation and runtime notices."""
    package = destination / "Codex-Pulse-windows-x64.zip"
    installer = distribution("pyinstaller")
    notice = next(installer.locate_file(f) for f in installer.files if f.name == "COPYING.txt")
    with ZipFile(package, "w", compression=ZIP_DEFLATED) as archive:
        archive.write(destination / "Codex Pulse.exe", "Codex Pulse.exe")
        archive.write(ROOT / "LICENSE", "LICENSE.txt")
        archive.write(ROOT / "使用说明.md", "使用说明.md")
        archive.write(Path(sys.base_prefix) / "LICENSE.txt", "licenses/Python.txt")
        archive.write(notice, "licenses/PyInstaller.txt")
    digest = hashlib.sha256(package.read_bytes()).hexdigest()
    (destination / "SHA256SUMS.txt").write_text(
        f"{digest}  {package.name}\n", encoding="ascii", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build Codex Pulse")
    parser.add_argument("--dist", type=Path, default=ROOT, help="output folder")
    parser.add_argument("--release", action="store_true", help="also create Windows x64 ZIP and checksum")
    args = parser.parse_args()
    if args.release and sysconfig.get_platform() != "win-amd64":
        parser.error("--release requires Windows and x64 Python")
    destination = args.dist.resolve()
    assets = []
    for filename, _ in ASSETS.values():
        assets.extend(["--add-data", str(ROOT / "web" / filename) + ";web"])
    with tempfile.TemporaryDirectory(prefix="codex-pulse-build-") as work:
        icon = Path(work) / "pulse.ico"
        make_icon(icon)
        subprocess.run([sys.executable, "-m", "PyInstaller", "--onefile", "--windowed",
                        "--name", "Codex Pulse", "--icon", str(icon), "--noupx",
                        *assets, "--distpath", str(destination),
                        "--workpath", work, "--specpath", work, "--log-level", "WARN",
                        str(ROOT / "app.py")], cwd=ROOT, check=True)
    if args.release:
        package_release(destination)
