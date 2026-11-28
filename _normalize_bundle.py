from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent
source = root / "publish" / "site-bundle-v1.zip"
destination = root / "publish" / "site-bundle-v2.zip"
with zipfile.ZipFile(source, "r") as src, zipfile.ZipFile(destination, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as dst:
    for info in src.infolist():
        if info.is_dir():
            continue
        name = info.filename.replace("\\", "/")
        if name.startswith("/") or ".." in Path(name).parts:
            raise RuntimeError(f"Unsafe entry: {name}")
        dst.writestr(name, src.read(info))
with zipfile.ZipFile(destination, "r") as bundle:
    names = bundle.namelist()
    if "index.html" not in names:
        raise RuntimeError("Root index.html missing")
    if any("\\" in name for name in names):
        raise RuntimeError("Backslash entry remains")
    print(f"Validated local ZIP structure: {len(names)} files")
print(destination.stat().st_size)
