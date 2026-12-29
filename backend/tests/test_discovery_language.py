"""Contract tests for the local extraction stage, independent of model availability."""

import unittest
from datetime import date

from backend.services.discovery_language import Intent, interpret

TODAY = date(2026, 3, 5)
NAMES = ["Lea Berg", "Max König", "Mia Sommer"]


class DiscoveryLanguageTest(unittest.TestCase):
    def test_german_lake_is_not_discarded_as_an_english_verb(self):
        self.assertEqual(interpret("Lea und Max am See letzten Sommer", NAMES, today=TODAY).subject, "See")
        self.assertEqual(interpret("I want to see photos of a lake").subject, "lake")

    def test_colloquial_descriptions_keep_the_subject_with_explicit_constraints(self):
        for text, subject in [
            (
                "Kannst du mir die fünf schönsten Bilder von Lea und Max am Meer letzten Sommer zeigen, aber ohne Screenshots?",
                "Meer",
            ),
            ("Please show me the 5 best photos of Lea and Max at the beach last summer without screenshots!", "beach"),
        ]:
            with self.subTest(text=text):
                self.assertEqual(
                    interpret(text, NAMES, today=TODAY),
                    Intent(
                        start="2025-06-01",
                        end="2025-08-31",
                        people=("Lea Berg", "Max König"),
                        count=5,
                        highlights=True,
                        exclude=("screenshot",),
                        subject=subject,
                    ),
                )

    def test_people_use_whole_names_conjunctions_and_negative_scopes(self):
        self.assertEqual(
            interpret("Lea oder Mia Sommer, aber nicht Max", NAMES),
            Intent(any_people=("Lea Berg", "Mia Sommer"), without_people=("Max König",)),
        )
        self.assertEqual(
            interpret("Fotos ohne Max und Mia am Strand", NAMES),
            Intent(without_people=("Max König", "Mia Sommer"), subject="Strand"),
        )
        self.assertEqual(
            interpret("All pictures with Lea without Tom", NAMES), Intent(people=("Lea Berg",), without_terms=("Tom",))
        )
        self.assertEqual(interpret("Lea und Max"), Intent(subject="Lea Max"))
        self.assertEqual(interpret("Leander", NAMES), Intent(subject="Leander"))
        self.assertEqual(interpret("Fotos mit Jan", ["Jan"]), Intent(people=("Jan",)))

    def test_ambiguous_names_do_not_select_a_random_person(self):
        names = [*NAMES, "Lea Bauer"]
        self.assertEqual(interpret("Fotos von Lea", names).ambiguous, ("Lea Bauer", "Lea Berg"))
        self.assertEqual(interpret("Bilder mit Lea Bauer", names), Intent(people=("Lea Bauer",)))

    def test_dates_are_inclusive_resolve_relative_to_each_search_and_span_new_year(self):
        for text, start, end in [
            ("Vorgestern", "2026-03-03", "2026-03-03"),
            ("The day before yesterday", "2026-03-03", "2026-03-03"),
            ("letztes Wochenende", "2026-02-28", "2026-03-01"),
            ("last week", "2026-02-23", "2026-03-01"),
            ("in den letzten 7 Tagen", "2026-02-27", "2026-03-05"),
            ("past two weeks", "2026-02-20", "2026-03-05"),
            ("letzten Monat", "2026-02-01", "2026-02-28"),
            ("this year", "2026-01-01", "2026-12-31"),
            ("last winter", "2025-12-01", "2026-02-28"),
            ("seit 2023", "2023-01-01", None),
            ("before 2023", None, "2022-12-31"),
            ("2021–2023", "2021-01-01", "2023-12-31"),
            ("von März bis Juli 2023", "2023-03-01", "2023-07-31"),
            ("between December 2023 and February 2024", "2023-12-01", "2024-02-29"),
            ("am 29. Februar 2024", "2024-02-29", "2024-02-29"),
            ("on April 1st, 2025", "2025-04-01", "2025-04-01"),
            ("2024-07", "2024-07-01", "2024-07-31"),
            ("vom 14.07.2024 bis 2024-07-20", "2024-07-14", "2024-07-20"),
        ]:
            with self.subTest(text=text):
                self.assertEqual(interpret(text, today=TODAY), Intent(start=start, end=end))
        self.assertEqual(interpret("von November bis Februar"), Intent(months=(11, 12, 1, 2)))
        self.assertEqual(interpret("summer"), Intent(months=(6, 7, 8)))
        self.assertNotEqual(interpret("yesterday", today=TODAY), interpret("yesterday", today=date(2025, 1, 1)))

    def test_explicit_category_filters_preserve_exclusions(self):
        self.assertEqual(
            interpret("My favorite photos without documents and screenshots"),
            Intent(include=("favorite",), exclude=("document", "screenshot")),
        )
        self.assertEqual(
            interpret("WhatsApp Bilder ohne Datum und ohne GPS"), Intent(include=("chat", "undated", "noLocation"))
        )
        self.assertEqual(interpret("Photos not in an album"), Intent(include=("noAlbum",)))
        self.assertEqual(
            interpret("Bilder im Hochformat, keine unscharfen Fotos"),
            Intent(include=("portrait",), exclude=("blurry",)),
        )
        self.assertEqual(
            interpret("find live photos without duplicates"), Intent(include=("live",), exclude=("stacked",))
        )

    def test_literals_and_invalid_dates_cannot_become_filters(self):
        for text in ["Screenshot_2025.jpg", "Meeresblick.HEIC", "2025-02-29", "2025-13", "2025-00", "%"]:
            self.assertEqual(interpret(text), Intent(literal=text))
        self.assertEqual(interpret("„Sommer 2025“"), Intent(literal="Sommer 2025"))
        self.assertEqual(interpret('"Lea" ohne Screenshots', NAMES), Intent(literal="Lea", exclude=("screenshot",)))
        self.assertEqual(interpret(""), Intent())
