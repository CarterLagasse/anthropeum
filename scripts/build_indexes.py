"""Regenerate public indexes from validated game records."""
import json
from validate_data import ROOT, load_games


def build(root=ROOT):
    games = load_games(root)
    scores = [dict(date=day, score=g["score"], tiles=g["tiles"], pct=g["percentile"])
              for day, g in games.items()]
    dates = [day for day, g in games.items() if g["rounds"]][::-1]
    gallery = [day for day in dates if any(r["url"] for r in games[day]["rounds"])]
    dest = root / "data/generated"
    dest.mkdir(parents=True, exist_ok=True)
    for name, records in [("scores", scores), ("dates", dates), ("gallery", gallery)]:
        path = dest / (name + ".json")
        path.write_text(json.dumps(records, indent=2) + "\n", encoding="utf8", newline="\n")
    print(f"Indexed {len(scores)} scores and {len(dates)} detailed games.")


if __name__ == "__main__":
    build()
