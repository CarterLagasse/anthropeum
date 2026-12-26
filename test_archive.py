import json
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock

from archive_daily import collect, fetch, latest, validate, rebuild_index, write_json


DAY = date(2024, 2, 29)
NOW = datetime(2024, 3, 1, 12, tzinfo=timezone.utc)
BASE = "https://www.metmuseum.org/art/collection/search/"


def example(day):
    return {"date": day.isoformat(), "links": [BASE + str(i) for i in range(1, 11)]}


class Archive(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_round_data(self):
        row = dict(score=8000, locationScore=4000, timeScore=4000, distanceKm=2.5,
                   yearError=30, guess=dict(lat=-30.5, lng=150, year=-500), vsAverage=-100)
        record = dict(example(DAY), rounds=[row]*10, vsAverage=None)
        validate(record, DAY)
        for change in [dict(score=1000), dict(locationScore=True), dict(distanceKm=-1),
                       dict(guess=dict(lat=91, lng=0, year=0)), dict(title="unwanted")]:
            with self.assertRaises(ValueError):
                validate(dict(record, rounds=[dict(row, **change)] + [row]*9), DAY)

    def test_cutoff(self):
        self.assertEqual(latest(NOW), DAY)
        self.assertLess(latest(NOW - timedelta(seconds=1)), DAY)
        loader = Mock()
        with self.assertRaises(ValueError):
            collect(NOW.date(), NOW, loader, self.root)
        loader.assert_not_called()

    def test_preserve_and_retry(self):
        loader = Mock(side_effect=[TimeoutError(), example(DAY)])
        collect(DAY, NOW, loader, self.root, lambda _: None)
        collect(DAY, NOW, loader, self.root)
        self.assertEqual(loader.call_count, 2)
        collect(DAY + timedelta(days=1), NOW + timedelta(days=1), example, self.root)
        self.assertEqual(json.loads((self.root / "dates.json").read_text()),
                         ["2024-03-01", "2024-02-29"])
        self.assertEqual(json.loads((self.root / "2024/2024-02-29.json").read_text()), example(DAY))

    def test_index_from_browser_backups(self):
        path = self.root / "2024/2024-02-29.json"
        write_json(path, example(DAY))
        def index(now):
            rebuild_index(now, self.root)
            return json.loads((self.root / "dates.json").read_text())
        self.assertEqual(index(NOW - timedelta(days=1)), ["2024-02-29"])
        self.assertEqual(index(NOW), ["2024-02-29"])
        write_json(path, {"date": DAY.isoformat(), "links": []})
        with self.assertRaises(ValueError):
            index(NOW)

    def test_partial(self):
        data = example(DAY)
        data["links"].pop()
        loader = Mock(return_value=data)
        with self.assertRaises(ValueError):
            collect(DAY, NOW, loader, self.root, lambda _: None)
        self.assertEqual(loader.call_count, 3)
        self.assertFalse(list(self.root.iterdir()))

    def test_invalid(self):
        for link in (BASE + "2", BASE + "1?tracking=yes", "javascript:void(0)",
                     BASE + "0", BASE.replace("org", "org.example.com") + "1"):
            data = example(DAY)
            data["links"][0] = link
            with self.assertRaises(ValueError):
                validate(data, DAY)
        with self.assertRaises(ValueError):
            validate(dict(example(DAY), artifacts=[]), DAY)
        with self.assertRaises(ValueError):
            validate(example(NOW.date()), DAY)

    def test_excluded_host(self):
        with self.assertRaises(ValueError):
            fetch("https://anthropeum.com/daily", DAY)
