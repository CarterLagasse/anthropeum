"""Import a released day from an authorized export. Never log response contents."""
import re
import json
import os
import sys
import tempfile
import time
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent / "collection"
LIMIT = 64 * 1024


def latest(now):
    # Yesterday everywhere on Earth, including UTC-12.
    return (now.astimezone(timezone.utc) - timedelta(hours=36)).date()


def require(ok):
    if not ok:
        raise ValueError("Invalid archive export")


def https(url):
    parts = urlsplit(url)
    return parts.scheme == "https" and parts.hostname and not parts.username and not parts.password


def validate(record, day):
    require(set(record) == {"date", "links"} and record["date"] == day.isoformat())
    links = record["links"]
    require(isinstance(links, list) and len(links) == 10)
    ids = []
    for link in links:
        match = re.fullmatch(r"https://(?:www\.)?metmuseum\.org/art/collection/search/([1-9][0-9]{0,9})/?", link)
        if match:
            ids.append(("met", match[1]))
        else:
            cma = re.fullmatch(r"https://(?:www\.)?clevelandart\.org/art/([A-Za-z0-9][\w.-]*)/?", link, re.ASCII)
            require(cma)
            ids.append(("cma", cma[1]))
    require(len(set(ids)) == 10)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(feed, day):
    require(https(feed))
    parts = urlsplit(feed)
    require(not parts.query and not parts.fragment)
    # Never point the generic importer at the game's excluded data directories.
    host = parts.hostname.lower().rstrip(".")
    require(host != "anthropeum.com" and not host.endswith(".anthropeum.com"))
    url = feed.rstrip("/") + "/" + day.isoformat() + ".json"
    with urllib.request.build_opener(NoRedirect).open(url, timeout=30) as response:
        raw = response.read(LIMIT + 1)
    require(len(raw) <= LIMIT)
    return json.loads(raw)


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    f = tempfile.NamedTemporaryFile(dir=path.parent, delete=False, mode="w", encoding="utf8")
    tmp = Path(f.name)
    try:
        with f:
            json.dump(obj, f, ensure_ascii=False, allow_nan=False, indent=2)
            f.write("\n")
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def collect(day, now, load, root=ROOT, sleep=time.sleep):
    require(day <= latest(now))
    path = root / str(day.year) / (day.isoformat() + ".json")
    if path.exists():
        validate(json.loads(path.read_text(encoding="utf8")), day)
    else:
        for attempt in range(3):
            try:
                record = load(day)
                validate(record, day)
                break
            except Exception:
                if attempt == 2:
                    raise
                sleep(5 * 2**attempt)
        write_json(path, record)
    rebuild_index(now, root)


def rebuild_index(now, root=ROOT):
    if not root.exists():
        return
    days = []
    for path in root.glob("????/????-??-??.json"):
        day = date.fromisoformat(path.stem)
        require(path.parent.name == str(day.year))
        require(path.stat().st_size <= LIMIT)
        validate(json.loads(path.read_text(encoding="utf8")), day)
        # Index every validated upload. The viewer handles spoiler visibility.
        days.append(path.stem)
    write_json(root / "dates.json", sorted(days, reverse=True))


def main():
    feed = os.getenv("ARCHIVE_FEED")
    now = datetime.now(timezone.utc)
    if not feed or "--index-only" in sys.argv:
        rebuild_index(now)
        print("Checked the released collection index.")
        return
    day = latest(now)
    collect(day, now, lambda d: fetch(feed, d))
    print(f"Archive verified for {day}. 10 rounds.")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        sys.exit("Archive unavailable or invalid. No publication.")
