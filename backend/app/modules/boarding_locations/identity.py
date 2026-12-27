import json
from unicodedata import normalize
from uuid import NAMESPACE_URL, uuid5


def inferred_location_id(point: dict) -> str:
    name = " ".join(normalize("NFKC", point["name"]).casefold().split())
    identity = [name, point["kind"], round(point["latitude"] * 100_000),
                round(point["longitude"] * 100_000), point.get("road_side")]
    return str(uuid5(NAMESPACE_URL, "travide:boarding-point:" + json.dumps(identity, ensure_ascii=False)))
