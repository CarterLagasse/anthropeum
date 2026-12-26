"""Package the capture-only extension for a local Chromium extension."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parent
out = root / "local-museum-extension"
out.mkdir(exist_ok=True)
for name in ("manifest.json", "background.js", "dashboard.js"):
    shutil.copyfile(root / "museum_capture" / name, out / name)
