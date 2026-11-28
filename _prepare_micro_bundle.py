from pathlib import Path
from PIL import Image
import shutil

root = Path(__file__).resolve().parent
source = root / "publish-lite" / "dist"
destination = root / "publish-micro" / "dist"
reference_images = {
    "images/gld100-lunar-topography.png",
    "images/gld100-full-dataset.png",
    "images/change1-global-map.png",
    "images/change2-7m-map.png",
}
destination.mkdir(parents=True, exist_ok=False)
for item in source.rglob("*"):
    if item.is_symlink():
        raise RuntimeError(f"Symlink rejected: {item}")
    if not item.is_file():
        continue
    relative = item.relative_to(source)
    posix = relative.as_posix()
    target = destination / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    is_weather_png = relative.parts[:2] == ("data", "weather-2026") and item.suffix == ".png"
    is_observation = item.name == "modis-observation-continuous-mobile.png"
    if is_weather_png and not is_observation:
        with Image.open(item) as image:
            size = (max(1, image.width // 2), max(1, image.height // 2))
            image.resize(size, Image.Resampling.BILINEAR).save(target, optimize=True, compress_level=9)
    elif posix in reference_images:
        with Image.open(item) as image:
            image.convert("RGB").quantize(colors=256).save(target, optimize=True, compress_level=9)
    else:
        shutil.copy2(item, target)
print("Prepared reduced-resolution public weather atlases")
