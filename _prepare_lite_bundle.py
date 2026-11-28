from pathlib import Path
from PIL import Image
import shutil
import subprocess
import zipfile

root = Path(__file__).resolve().parent
source = root / "dist"
publish = root / "publish-lite"
destination = publish / "dist"
excluded = {
    "data/weather-2026/modis-observation.png",
    "data/weather-2026/modis-observation-mobile.png",
    "data/weather-2026/modis-observation-continuous.png",
    "textures/earth-nasa-sentinel-2026-natural.jpg",
    "textures/earth-nasa-sentinel-2026-natural-mobile.jpg",
    "textures/earth-ndvi-2026-monthly.png",
    "textures/milky-way-j2000-8k.jpg",
    "textures/earth-sentinel-2026q2-natural.png",
    "textures/earth-sentinel-2026q2-natural-mobile.jpg",
}
resized_jpegs = {
    "textures/earth-nasa-sentinel-2026-natural-8k.jpg": ((4096, 2048), 86),
    "textures/earth-nasa-sentinel-2026-natural-mobile-4k.jpg": ((2048, 1024), 86),
    "textures/milky-way-j2000.jpg": ((2048, 1024), 85),
}
reference_images = {
    "images/gld100-lunar-topography.png",
    "images/gld100-full-dataset.png",
    "images/change1-global-map.png",
    "images/change2-7m-map.png",
}
forbidden_parts = {".git", "node_modules", "test", "tests", "__pycache__"}
forbidden_files = {".npmrc", ".env"}
destination.mkdir(parents=True, exist_ok=False)
for item in source.rglob("*"):
    if item.is_symlink():
        raise RuntimeError(f"Symlink rejected: {item}")
    if not item.is_file():
        continue
    relative = item.relative_to(source)
    posix = relative.as_posix()
    if any(part in forbidden_parts for part in relative.parts):
        raise RuntimeError(f"Development path rejected: {posix}")
    if item.name in forbidden_files or item.name.startswith(".env."):
        raise RuntimeError(f"Sensitive file rejected: {posix}")
    if posix in excluded or relative.parts[:2] == ("data", "coastline"):
        continue
    target = destination / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    if posix in resized_jpegs:
        dimensions, quality = resized_jpegs[posix]
        with Image.open(item) as image:
            image.convert("RGB").resize(dimensions, Image.Resampling.LANCZOS).save(target, quality=quality, optimize=True, progressive=True)
    elif posix == "textures/change-lunar-surface.png":
        with Image.open(item) as image:
            image.convert("L").resize((2048, 1024), Image.Resampling.LANCZOS).save(target, optimize=True, compress_level=9)
    elif posix == "data/weather-2026/modis-observation-continuous-mobile.png":
        with Image.open(item) as image:
            image.convert("RGBA").resize((2048, 1024), Image.Resampling.LANCZOS).save(target, optimize=True, compress_level=9)
    elif posix in reference_images:
        with Image.open(item) as image:
            copy = image.convert("RGB")
            copy.thumbnail((2048, 2048), Image.Resampling.LANCZOS)
            copy.save(target, optimize=True, compress_level=9)
    else:
        shutil.copy2(item, target)
if not (destination / "index.html").is_file():
    raise RuntimeError("Root index.html is missing")
subprocess.run(["node", str(root / "scripts" / "generate-sw.mjs")], cwd=publish, check=True)
archive = publish / "site-bundle.zip"
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
    for item in sorted(destination.rglob("*")):
        if item.is_symlink():
            raise RuntimeError(f"Symlink rejected: {item}")
        if item.is_file():
            bundle.write(item, item.relative_to(destination).as_posix())
with zipfile.ZipFile(archive) as bundle:
    names = bundle.namelist()
    if "index.html" not in names or any("\\" in name for name in names):
        raise RuntimeError("Invalid ZIP entry structure")
print(f"Bundle: {archive.stat().st_size} bytes, {len(names)} files")
