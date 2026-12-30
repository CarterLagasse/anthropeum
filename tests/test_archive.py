"""Exercise game validation and index generation with synthetic cards."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_indexes import build
from import_cards import import_cards
from validate_data import validate, load_games


def sample():
    return dict(version=1, date="2024-02-29", score=70000, tiles="G"*10, percentile=12,
                scorecard="Anthropeum.com · Feb 29 2024\n"+"🟩"*10+"\n70,000 · top 12% of players today!\n",
                vsAverage=None, rounds=[
                    dict(round=i, museum="met", museumId=i,
                         url=f"https://www.metmuseum.org/art/collection/search/{i}",
                         score=7000, locationScore=3000, timeScore=4000,
                         distanceKm=500.1, yearError=105, guess=dict(lat=5, lng=10, year=-300),
                         vsAverage=-100) for i in range(1, 11)])


class Archive(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.path = self.root / "data/games/2024/2024-02-29.json"
        self.path.parent.mkdir(parents=True)

    def test_answers(self):
        game = sample()
        row = game['rounds'][0]
        row['distanceKm'] = 111.195
        row['answer'] = dict(polity='Example', inside=False, pin=dict(lat=6, lng=10),
                             beginYear=-300, endYear=100)
        validate(game)
        for change in [dict(inside=True), dict(pin=dict(lat=8, lng=10)), dict(beginYear=200),
                       dict(culture=''), dict(artifact={}), dict(inside=0)]:
            with self.assertRaises(ValueError):
                validate(dict(game, rounds=[dict(row, answer={**row['answer'], **change})]+game['rounds'][1:]))

    def test_compact_history(self):
        game = sample()
        for row in game["rounds"]:
            row.update(url=None, museum=None, museumId=None, artifactId=str(row["round"]))
        self.path.write_text(json.dumps(game))
        build(self.root)
        self.assertEqual(json.loads((self.root/"data/generated/gallery.json").read_text()), [])
        self.assertEqual(json.loads((self.root/"data/generated/dates.json").read_text()), [game["date"]])
        game["rounds"][0]["artifactId"] = "2"
        with self.assertRaises(ValueError):
            validate(game)

    def test_partial_links(self):
        game = sample()
        game["rounds"][0].update(url=None, museum=None, museumId=None, artifactId="unknown")
        self.path.write_text(json.dumps(game))
        build(self.root)
        self.assertEqual(json.loads((self.root/"data/generated/gallery.json").read_text()), [game["date"]])
        game["rounds"][0]["museumId"] = 1
        with self.assertRaises(ValueError):
            validate(game)

    def test_outlines(self):
        game = sample()
        row = game["rounds"][0]
        row["answer"] = {"outline": ["0,0 200,0 0,200"]}
        validate(game)
        for bad in [[], ["0,0"], ["0,0 0,9900 0,100"], ["0,0 bad 1,2"]]:
            row["answer"]["outline"] = bad
            with self.assertRaises(ValueError):
                validate(game)

    def test_indexes(self):
        for rounds in ([], sample()["rounds"]):
            game = dict(sample(), rounds=rounds)
            self.path.write_text(json.dumps(game))
            build(self.root)
            folder = self.root / "data/generated"
            self.assertEqual(json.loads((folder / "dates.json").read_text()), [game["date"]] if rounds else [])
            self.assertEqual(json.loads((folder / "scores.json").read_text()), [validate(game)])
            self.assertEqual(json.loads(self.path.read_text(encoding="utf8")), game)

    def test_recovered_indexes(self):
        game = dict(sample(), scorecard=None, percentile=None)
        for row in game["rounds"]:
            row.update(artifactId=str(row["museumId"]), museum=None, museumId=None, url=None)
        self.path.write_text(json.dumps(game))
        build(self.root)
        folder = self.root / "data/generated"
        self.assertEqual(json.loads((folder / "scores.json").read_text()), [validate(game)])
        self.assertEqual(json.loads((folder / "dates.json").read_text()), [game["date"]])
        self.assertEqual(json.loads((folder / "gallery.json").read_text()), [])

    def test_original_text(self):
        for end in ["", "\n", "\r\n"]:
            card = sample()["scorecard"].rstrip()+end
            game = dict(sample(), scorecard=card)
            validate(game)
            self.assertEqual(game["scorecard"], card)

    def test_invalid_cards(self):
        for change in [dict(percentile=0), dict(score=70001), dict(tiles="R"*10),
                       dict(date="2023-02-29"), dict(rounds=sample()["rounds"][:-1]),
                       dict(scorecard="bad"), dict(version=2)]:
            with self.assertRaises(ValueError):
                validate(dict(sample(), **change))

    def test_invalid_rounds(self):
        for change in [dict(score=1), dict(locationScore=True), dict(distanceKm=-1),
                       dict(guess=dict(lat=91, lng=0, year=0)), dict(round=2),
                       dict(museumId=2), dict(url="https://example.org"),dict(title="unwanted"),
                       dict(score=7100, locationScore=3100),sample()["rounds"][1]]:
            game = sample()
            game["rounds"][0].update(change)
            with self.assertRaises(ValueError):
                validate(game)

    def test_duplicate_or_misfiled(self):
        self.path.write_text(json.dumps(sample()))
        self.path.with_name("copy.json").write_bytes(self.path.read_bytes())
        with self.assertRaises(ValueError):
            load_games(self.root)

    def test_manual_upload(self):
        card = self.root / "2_29"
        raw = sample()["scorecard"].encode("utf8")
        card.write_bytes(raw)
        import_cards(self.root)
        self.assertFalse(card.exists())
        self.assertEqual(json.loads(self.path.read_text(encoding="utf8"))["scorecard"].encode("utf8"), raw)
        card.write_bytes(raw)
        with self.assertRaises(ValueError):
            import_cards(self.root)
        self.assertTrue(card.exists())

    def test_real_games(self):
        self.assertIsInstance(load_games(), dict)

