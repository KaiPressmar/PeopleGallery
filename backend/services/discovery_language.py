"""Local interpretation of photo requests in German and English.

Extract verifiable constraints before handing the free description to visual
search. Never promote a guessed identity to a filter. Date expressions are
evaluated on each search so relative periods also work in saved searches.
"""

from __future__ import annotations

import calendar
import re
import unicodedata
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class Intent:
    start: str | None = None
    end: str | None = None
    months: tuple[int, ...] = ()
    include: tuple[str, ...] = ()
    exclude: tuple[str, ...] = ()
    people: tuple[str, ...] = ()
    any_people: tuple[str, ...] = ()
    without_people: tuple[str, ...] = ()
    ambiguous: tuple[str, ...] = ()
    without_terms: tuple[str, ...] = ()
    subject: str = ""
    literal: str = ""
    count: int | None = None
    highlights: bool = False


_MONTHS = {
    alias: number
    for number, variants in enumerate(
        (
            "january januar jan",
            "february februar feb",
            "march märz maerz mar mär",
            "april apr",
            "may mai",
            "june juni jun",
            "july juli jul",
            "august aug",
            "september sept sep",
            "october oktober oct okt",
            "november nov",
            "december dezember dec dez",
        ),
        1,
    )
    for alias in variants.split()
}
_PERIODS = {
    **{name: (month,) for name, month in _MONTHS.items()},
    **{
        word: months
        for variants, months in (
            ("winter", (12, 1, 2)),
            ("frühling fruehling frühjahr spring", (3, 4, 5)),
            ("sommer summer", (6, 7, 8)),
            ("herbst fall autumn", (9, 10, 11)),
        )
        for word in variants.split()
    },
}
_PREVIOUS = set(
    "last previous vergangenen vergangene vergangenes vergangenem vergangener letzter letzten letzte letztes letztem".split()
)
_CURRENT = set("this diesen dieses diese diesem dieser aktuellen aktuelle aktuelles".split())
_UNITS = {
    alias: unit
    for unit, names in (
        ("day", "tag tage tagen day days"),
        ("week", "woche wochen week weeks"),
        ("weekend", "wochenende wochenendes weekend"),
        ("month", "monat monate monaten month months"),
        ("year", "jahr jahre jahren jahres year years"),
    )
    for alias in names.split()
}
_NUMBERS = {
    alias: number
    for number, forms in enumerate(
        (
            "eins einen einem ein one",
            "zwei two",
            "drei three",
            "vier four",
            "fünf fuenf five",
            "sechs six",
            "sieben seven",
            "acht eight",
            "neun nine",
            "zehn ten",
            "elf eleven",
            "zwölf twelve",
        ),
        1,
    )
    for alias in forms.split()
}
_WEEKDAYS = {
    alias: day
    for day, forms in enumerate(
        (
            "monday montag",
            "tuesday dienstag",
            "wednesday mittwoch",
            "thursday donnerstag",
            "friday freitag",
            "saturday samstag",
            "sunday sonntag",
        )
    )
    for alias in forms.split()
}


def _number(word):
    return int(word) if re.fullmatch(r"[1-9]\d{0,2}", word) else _NUMBERS.get(word)


_DAY_OFFSETS = {"today": 0, "heute": 0, "yesterday": 1, "gestern": 1, "vorgestern": 2}
_YEAR = re.compile(r"(?:18|19|20|21)\d\d")
_NUMERIC_DATE = re.compile(r"\d{4}-\d{1,2}(?:-\d{1,2})?|\d{1,2}\.\d{1,2}\.\d{4}")
_TOKEN = re.compile(
    r'"[^"]+"|„[^“]+“|“[^”]+”|«[^»]+»|\d{4}-\d{1,2}(?:-\d{1,2})?\b|\d{1,2}\.\d{1,2}\.\d{4}\b|\d{4}(?=[-–—]\d{4})|[-–—&]|\w+(?:[.\'’\-]\w+)*',
    re.UNICODE,
)
_FILE = re.compile(r"\S+\.(?:jpe?g|jfif|heif|heic|gif|png|avif|webp|tiff?|bmp|mov|mp4)", re.I)
_QUOTE = set('"„“«')


def _month_bounds(year: int, months: tuple[int, ...]):
    last = months[-1]
    end_year = year + int(last < months[0])
    return date(year, months[0], 1), date(end_year, last, calendar.monthrange(end_year, last)[1])


