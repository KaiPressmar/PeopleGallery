import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.services import desktop_preferences as prefs
from backend.services.desktop_language import NATIVE_TEXT, system_locale


class DesktopPreferencesTest(unittest.TestCase):
    def test_language_catalogs_and_system_locale(self):
        self.assertEqual(NATIVE_TEXT["de"].keys(), NATIVE_TEXT["en"].keys())
        with patch("sys.platform", "linux"), patch("locale.getlocale", return_value=("fr_FR", "UTF-8")):
            for choices, expected in (("fr_FR:de_CH.UTF-8:en_US", "de-CH"), ("en_GB:de", "en-GB"), ("fr:es", "en")):
                with self.subTest(choices=choices), patch.dict(os.environ, {"LANGUAGE": choices}, clear=True):
                    self.assertEqual(system_locale(), expected)

    def test_sizes_and_zoom_survive_a_new_read(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(prefs, "get_data_root", return_value=Path(folder)):
            self.assertEqual(prefs.load_window_preferences(), prefs.WindowPreferences())
            prefs.save_window_preferences(prefs.WindowPreferences(1430, 870, True))
            self.assertTrue(prefs.save_desktop_zoom(1.25))
            self.assertFalse(prefs.save_desktop_zoom(True))
            self.assertFalse(prefs.save_desktop_zoom(100))
            self.assertEqual(prefs.load_window_preferences(), prefs.WindowPreferences(1430, 870, True))
            self.assertEqual(prefs.load_desktop_zoom(), 1.25)
