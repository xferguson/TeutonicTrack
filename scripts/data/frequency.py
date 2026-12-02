"""Look up Zipf word frequencies for every form in data/words/words.json.

Usage (needs `pip install wordfreq`, run on demand, not on every build):
    python3 scripts/data/frequency.py

Writes data/words/frequency.json: {word id: {language: zipf}}.
wordfreq has no Afrikaans data, so `af` is left out.
A word with no reading in a language is left out for that language.
Data: wordfreq (Robyn Speer), built from OpenSubtitles, Wikipedia, news, books and the web (CC BY-SA 4.0 for the data).
"""
import json
import re
import sys

from wordfreq import zipf_frequency

LANGS = ["en", "de", "nl", "sv", "nb", "da", "is"]


def lookup_text(pos: str, lang: str, text: str) -> str:
    text = re.sub(r"\([^)]*\)", " ", text)  # drop bracketed parts, e.g. "(zich) vermaken"
    if pos == "verb" and lang == "en":
        text = re.sub(r"^to\s+", "", text)
    return " ".join(text.split())


def main() -> None:
    with open("data/words/words.json", encoding="utf-8") as f:
        words = json.load(f)
    out = {}
    for w in words:
        readings = {}
        for lang in LANGS:
            text = lookup_text(w["pos"], lang, w["forms"][lang]["text"])
            z = zipf_frequency(text, lang) if text else 0.0
            if z > 0:
                readings[lang] = round(z, 2)
        out[w["id"]] = readings
    with open("data/words/frequency.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=0, sort_keys=True)
        f.write("\n")
    print(f"wrote {len(out)} entries to data/words/frequency.json", file=sys.stderr)


if __name__ == "__main__":
    main()
