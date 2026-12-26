"""Package only the museum UI and capture code for a local Chromium extension."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parent
out = root / "local-museum-extension"
out.mkdir(exist_ok=True)
for name in ("manifest.json", "background.js", "dashboard.js"):
    shutil.copyfile(root / "museum_capture" / name, out / name)
html, script = (root / "collection.html").read_text(encoding="utf8").split("<script>")
script, end = script.split("</script>")
html = html.replace('<a href="index.html">', '<a href="https://carterlagasse.github.io/anthropeum/">')
(out / "collection.html").write_text(html + '<script src="collection.js"></script>' + end, encoding="utf8")
(out / "collection.js").write_text(script, encoding="utf8")
