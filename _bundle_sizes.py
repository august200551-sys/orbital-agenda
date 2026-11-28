from pathlib import Path
import zipfile

path = Path(__file__).resolve().parent / "publish-final" / "site-bundle.zip"
with zipfile.ZipFile(path) as bundle:
    entries = sorted(bundle.infolist(), key=lambda item: item.compress_size, reverse=True)
    for item in entries[:35]:
        print(f"{item.compress_size / 1048576:7.2f} MiB  {item.filename}")
