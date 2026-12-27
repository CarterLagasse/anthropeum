"""Validate permanent games without printing their contents."""
import datetime
import json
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


def require(ok):
    if not ok:
        raise ValueError("Invalid game")


def validate_stats(record):
    def bounded(value, low, high, types=(int,)):
        return type(value) in types and low <= value <= high

    def delta(value, maximum):
        return value is None or bounded(value, -maximum, maximum)

    require(delta(record["vsAverage"], 100000))
    rounds = record["rounds"]
    require(isinstance(rounds, list) and len(rounds) == 10)
    for row in rounds:
        require(isinstance(row, dict) and set(row) == {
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
    card = parse_card(game["scorecard"])
    require(type(game["score"]) is int and type(game["percentile"]) is int)
    require(card == dict(date=game["date"], tiles=game["tiles"], score=game["score"], pct=game["percentile"]))
    rows = game["rounds"]
    if rows == []:
        require(game["vsAverage"] is None)
        return card
    validate_stats(game)
    require(sum(r["score"] for r in rows) == game["score"])
    require(len({r["url"] for r in rows}) == 10)
    for i, row in enumerate(rows):
        require(type(row["round"]) is int and row["round"] == i+1)
        museum, identifier = museum_ref(row["url"])
        require(type(row["museumId"]) is type(identifier))
        require((museum, identifier) == (row["museum"], row["museumId"]))
        low, high = BAND[game["tiles"][i]]
        require(low <= row["score"] <= high)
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
    require(games)
    return games


if __name__ == "__main__":
    print(f"Validated {len(load_games())} games.")
