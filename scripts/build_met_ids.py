"""Refresh the compact Met object ID directory shared by all score trackers."""
import json
from pathlib import Path
from urllib.request import urlopen


def encode(ids):
    if not ids or not all(type(n) is int and 0 < n < 100_000_000 for n in ids):
        raise ValueError("Invalid Met object directory")
    bits = bytearray(max(ids) // 8 + 1)
    for n in ids:
        bits[n // 8] |= 1 << (n % 8)
    return bits.hex()


if __name__ == "__main__":
    with urlopen("https://collectionapi.metmuseum.org/public/collection/v1/objects", timeout=60) as response:
        data = json.load(response)
    ids = data["objectIDs"]
    if len(set(ids)) != data["total"] or len(ids) < 400_000:
        raise ValueError("Incomplete Met object directory")
    path = Path(__file__).resolve().parents[1] / "data/reference/met-ids.json"
    path.write_text(json.dumps(encode(ids)) + "\n", encoding="ascii", newline="\n")
    print(f"Indexed {len(ids)} Met object IDs.")
