"""Write public/data/topics.json: an unofficial topic for each of the 300 general questions."""

import json
from pathlib import Path

TOPICS = {
    "rights": ("Basic rights & constitution", "1,2,4,6-12,14-19,262,281,292"),
    "state": (
        "State & institutions",
        (
            "3,13,21,22,24-27,29-34,37-40,42,46-49,51-58,60-65,67-75,77,80-92,98,102,103,"
            "131,212-214,216"
        ),
    ),
    "elections": (
        "Elections & parties",
        "5,20,28,41,43,44,76,78,79,93,94,105-110,112-117,119-130,133,134,282",
    ),
    "law": (
        "Law, courts & authorities",
        "96,111,136-148,150,243,245,246,251,263,274,276,280,283,290",
    ),
    "work": (
        "Work, economy & social security",
        "23,35,36,45,50,97,99-101,104,135,171,250,256,259,277,278,284-287,289,291",
    ),
    "ns": (
        "Nazi era, Jewish life & Israel",
        "59,66,118,149,152-164,170,179,182,184,206,220,288",
    ),
    "postwar": (
        "Post-war, GDR & reunification",
        "151,165-169,172,174-178,180,181,183,185-193,194-205,207-211,215,217-219,228,298-300",
    ),
    "europe": ("Germany in Europe", "173,221-227,229-240"),
    "society": (
        "Family, education & daily life",
        "95,132,241,242,244,247-249,252-255,257,258,260,261,264-273,275,279,293-297",
    ),
}


def expand(spec):
    for part in spec.split(","):
        first, _, last = part.partition("-")
        yield from range(int(first), int(last or first) + 1)


def main():
    by_question = {}
    for key, (_, spec) in TOPICS.items():
        for number in expand(spec):
            assert number not in by_question, f"question {number} listed twice"
            by_question[number] = key
    missing = sorted(set(range(1, 301)) - set(by_question))
    assert not missing and len(by_question) == 300, missing
    labels = {key: label for key, (label, _) in TOPICS.items()}
    labels["regional"] = "Your federal state"
    out = {"labels": labels, "questions": {str(n): by_question[n] for n in sorted(by_question)}}
    path = Path(__file__).parent.parent / "public" / "data" / "topics.json"
    path.write_text(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    main()
