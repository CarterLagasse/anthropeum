"""Local operations used by the fork-owner workflows. No network credentials needed."""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import zipfile

from build_indexes import build
from validate_data import ROOT, load_games

PREFIX = "globalThis.TRACKER = "
INDEXES = ("dates.json", "scores.json", "gallery.json")
APP_DIRS = ("assets/", "extension/", "scripts/", "tests/", "docs/", "data/reference/")
APP_FILES = {"index.html", "archive.html", "collection.html", "README.md"}


def check(ok, message):
    if not ok:
        raise ValueError(message)


def settings(root):
    s = (root / "tracker.js").read_text(encoding="utf8").strip()
    check(s.startswith(PREFIX) and s.endswith(";"), "Invalid tracker configuration")
    cfg = json.loads(s[len(PREFIX):-1])
    for field in ("repository", "upstream"):
        check(re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_][a-zA-Z0-9_.-]*", cfg[field]), "Invalid repository")
    check(cfg["branch"] == "main", "Use the main branch")
    return cfg


def same(a, b):
    return a.lower() == b.lower()


def safe(root, relative):
    path = root / relative
    check(path.resolve() == path.absolute() and path.resolve().is_relative_to(root.resolve()),
          "Refusing a link or path outside the checkout")
    return path


def clear_history(root, repo, confirm, initialize, fork, backup):
    cfg = settings(root)
    check(repo == confirm and re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_][a-zA-Z0-9_.-]*", repo),
          "Type the exact owner/repository to confirm")
    if initialize:
        check(fork and same(cfg["repository"], cfg["upstream"]) and not same(repo, cfg["upstream"]),
              "Only a new fork of the original tracker can initialize")
    else:
        check(same(cfg["repository"], repo), "Initialize this fork first")
    check(not any(re.fullmatch(r"\d+_\d+", p.name) for p in root.iterdir()),
          "Remove pending share card uploads first")
    games = load_games(root)
    paths = [safe(root, f"data/games/{d[:4]}/{d}.json") for d in games]
    indexes = [safe(root, "data/generated/" + name) for name in INDEXES]
    if not initialize:
        backup_history(root, paths + indexes + [root / "tracker.js"], backup)
    for path in paths:
        path.unlink()
    if initialize:
        cfg["repository"] = repo
        (root / "tracker.js").write_text(PREFIX + json.dumps(cfg, separators=(",", ":")) + ";\n", encoding="utf8")
    build(root)


def backup_history(root, files, backup):
    with zipfile.ZipFile(backup, "x", zipfile.ZIP_DEFLATED) as bundle:
        for path in files:
            if path.exists():
                bundle.write(path, path.relative_to(root).as_posix())
    with zipfile.ZipFile(backup) as bundle:
        check(bundle.testzip() is None, "Backup verification failed")


def setup_site(root, repo):
    cfg = settings(root)
    if same(repo, cfg["repository"]):
        return
    check(same(cfg["repository"], cfg["upstream"]), "Unexpected tracker owner")
    check(re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_][a-zA-Z0-9_.-]*", repo), "Invalid fork name")
    dest = root / "_site"
    dest.mkdir()
    page = (root / "assets/setup/index.html").read_text(encoding="utf8")
    page = page.replace("../css/", "css/")
    (dest / "css").mkdir()
    for name in ("theme.css", "scores.css"):
        shutil.copyfile(root / "assets/css" / name, dest / "css" / name)
    (dest / "index.html").write_text(page.replace("OWNER/REPOSITORY", repo), encoding="utf8")
    for name in ("setup.js", "setup.css"):
        shutil.copyfile(root / "assets/setup" / name, dest / name)


def application_file(name):
    return name in APP_FILES or name.startswith(APP_DIRS)


def update(root, repo, source, revision):
    cfg = settings(root)
    check(same(cfg["repository"], repo) and not same(cfg["upstream"], repo),
          "Only an initialized fork can use Update Score Tracker")
    check(re.fullmatch(r"[0-9a-f]{40}", revision), "Expected an exact upstream commit")
    def git(*args):
        return subprocess.check_output(["git", "-C", str(source), *args])
    check(git("rev-parse", "HEAD").decode().strip() == revision, "Unexpected upstream revision")
    files = {}
    for line in git("ls-tree", "-rz", revision).split(b"\0"):
        if not line:
            continue
        meta, name = line.decode().split("\t", 1)
        if not application_file(name):
            continue
        mode, kind, blob = meta.split()
        check(mode in ("100644", "100755") and kind == "blob" and
              all(part.lower() not in (".git", "..") for part in PurePosixPath(name).parts)
              and "\\" not in name, "Unsafe application file")
        files[safe(root, name)] = git("cat-file", "blob", blob)
    check(all(root / n in files for n in APP_FILES | {"scripts/validate_data.py", "extension/manifest.json"}),
          "Incomplete application release")
    for path, content in files.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or path.read_bytes() != content:
            path.write_bytes(content)
    print("Updated application files from", revision)


def automatic(root):
    path = root / "update-settings.json"
    if not path.exists():
        return os.environ.get("TRACKER_AUTO_UPDATE", "").lower() != "false"
    value = json.loads(path.read_text(encoding="utf8"))["automatic"]
    check(type(value) is bool, "Invalid automatic update setting")
    return value


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["initialize", "reset", "update", "check", "setup", "publish", "upstream", "automatic"])
    action = parser.parse_args().action
    cfg = settings(ROOT)
    repo = os.environ["GITHUB_REPOSITORY"]
    if action == "setup":
        setup_site(ROOT, repo)
        return
    if action in ("initialize", "reset"):
        clear_history(ROOT, repo, os.environ["CONFIRM"], action == "initialize",
                      os.environ["IS_FORK"] == "true", Path(os.environ["RUNNER_TEMP"]) / "backup.zip")
        return
    check(same(cfg["repository"], repo), "Run Initialize Score Tracker in this fork before continuing")
    if action == "automatic":
        print(json.dumps(automatic(ROOT)))
    if action == "upstream":
        check(not same(cfg["upstream"], repo), "The original tracker has no upstream")
        print(cfg["upstream"])
    if action == "update":
        update(ROOT, repo, Path(os.environ["RUNNER_TEMP"]) / "upstream", os.environ["REVISION"])
    if action == "publish":
        dest = ROOT / "_site"
        dest.mkdir()
        (dest / "update-settings.json").write_text(json.dumps({"automatic": automatic(ROOT)}), encoding="utf8")
        for entry in ("index.html", "archive.html", "collection.html", "tracker.js", "assets", "data"):
            p = ROOT / entry
            if p.is_dir():
                shutil.copytree(p, dest / entry)
            else:
                shutil.copyfile(p, dest / entry)
        with zipfile.ZipFile(dest / "extension.zip", "w", zipfile.ZIP_DEFLATED) as bundle:
            for p in (ROOT / "extension").rglob("*"):
                if p.is_file():
                    bundle.write(p, p.relative_to(ROOT / "extension").as_posix())


if __name__ == "__main__":
    main()
