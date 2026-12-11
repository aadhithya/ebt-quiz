"""Write public/data/explanations.{de,en}.json, keyed by official question id.

Source: https://github.com/kailashbuki/einbuergerungstest (MIT). That project numbers
questions differently, so records are matched on question and option wording.

Usage: python tools/import_explanations.py PATH_TO_CHECKOUT
"""

import json
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

DATA = Path(__file__).parent.parent / "public" / "data"


def norm(text):
    return re.sub(r"[^a-z0-9äöüß]", "", text.lower())


def same_option(a, b):
    """Score two options. Sources differ on the order of "Ministerin/Minister"."""
    a, b = (re.sub(r"^Bild ", "", option) for option in (a, b))
    sorted_a, sorted_b = (
        " ".join(sorted(norm(word) for word in re.split(r"[\s/]+", option))) for option in (a, b)
    )
    return max(similarity(a, b), SequenceMatcher(None, sorted_a, sorted_b).ratio())


def option_set(options):
    return sorted(re.sub(r"^bild", "", norm(option)) for option in options)


def similarity(a, b):
    return SequenceMatcher(None, norm(a), norm(b)).ratio()


def score(q, other):
    options = similarity(
        "".join(option_set(q["options"])), "".join(option_set(other["options"].values()))
    )
    return options + similarity(q["question"], other["question"])


def match(ours, theirs):
    """Map each of our ids to exactly one of their ids."""
    mapping = {}
    for q in ours:
        same_state = [t for t in theirs if t.get("state") == q["state"]]

        best = max(same_state, key=lambda t, q=q: score(q, t))
        mapping[q["id"]] = best["id"]
        # The match is only trusted if both sources mark the same option as correct.
        answer = best["options"][best["solution"]]
        closest = max(range(4), key=lambda i: same_option(q["options"][i], answer))
        assert closest == q["correct"], (q["id"], q["question"], answer)
    assert len(set(mapping.values())) == len(ours), "two questions matched the same record"
    return mapping


def main(checkout):
    source = Path(checkout) / "src" / "data"
    ours = json.loads((DATA / "questions.json").read_text())
    theirs = json.loads((source / "questions.json").read_text())
    mapping = match(ours, theirs)
    for language in ("de", "en"):
        texts = json.loads((source / "help" / f"{language}.json").read_text())
        out = {ident: texts[other]["explanation"].strip() for ident, other in mapping.items()}
        path = DATA / f"explanations.{language}.json"
        path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
