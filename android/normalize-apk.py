"""Normalize ZIP entry separators to '/' for Android AssetManager (aapt2 on Windows emits '\\')."""
import sys
import zipfile

path = sys.argv[1]
with zipfile.ZipFile(path) as z:
    infos = z.infolist()
    data = {i.filename: z.read(i.filename) for i in infos}
with zipfile.ZipFile(path, "w") as z:
    for i in infos:
        name = i.filename.replace("\\", "/")
        zi = zipfile.ZipInfo(name, date_time=i.date_time)
        zi.compress_type = i.compress_type
        zi.external_attr = i.external_attr
        zi.create_system = i.create_system
        z.writestr(zi, data[i.filename])
print(f"normalized {len(infos)} APK entries")
