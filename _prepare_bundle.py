from pathlib import Path
import shutil

root = Path(__file__).resolve().parent
source = root / "dist"
destination = root / "publish" / "dist"
excluded = {
    "data/weather-2026/modis-observation.png",
    "data/weather-2026/modis-observation-mobile.png",
    "data/weather-2026/modis-observation-continuous.png",
    "textures/earth-nasa-sentinel-2026-natural.jpg",
    "textures/earth-nasa-sentinel-2026-natural-mobile.jpg",
    "textures/milky-way-j2000-8k.jpg",
    "textures/earth-sentinel-2026q2-natural.png",
    "textures/earth-sentinel-2026q2-natural-mobile.jpg",
}
forbidden_parts = {".git", "node_modules", "test", "tests", "__pycache__"}
forbidden_files = {".npmrc", ".env"}
destination.mkdir(parents=True, exist_ok=False)
count = 0
size = 0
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
    shutil.copy2(item, target)
    count += 1
    size += item.stat().st_size
if not (destination / "index.html").is_file():
    raise RuntimeError("Root index.html is missing")
print(f"Copied {count} production files, {size} bytes")
