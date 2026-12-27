"""Convert manually uploaded M_D share cards into canonical daily games."""
import json
import re
from validate_data import ROOT, load_games, parse_card, validate


def import_cards(root=ROOT):
    paths = [p for p in root.iterdir() if p.is_file() and re.fullmatch(r"[0-9]+_[0-9]+", p.name)]
    if not paths:
        return
    pending = {}
    for source in paths:
        text = source.read_bytes().decode("utf8")
        card = parse_card(text)
        day = card["date"]
        record = dict(version=1, date=day, score=card["score"], percentile=card["pct"],
                      tiles=card["tiles"], scorecard=text, vsAverage=None, rounds=[])
        validate(record)
        target = root / "data/games" / day[:4] / (day + ".json")
        if target.exists() or target in pending:
            raise ValueError(f"Game already exists for {day}. Existing game and uploaded card preserved.")
        pending[target] = (source, record)
    for target, (_, record) in pending.items():
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("x", encoding="utf8", newline="\n") as dest:
            dest.write(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
    load_games(root)
    for source, _ in pending.values():
        source.unlink()
    print(f"Converted {len(pending)} share cards.")


if __name__ == "__main__":
    import_cards()
