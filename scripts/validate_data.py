"""Validate permanent games without printing their contents."""
import datetime
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TILES = {'🟦': 'B', '🟩': 'G', '🟨': 'Y', '🟥': 'R'}
BAND = {'B': (9000, 10000), 'G': (6000, 8999), 'Y': (3000, 5999), 'R': (0, 2999)}


def parse_card(text):
    """Return one game, or raise ValueError saying what is wrong with the file."""
    require(isinstance(text, str))
    lines = text.splitlines()
    if len(lines) != 3:
        raise ValueError('expected 3 lines')
    date = re.search(r'·\s*([A-Z][a-z]{2} \d{1,2} \d{4})', lines[0])
    result = re.match(r'\s*([\d,]+)\s*·\s*top (\d+)%', lines[2])
    tiles = ''.join(TILES[c] for c in lines[1] if c in TILES)
    if not date or not result or len(tiles) != 10:
        raise ValueError('could not read the date, tiles or score')
    score = int(result.group(1).replace(',', ''))
    low = sum(BAND[t][0] for t in tiles)
    high = sum(BAND[t][1] for t in tiles)
    if not low <= score <= high:
        raise ValueError('score outside tile bands')
    require(0 <= int(result[2]) <= 100)
    return dict(date=datetime.datetime.strptime(date.group(1), '%b %d %Y').date().isoformat(),
                tiles=tiles, score=score, pct=int(result.group(2)))


def bounded(value, low, high, types=(int,)):
    return type(value) in types and low <= value <= high


def validate_answer(answer, guess, distance):
    require(isinstance(answer, dict) and bool(answer))
    require(set(answer) <= {"polity", "culture", "inside", "beginYear", "endYear", "pin", "outline"})
    for key in ("polity", "culture"):
        if key in answer:
            value = answer[key]
            require(isinstance(value, str) and value.strip() and len(value) <= 200)
    if "inside" in answer:
        require(isinstance(answer["inside"], bool) and (not answer["inside"] or distance == 0))
    if "beginYear" in answer or "endYear" in answer:
        require(bounded(answer.get("beginYear"), -10000000, 10000000))
        require(bounded(answer.get("endYear"), answer["beginYear"], 10000000))
    if "outline" in answer:
        polygons = answer["outline"]
        require(isinstance(polygons, list) and 1 <= len(polygons) <= 200)
        require(all(isinstance(p, str) for p in polygons) and sum(map(len, polygons)) <= 20000)
        for polygon in polygons:
            for ring in polygon.split(";"):
                pairs = ring.split(" ")
                require(len(pairs) >= 3)
                for pair in pairs:
                    require(re.fullmatch(r"-?[0-9]{1,5},-?[0-9]{1,4}", pair))
                    x, y = map(int, pair.split(","))
                    require(abs(x) <= 18000 and abs(y) <= 9000)
    if "pin" in answer:
        pin = answer["pin"]
        require(answer.get("inside") is False and isinstance(pin, dict) and set(pin) == {"lat", "lng"})
        require(bounded(pin["lat"], -90, 90, (int, float)) and bounded(pin["lng"], -180, 180, (int, float)))
        lat, lon = map(math.radians, (pin["lat"], pin["lng"]))
        a, b = map(math.radians, (guess["lat"], guess["lng"]))
        h = math.sin((lat-a)/2)**2 + math.cos(lat)*math.cos(a)*math.sin((lon-b)/2)**2
        require(abs(12742 * math.asin(math.sqrt(min(1, h))) - distance) <= 0.1)


def require(ok):
    if not ok:
        raise ValueError("Invalid game")


def validate_stats(record):
    def delta(value, maximum):
        return value is None or bounded(value, -maximum, maximum)

    require(delta(record["vsAverage"], 100000))
    rounds = record["rounds"]
    require(isinstance(rounds, list) and len(rounds) == 10)
    for row in rounds:
        require(isinstance(row, dict) and set(row) - {'answer', 'artifactId'} == {
            "round", "url", "museum", "museumId", "score", "locationScore", "timeScore", "distanceKm", "yearError", "guess", "vsAverage"
        })
        require(bounded(row["locationScore"], 0, 5000) and bounded(row["timeScore"], 0, 5000))
        require(bounded(row["score"], 0, 10000) and row["score"] == row["locationScore"] + row["timeScore"])
        require(bounded(row["distanceKm"], 0, 20100, (int, float)))
        require(bounded(row["yearError"], 0, 10000000, (int, float)))
        require(delta(row["vsAverage"], 10000))
        guess = row["guess"]
        require(isinstance(guess, dict) and set(guess) == {"lat", "lng", "year"})
        require(bounded(guess["lat"], -90, 90, (int, float)))
        require(bounded(guess["lng"], -180, 180, (int, float)))
        require(bounded(guess["year"], -10000000, 10000000))
        if "answer" in row:
            validate_answer(row["answer"], guess, row["distanceKm"])



def museum_ref(url):
    met = re.fullmatch(r"https://www\.metmuseum\.org/art/collection/search/([1-9][0-9]{0,9})", url)
    if met:
        return "met", int(met[1])
    cma = re.fullmatch(r"https://www\.clevelandart\.org/art/([A-Za-z0-9][\w.-]*)", url, re.ASCII)
    require(cma)
    return "cleveland", cma[1]


def validate(game):
    require(isinstance(game, dict))
    require(set(game) == {"version", "date", "score", "percentile", "tiles", "scorecard", "vsAverage", "rounds"})
    require(type(game["version"]) is int and game["version"] == 1)
    require(type(game["score"]) is int)
    if game["scorecard"] is None:
        require(game["percentile"] is None and len(game["rounds"]) == 10)
        require(datetime.date.fromisoformat(game["date"]).isoformat() == game["date"])
        require(re.fullmatch("[BGYR]{10}", game["tiles"]))
        card = dict(date=game["date"], tiles=game["tiles"], score=game["score"], pct=None)
    else:
        card = parse_card(game["scorecard"])
        require(type(game["percentile"]) is int)
    require(card == dict(date=game["date"], tiles=game["tiles"], score=game["score"], pct=game["percentile"]))
    rows = game["rounds"]
    if rows == []:
        require(game["vsAverage"] is None)
        return card
    validate_stats(game)
    require(sum(r["score"] for r in rows) == game["score"])
    identifiers = set()
    for i, row in enumerate(rows):
        require(type(row["round"]) is int and row["round"] == i+1)
        if row["url"] is None:
            key = row.get("artifactId")
            require(isinstance(key, str) and key.strip() and len(key) <= 150)
            require(row["museum"] is None and row["museumId"] is None)
            identifiers.add(("unresolved", key))
        else:
            require("artifactId" not in row and isinstance(row["url"], str))
            museum, identifier = museum_ref(row["url"])
            identifiers.add((museum, identifier))
            require(type(row["museumId"]) is type(identifier))
            require((museum, identifier) == (row["museum"], row["museumId"]))
        low, high = BAND[game["tiles"][i]]
        require(low <= row["score"] <= high)
    require(len(identifiers) == 10)
    return card


def load_games(root=ROOT):
    folder = root / "data/games"
    games = {}
    for path in sorted(folder.rglob("*.json")):
        try:
            game = json.loads(path.read_text(encoding="utf8"))
            card = validate(game)
            day = card["date"]
            require(path == folder / day[:4] / (day + ".json") and day not in games)
            games[day] = game
        except (ValueError, TypeError, KeyError, AttributeError, IndexError):
            raise ValueError(f"Invalid or duplicate game file {path.name}") from None
    return games


if __name__ == "__main__":
    print(f"Validated {len(load_games())} games.")
