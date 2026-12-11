"""Build public/data/questions.json and public/img/ from the official BAMF PDF.

The PDF has no answer key, so the correct option comes from data/answer-key.json.

Usage: python extract_catalog.py CATALOG.pdf PROJECT_DIR

CATALOG.pdf is downloaded first if it does not exist.
"""

import json
import re
import sys
import time
import urllib.request
from pathlib import Path

import pymupdf
from PIL import Image

STATES = {
    "Baden-Württemberg": "BW",
    "Bayern": "BY",
    "Berlin": "BE",
    "Brandenburg": "BB",
    "Bremen": "HB",
    "Hamburg": "HH",
    "Hessen": "HE",
    "Mecklenburg-Vorpommern": "MV",
    "Niedersachsen": "NI",
    "Nordrhein-Westfalen": "NW",
    "Rheinland-Pfalz": "RP",
    "Saarland": "SL",
    "Sachsen": "SN",
    "Sachsen-Anhalt": "ST",
    "Schleswig-Holstein": "SH",
    "Thüringen": "TH",
}
CATALOG_URL = (
    "https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/"
    "gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile"
)
CHECKBOXES = (chr(0xF0A3), chr(0x25A1))  # Wingdings box and plain box


def join(parts):
    text = ""
    for part in parts:
        part = part.strip()
        # Rejoin words split at a line end ("Bundes-" + "land").
        if re.search(r"\w-$", text) and part[:1].islower() and not re.match(r"(und|oder)\b", part):
            text = text[:-1] + part
        else:
            text = f"{text} {part}".strip()
    return re.sub(r"\s+", " ", text)


def lines_of(page):
    out = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            text = "".join(span["text"] for span in line["spans"]).strip()
            if text and not text.startswith("Seite "):
                out.append((line["bbox"], text))
    # Group lines sharing a row (a checkbox and its text), then order left to right.
    rows = []
    for item in sorted(out, key=lambda item: item[0][1] + item[0][3]):
        centre = (item[0][1] + item[0][3]) / 2
        if rows and centre - rows[-1][0] < 5:
            rows[-1][1].append(item)
        else:
            rows.append((centre, [item]))
    return [item for _, row in rows for item in sorted(row, key=lambda item: item[0][0])]


def parse(doc):
    questions, current, state = [], None, None
    for page_no, page in enumerate(doc):
        if page_no == 0:
            continue
        for bbox, text in lines_of(page):
            heading = re.match(r"Fragen für das Bundesland (.+)", text)
            number = re.fullmatch(r"Aufgabe (\d+)", text)
            if heading:
                state, current = STATES[heading.group(1).strip()], None
            elif text.startswith("Teil "):
                current = None
            elif number:
                n = int(number.group(1))
                current = {
                    "id": f"{state}-{n}" if state else str(n),
                    "state": state,
                    "number": n,
                    "stem": [],
                    "options": [],
                    "page": page_no,
                    "top": bbox[1],
                }
                questions.append(current)
            elif current is not None:
                if text.startswith(CHECKBOXES):
                    rest = text.lstrip("".join(CHECKBOXES)).strip()
                    current["options"].append([rest] if rest else [])
                elif current["options"]:
                    current["options"][-1].append(text)
                elif not re.fullmatch(r"(Bild \d\s*)+", text):
                    current["stem"].append(text)
    return questions


def picture(doc, question, following):
    """Return the clip holding a question's pictures and their captions, or None."""
    page = doc[question["page"]]
    bottom = page.rect.height
    if following and following["page"] == question["page"]:
        bottom = following["top"]
    boxes = [
        pymupdf.Rect(info["bbox"])
        for info in page.get_image_info()
        if question["top"] <= info["bbox"][1] < bottom and info["bbox"][1] > 125
    ]
    if not boxes:
        return None
    clip = boxes[0]
    for box in boxes[1:]:
        clip |= box
    for bbox, text in lines_of(page):
        is_caption = re.fullmatch(r"(Bild \d\s*)+", text) and not text.startswith(CHECKBOXES)
        # Captions under the pictures; x=143 is the column of the answer options.
        if is_caption and clip.y1 - 5 <= bbox[1] <= clip.y1 + 45 and round(bbox[0]) != 143:
            clip |= pymupdf.Rect(bbox)
    return clip + (-4, -4, 4, 4)


def catalog_info(doc):
    """The edition shown in the app's About section, read from the title page."""
    edition = re.search(r"Stand:\s*(\d{2}\.\d{2}\.\d{4})", doc[0].get_text())
    assert edition, "no 'Stand: DD.MM.YYYY' on the first page"
    return {"edition": edition.group(1), "url": CATALOG_URL}


def download(path):
    request = urllib.request.Request(CATALOG_URL, headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(1, 5):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                content = response.read()
            break
        except OSError as error:  # includes URLError and dropped connections
            if attempt == 4:
                sys.exit(f"Download failed ({error}). Try again, or save the PDF as {path}.")
            print(f"Download failed, retrying ({error})")
            time.sleep(5 * attempt)
    if not content.startswith(b"%PDF"):
        sys.exit(f"The download is not a PDF. Save the catalogue as {path} by hand.")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(content)


def report_changes(old, new):
    """The answer key is tied to question ids, so changed wording needs a human check."""
    before = {q["id"]: (q["question"], q["options"]) for q in old}
    changed = [
        q["id"] for q in new if before and before.get(q["id"]) != (q["question"], q["options"])
    ]
    unanswered = [q["id"] for q in new if q["correct"] is None]
    if changed:
        print("WARNING: wording changed, check the answer key and explanations for:", changed)
    if unanswered:
        print("WARNING: no answer in data/answer-key.json for:", unanswered)
    if not changed and not unanswered:
        print(f"{len(new)} questions extracted, wording unchanged.")
    return not changed and not unanswered


def main(pdf, root):
    root, pdf = Path(root), Path(pdf)
    if not pdf.exists():
        print("Downloading the catalogue from bamf.de ...")
        download(pdf)
    target = root / "public" / "data" / "questions.json"
    old = json.loads(target.read_text()) if target.exists() else []
    (root / "public" / "img").mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(pdf)
    parsed = parse(doc)
    key_file = root / "data" / "answer-key.json"
    key = json.loads(key_file.read_text()) if key_file.exists() else {}
    out = []
    for index, q in enumerate(parsed):
        following = parsed[index + 1] if index + 1 < len(parsed) else None
        item = {
            "id": q["id"],
            "state": q["state"],
            "number": q["number"],
            # The PDF repeats the number inside two questions.
            "question": join(q["stem"]).removeprefix(f"{q['number']}. "),
            "options": [join(o) for o in q["options"]],
            "correct": key.get(q["id"]),
            "image": None,
        }
        assert len(item["options"]) == 4 and all(item["options"]) and item["question"], item
        clip = picture(doc, q, following)
        if clip:
            item["image"] = f"img/{q['id']}.webp"
            pix = doc[q["page"]].get_pixmap(clip=clip, dpi=150)
            # The app reserves this space before the picture has loaded.
            item["width"], item["height"] = pix.width, pix.height
            shot = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            shot.save(root / "public" / item["image"], "WEBP", quality=85, method=6)
        out.append(item)
    assert len(out) == 460, len(out)
    target.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    info = json.dumps(catalog_info(doc), indent=1) + "\n"
    (root / "public" / "data" / "catalog.json").write_text(info)
    if not report_changes(old, out):
        sys.exit("Review the changes (git diff) and commit them before publishing.")


if __name__ == "__main__":
    main(*sys.argv[1:3])
