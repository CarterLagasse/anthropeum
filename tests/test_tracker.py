"""Exercise fork maintenance without touching the checkout or GitHub."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
import zipfile

from test_archive import sample
from tracker import APP_FILES, INDEXES, PREFIX, automatic, clear_history, settings, setup_site, update
from validate_data import validate


class Tracker(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.repo = "friend/scores"
        self.original = "example/parent"
        self.config = self.root / "tracker.js"
        self.config.write_text(PREFIX + json.dumps(dict(repository=self.original,
                               upstream=self.original, branch="main")) + ";")
        self.game = self.root / "data/games/2024/2024-02-29.json"
        self.game.parent.mkdir(parents=True)
        self.game.write_text(json.dumps(sample()))
        self.backup = self.root / "backup.zip"

    def initialize(self):
        clear_history(self.root, self.repo, self.repo, True, True, self.backup)

    def test_fork_only_once(self):
        for name, confirm, fork in [(self.original, self.original, True),
                                    (self.repo, self.repo, False), (self.repo, "wrong", True)]:
            with self.assertRaises(ValueError):
                clear_history(self.root, name, confirm, True, fork, self.backup)
        before = self.game.read_bytes()
        self.initialize()
        self.assertEqual(settings(self.root)["repository"], self.repo)
        self.assertFalse(self.game.exists())
        self.assertFalse(self.backup.exists())
        for name in INDEXES:
            self.assertEqual(json.loads((self.root / "data/generated" / name).read_text()), [])
        self.game.write_bytes(before)
        with self.assertRaises(ValueError):
            self.initialize()
        config = self.config.read_bytes()
        clear_history(self.root, self.repo, self.repo, False, True, self.root / "reset.zip")
        self.assertFalse(self.game.exists())
        self.assertEqual(config, self.config.read_bytes())
        with zipfile.ZipFile(self.root / "reset.zip") as zip_file:
            self.assertEqual(zip_file.read(self.game.relative_to(self.root).as_posix()), before)

    def test_automatic_updates(self):
        from unittest.mock import patch
        path = self.root / "update-settings.json"
        with patch.dict("os.environ", TRACKER_AUTO_UPDATE=""):
            self.assertTrue(automatic(self.root))
            path.write_text('{"automatic":false}')
            self.assertFalse(automatic(self.root))
        with patch.dict("os.environ", TRACKER_AUTO_UPDATE="false"):
            path.write_text('{"automatic":true}')
            self.assertTrue(automatic(self.root))
        path.write_text('{"automatic":"false"}')
        with self.assertRaises(ValueError):
            automatic(self.root)

    def test_setup_only(self):
        import shutil
        shutil.copytree(Path(__file__).resolve().parents[1] / "assets/setup", self.root / "assets/setup")
        shutil.copytree(Path(__file__).resolve().parents[1] / "assets/css", self.root / "assets/css")
        setup_site(self.root, self.original)
        site = self.root / "_site"
        self.assertFalse(site.exists())
        setup_site(self.root, self.repo)
        self.assertEqual({p.name for p in site.iterdir()}, {"index.html", "setup.js", "setup.css", "css"})
        for name in ("theme.css", "scores.css"):
            self.assertIn(f'href="css/{name}"', (site / "index.html").read_text(encoding="utf8"))
            self.assertTrue((site / "css" / name).is_file())
        self.assertIn(self.repo, (site / "index.html").read_text(encoding="utf8"))
        self.assertTrue(self.game.exists())

    def test_update_keeps_personal_files(self):
        self.initialize()
        self.game.write_text(json.dumps(sample()))
        protected = [self.config, self.game, self.root / "data/generated/scores.json",
                     self.root / ".github/workflows/reset.yml"]
        protected[-1].parent.mkdir(parents=True)
        protected[-1].write_text("local")
        expected = [p.read_bytes() for p in protected]
        source = self.root / "source"
        source.mkdir()

        def git(*args):
            return subprocess.check_output(["git", "-C", str(source), *args]).decode().strip()

        git("init", "-q")
        files = APP_FILES | {"scripts/validate_data.py", "extension/manifest.json",
                             "assets/new.js", "data/reference/new.json"}
        for name in files | {p.relative_to(self.root).as_posix() for p in protected}:
            dest = source / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text("upstream")
        git("add", ".")
        git("-c", "user.name=Fixture", "-c", "user.email=test@example.org",
            "-c", "commit.gpgsign=false", "commit", "-qm", "Synthetic update")
        with self.assertRaises(ValueError):
            update(self.root, self.repo, source, "0"*40)
        update(self.root, self.repo, source, git("rev-parse", "HEAD"))
        self.assertEqual(expected, [p.read_bytes() for p in protected])
        for name in files:
            self.assertEqual((self.root / name).read_text(), "upstream")

    def test_reconstructed_game(self):
        game = dict(sample(), scorecard=None, percentile=None)
        self.assertIsNone(validate(game)["pct"])
        for fields in (dict(rounds=[]), dict(date="2024-02-30"), dict(percentile=0),
                       dict(tiles="B"*10), dict(score=0)):
            with self.assertRaises(ValueError):
                validate(dict(game, **fields))
