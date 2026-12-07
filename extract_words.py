"""Extract unique five-letter Macedonian words from MK-dict.txt."""

from pathlib import Path
import unicodedata

ROOT = Path(__file__).resolve().parent
ALPHABET = "абвгдѓежзѕијклљмнњопрстќуфхцчџш"
ORDER = {letter: index for index, letter in enumerate(ALPHABET)}


def main():
    lines = (ROOT / "MK-dict.txt").read_text(encoding="utf-8-sig").splitlines()
    candidates = [unicodedata.normalize("NFC", line.strip()).lower() for line in lines]
    words = sorted(
        {word for word in candidates if len(word) == 5 and all(c in ORDER for c in word)},
        key=lambda word: tuple(ORDER[c] for c in word),
    )
    output = ROOT / "words-5-mk.txt"
    output.write_text("\n".join(words) + "\n", encoding="utf-8")
    print(f"Source entries: {len(lines):,}")
    print(f"Unique five-letter Macedonian words: {len(words):,}")
    print(f"Saved to: {output}")


if __name__ == "__main__":
    main()
