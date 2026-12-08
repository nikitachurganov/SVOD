import unicodedata

# A person's name is words of letters joined by a hyphen or an apostrophe:
# «Иванов», «Анна-Мария», «О'Коннор». Digits, dots, emoji and other symbols are not names.
_JOINERS = "-'’"


def normalize_name_part(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = " ".join(value.strip().split())
    return normalized or None


def _script(char: str) -> str:
    # «CYRILLIC SMALL LETTER A» -> «CYRILLIC», «LATIN CAPITAL LETTER A» -> «LATIN»
    return unicodedata.name(char, "").split(" ", 1)[0]


def validate_person_name_part(value: str | None) -> str | None:
    """Raise ValueError when the text is not a believable first, last or middle name.

    Rules (the same as in src/shared/utils/personName.ts):
    only letters, spaces, hyphens and apostrophes; starts and ends with a letter;
    at least two letters; no sign doubled; no letter three times in a row;
    one word is written in one alphabet.
    """
    if value is None:
        return None
    if sum(c.isalpha() for c in value) < 2:
        raise ValueError("Name must contain at least two letters.")
    if any(not (c.isalpha() or c == " " or c in _JOINERS) for c in value):
        raise ValueError("Name may contain only letters, spaces, hyphens and apostrophes.")
    if not value[0].isalpha() or not value[-1].isalpha():
        raise ValueError("Name must start and end with a letter.")
    if any(not a.isalpha() and not b.isalpha() for a, b in zip(value, value[1:])):
        raise ValueError("Name must not have two signs in a row.")
    lowered = value.lower()
    if any(a == b == c and a.isalpha() for a, b, c in zip(lowered, lowered[1:], lowered[2:])):
        raise ValueError("Name must not repeat one letter three times in a row.")
    for word in value.replace("-", " ").replace("'", " ").replace("’", " ").split():
        if {"CYRILLIC", "LATIN"} <= {_script(c) for c in word}:
            raise ValueError("Write each part of the name in one alphabet.")
    return value


def build_display_name(
    *,
    last_name: str,
    first_name: str,
    middle_name: str | None = None,
) -> str:
    parts = [last_name.strip(), first_name.strip()]
    if middle_name:
        trimmed_middle = middle_name.strip()
        if trimmed_middle:
            parts.append(trimmed_middle)
    return " ".join(parts)
