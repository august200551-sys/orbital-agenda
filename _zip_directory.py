from pathlib import Path
import sys
import zipfile

root = Path(__file__).resolve().parent
publish = root / sys.argv[1]
destination = publish / "dist"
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