def _relative(today: date, unit: str, previous: bool, n: int | None):
    """Last week means the previous calendar week. Last N weeks roll through today."""
    if n:
        if unit in ("day", "week"):
            return today - timedelta(days=n * (7 if unit == "week" else 1) - 1), today
        if unit in ("month", "year"):
            y, m = divmod(today.year * 12 + today.month - 1 - n * (12 if unit == "year" else 1), 12)
            day = min(today.day, calendar.monthrange(y, m + 1)[1])
            return date(y, m + 1, day), today
    if unit == "weekend":
        saturday = today + timedelta(days=5 - today.weekday())
        if previous:
            saturday -= timedelta(days=7)
        return saturday, saturday + timedelta(days=1)
    if unit == "week":
        monday = today - timedelta(days=today.weekday() + 7 * previous)
        return monday, monday + timedelta(days=6)
    if unit == "month":
        y, m = divmod(today.year * 12 + today.month - 1 - previous, 12)
        return _month_bounds(y, (m + 1,))
    if unit == "year":
        year = today.year - previous
        return date(year, 1, 1), date(year, 12, 31)
    day = today - timedelta(days=int(previous))
    return day, day


def _period(words: list[str], today: date):
    """Return consumed tokens, first day, last day, or recurring month numbers."""
    first, second, third = words[:3]
    if first in _DAY_OFFSETS:
        day = today - timedelta(days=_DAY_OFFSETS[first])
        return 1, day, day, ()
    if first in ("wochenende", "weekend"):
        return 1, *_relative(today, "weekend", today.weekday() < 5, None), ()
    if first == "day" and second == "before" and third == "yesterday":
        day = today - timedelta(days=2)
        return 3, day, day, ()
    if first in ("letztesjahr", "lastyear"):
        return 1, *_relative(today, "year", True, None), ()
    if first in _PREVIOUS or first in _CURRENT or first == "past":
        previous = first not in _CURRENT
        number = _number(second)
        if second in _WEEKDAYS:
            days = today.weekday() - _WEEKDAYS[second]
            day = today - timedelta(days=(days % 7 or 7) if previous else days)
            return 2, day, day, ()
        unit = _UNITS.get(third if number else second)
        if unit:
            return 3 if number else 2, *_relative(today, unit, previous, number), ()
        if second in _PERIODS:
            months = _PERIODS[second]
            year = today.year
            if previous:
                # Winter spans two calendar years. Select the most recent completed period.
                while _month_bounds(year, months)[1] >= today:
                    year -= 1
            elif months[-1] < months[0] and today.month <= months[-1]:
                year -= 1
            return 2, *_month_bounds(year, months), ()
    if _NUMERIC_DATE.fullmatch(first):
        if "." in first:
            day, month, year = map(int, first.split("."))
        else:
            year, month, *rest = map(int, first.split("-"))
            if not rest:
                return 1, *_month_bounds(year, (month,)), ()
            day = rest[0]
        stamp = date(year, month, day)
        return 1, stamp, stamp, ()
    if _YEAR.fullmatch(first):
        return 1, date(int(first), 1, 1), date(int(first), 12, 31), ()
    if first in _MONTHS or second in _MONTHS:
        month, ordinal = (first, second) if first in _MONTHS else (second, first)
        digits = re.fullmatch(r"(\d{1,2})(?:st|nd|rd|th)?", ordinal)
        if digits and _YEAR.fullmatch(third):
            stamp = date(int(third), _MONTHS[month], int(digits[1]))
            return 3, stamp, stamp, ()
    if first in _PERIODS:
        months = _PERIODS[first]
        if _YEAR.fullmatch(second):
            return 2, *_month_bounds(int(second), months), ()
        if (
            second in ("bis", "to", "through", "-", "–", "—", "and", "und")
            and third in _MONTHS
            and _YEAR.fullmatch(words[3])
        ):
            return 4, *_month_bounds(int(words[3]), (months[0], _MONTHS[third])), ()
        if second in ("bis", "to", "through", "-", "–", "—") and third in _MONTHS:
            length = (_MONTHS[third] - months[0]) % 12 + 1
            return 3, None, None, tuple((months[0] + i - 1) % 12 + 1 for i in range(length))
        return 1, None, None, months
    return None


