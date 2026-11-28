from pathlib import Path
from PIL import Image
import numpy as np
import shutil

root = Path(__file__).resolve().parent
source = root / "publish-micro" / "dist"
destination = root / "publish-final" / "dist"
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
    if posix == "data/geopolitical-countries-10m.bin":
        values = np.frombuffer(item.read_bytes(), dtype=np.float32)
        quantized = values.astype(np.float16).astype(np.float32)
        quantized.tofile(target)
    elif posix == "data/weather-2026/modis-observation-continuous-mobile.png":
        with Image.open(item) as image:
            image.convert("RGBA").resize((1024, 512), Image.Resampling.LANCZOS).save(target, optimize=True, compress_level=9)
    elif is_weather_png and not is_observation:
        with Image.open(item) as image:
            size = (max(1, image.width // 2), max(1, image.height // 2))
            image.resize(size, Image.Resampling.BILINEAR).save(target, optimize=True, compress_level=9)
    elif posix in reference_images:
        with Image.open(item) as image:
            copy = image.convert("RGB")
            copy.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
            copy.quantize(colors=128).save(target, optimize=True, compress_level=9)
    elif posix == "textures/change-lunar-surface.png":
        with Image.open(item) as image:
            image.convert("L").resize((1536, 768), Image.Resampling.LANCZOS).quantize(colors=128).save(target, optimize=True, compress_level=9)
    elif posix == "textures/earth-nasa-sentinel-2026-natural-8k.jpg":
        with Image.open(item) as image:
            image.convert("RGB").resize((3072, 1536), Image.Resampling.LANCZOS).save(target, quality=78, optimize=True, progressive=True)
    elif posix in {"textures/earth-land-mask.png", "textures/earth-land-mask-4k.png", "textures/earth-landcover-2026-local.png", "textures/earth-ndvi-2026-monthly-mobile.png"}:
        with Image.open(item) as image:
            size = (max(1, image.width // 2), max(1, image.height // 2))
            image.resize(size, Image.Resampling.BILINEAR).save(target, optimize=True, compress_level=9)
    elif posix == "images/jensen-huang.png":
        with Image.open(item) as image:
            image.convert("RGB").quantize(colors=128).save(target, optimize=True, compress_level=9)
    else:
        shutil.copy2(item, target)
print("Prepared final compact public bundle")