_KINDS = {
    word: kind
    for kind, words in {
        "screenshot": "screenshots screenshot bildschirmfoto bildschirmfotos bildschirmaufnahme bildschirmaufnahmen",
        "document": "documents document dokumente dokumenten dokument receipts receipt belege beleg rechnung rechnungen",
        "chat": "whatsapp telegram signal messenger chat chats chatbilder chatfotos",
        "favorite": "favoriten favorit lieblingsfotos lieblingsbilder favorites favourites favorite favourite starred",
        "portrait": "hochformat hochkant portrait vertical",
        "blurry": "unscharf unscharfe unscharfen verschwommen verschwommene verschwommenen blurry blurred",
        "dark": "dunkel dunkle dunklen unterbelichtet unterbelichtete dark underexposed",
        "bright": "hell helle hellen überbelichtet überbelichtete bright overexposed",
        "undated": "undated undatiert undatierte undatierten",
        "stacked": "stapel stapeln serienaufnahmen bildserien bursts stacks stacked duplicates duplikate",
    }.items()
    for word in words.split()
}
_PHRASES = {
    "noAlbum": (
        "in keinem album",
        "nicht in einem album",
        "nicht im album",
        "ohne album",
        "not in an album",
        "not in any album",
        "not in albums",
        "without album",
        "without an album",
    ),
    "noLocation": (
        "ohne gps",
        "ohne ort",
        "ohne standort",
        "ohne ortsdaten",
        "without gps",
        "without location",
        "no location",
        "missing location",
    ),
    "undated": ("ohne datum", "ohne aufnahmedatum", "without date", "without a date", "no date", "missing date"),
    "lowres": ("low resolution", "geringe auflösung", "niedrige auflösung", "niedriger auflösung"),
    "live": ("live photos", "live photo", "live fotos", "live foto", "live-foto", "live-fotos"),
    "screenshot": ("screen shots", "screen captures"),
    "chat": ("whatsapp-bilder", "whatsapp-fotos", "messenger-bilder"),
    "portrait": ("im hochformat", "in portrait orientation"),
    "favorite": ("mit herz", "mit einem herz"),
    "blurry": ("out of focus",),
}
_PHRASE_KEYS = {tuple(phrase.split()): kind for kind, terms in _PHRASES.items() for phrase in terms}
_NEGATIVE = set(
    "ohne nicht keine keinen kein keiner keinerlei without no not except excluding exclude außer ausser".split()
)
_JOINERS = set("or oder and und & sowie the die den der".split())
_BEST = set("beste besten bestes schönste schönsten schönstes highlights highlight top best nicest".split())
_FILLERS = set(
    """
    hätte gern gerne zeig zeige zeigt zeigen findest finde finden such suche suchen möchtest möchte will gib gibst bitte
    mir ich wir mein meine meinen meinem meiner unsere unseren unser alle alles nur auch denn mal doch
    du kannst könntest kann hast wo sind ist was welche welchen aufnahmen aufnahme aufgenommene aufgenommen gemacht habe hab hat haben wurden
    foto fotos bild bilder bildern photos photo pics pictures picture shots images image snapshots
    show give get find search looking want see me my our can could you please all the just only some
    for are is do have where i we of taken featuring together zusammen gemeinsam darauf drauf davon denen sehen
    that were was took got would like everything
    mit von vom aus im am dem der die den das des einer einem einen ein eine in beim bei ausm
    and und oder or with aber but & sowie between zwischen from to bis through on at during an a
    - – —
""".split()
)


def _words(text: str):
    return [word.casefold() for word in _TOKEN.findall(unicodedata.normalize("NFC", text))]


def _longest(lexicon, words, size):
    for n in range(min(len(words), size), 0, -1):
        match = lexicon.get(tuple(words[:n]))
        if match:
            return match, n
    return None, 0


def _names(names: Iterable[str]):
    aliases = defaultdict(set)
    for name in names:
        parts = tuple(_words(name))
        if parts:
            aliases[parts].add(name)
            aliases[parts[:1]].add(name)
    return aliases


def interpret(text: str, names: Iterable[str] = (), *, today: date | None = None) -> Intent:
    """Parse a request without transmitting or retaining the query or library names."""
    today = today or date.today()
    text = unicodedata.normalize("NFC", text.strip())
    if not text:
        return Intent()
    raw = _TOKEN.findall(text)
    if not raw or _FILE.fullmatch(text):
        return Intent(literal=text)
    tokens = [word.casefold() for word in raw]
    aliases = _names(names)
    max_alias = max(map(len, aliases), default=0)
    people, excluded, ambiguous, without, include, exclude = [], [], [], [], [], []
    description, literal, months = [], [], []
    highlights = False
    limit = None
    start = end = None
    negative = alternatives = False
    pos = 0
    while pos < len(tokens):
        rest = tokens[pos : pos + max(4, max_alias)] + [""] * 4
        word = rest[0]
        previous = tokens[pos - 1] if pos else ""
        phrase, phrase_size = _longest(_PHRASE_KEYS, rest, 4)
        alias, name_size = _longest(aliases, rest, max_alias)
        number = _number(word)
        # "without A and B" applies to both objects, but "without A at the beach"
        # must leave the visual phrase positive.
        if negative and word not in _JOINERS and previous not in _NEGATIVE | _JOINERS:
            # Keep an unknown negative phrase together until its next clause.
            if not without or raw[pos - 1] != without[-1] or word in _FILLERS:
                negative = False
        size = 1
        if word[0] in _QUOTE or _FILE.fullmatch(word):
            value = raw[pos][1:-1] if word[0] in _QUOTE else raw[pos]
            (without if negative else literal).append(value)
        elif phrase:
            size = phrase_size
            (exclude if negative else include).append(phrase)
        elif alias and (
            name_size > 1
            or len(tokens) == 1
            or previous in {"mit", "with", "ohne", "without", "und", "and", "oder", "or", "von", "of"}
            or (word not in _PERIODS and word not in _KINDS and word not in _FILLERS)
        ):
            size = name_size
            if len(alias) > 1:
                ambiguous.extend(sorted(alias))
            else:
                (excluded if negative else people).extend(alias)
        elif word in _NEGATIVE:
            negative = True
        elif (
            number
            and number <= 100
            and rest[1] not in _MONTHS
            and (
                rest[1] in _BEST
                or rest[1] in ("bilder", "fotos", "photos", "pictures", "shots", "pics")
                or previous in _BEST
            )
        ):
            limit = number
        elif word == "see" and previous not in {"to", "we", "i", "can", "please", "let", "me"}:
            # German "See" is a subject, not the English verb in "show me / I want to see".
            (without if negative else description).append(raw[pos])
        elif word in _FILLERS:
            if word in ("or", "oder") and people and not negative:
                alternatives = True
            if word in ("but", "aber", "mit", "with"):
                negative = False
        elif word in _BEST:
            highlights = True
            if limit is None and (
                word in ("bestes", "schönstes") or rest[1] in ("foto", "bild", "photo", "picture", "shot")
            ):
                limit = 1
        elif word in _KINDS:
            (exclude if negative else include).append(_KINDS[word])
        else:
            try:
                period = _period(rest, today)
            except (ValueError, OverflowError):
                return Intent(literal=text)
            if period:
                size, first, last, recurring = period
                months.extend(recurring)
                if negative and recurring:
                    return Intent(literal=text)
                if first:
                    if negative:
                        # Discontinuous date ranges are not representable by this contract.
                        return Intent(literal=text)
                    if previous in ("vor", "before") and first != date.min:
                        end = first - timedelta(days=1)
                    elif previous in ("nach", "after") and last != date.max:
                        start = last + timedelta(days=1)
                    elif previous in ("since", "seit", "ab"):
                        start = first
                    elif previous in ("bis", "until", "through"):
                        end = last
                    elif previous in ("to", "-", "–", "—", "and", "und") and start:
                        end = last
                    else:
                        start, end = first, last
            elif word not in {"since", "seit", "ab", "vor", "before", "after", "nach", "until"}:
                (without if negative else description).append(raw[pos])
        pos += size
    intent = Intent(
        start=start.isoformat() if start else None,
        end=end.isoformat() if end else None,
        months=tuple(dict.fromkeys(months)),
        include=tuple(dict.fromkeys(include)),
        exclude=tuple(dict.fromkeys(exclude)),
        people=tuple(dict.fromkeys(people)) if not alternatives else (),
        any_people=tuple(dict.fromkeys(people)) if alternatives else (),
        without_people=tuple(dict.fromkeys(excluded)),
        ambiguous=tuple(dict.fromkeys(ambiguous)),
        without_terms=tuple(without),
        subject=" ".join(description),
        literal=" ".join(literal),
        count=limit,
        highlights=highlights,
    )

    # A query made up only of filler words may still be a valid filename.
    return intent if intent != Intent() else Intent(literal=text)
