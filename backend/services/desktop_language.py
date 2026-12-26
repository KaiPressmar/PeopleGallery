"""Offline language resolution and copy needed before the desktop server starts."""

import ctypes
import locale
import os
import re
import sys

# Python catalogs ship in the Windows bundle and Ubuntu package without a separate data-file lookup.
NATIVE_TEXT = {
    "en": {
        "file": "File",
        "import": "Add photos … (Ctrl+O)",
        "edit": "Edit",
        "search": "Search (Ctrl+F)",
        "view": "View",
        "back": "Back (Alt+Left)",
        "forward": "Forward (Alt+Right)",
        "startup_title": "Face Manager could not start",
        "startup_help": "Close this window and open Face Manager again. If the problem persists, check the error log.",
        "error_log": "Error log",
        "show_details": "Show technical details",
    },
    "de": {
        "file": "Datei",
        "import": "Bilder hinzufügen … (Strg+O)",
        "edit": "Bearbeiten",
        "search": "Suchen (Strg+F)",
        "view": "Ansicht",
        "back": "Zurück (Alt+Links)",
        "forward": "Vorwärts (Alt+Rechts)",
        "startup_title": "Face Manager konnte nicht starten",
        "startup_help": "Schließe dieses Fenster und öffne Face Manager erneut. Falls der Fehler wieder auftritt, "
        "findest du die Ursache im Fehlerprotokoll.",
        "error_log": "Fehlerprotokoll",
        "show_details": "Technische Meldung anzeigen",
    },
}


def _windows_ui_languages() -> list[str]:
    # Windows provides the user's display languages in preference order as a double-NUL-terminated list.
    get_languages = ctypes.windll.kernel32.GetUserPreferredUILanguages
    count, size = ctypes.c_ulong(), ctypes.c_ulong()
    language_names = 0x8  # MUI_LANGUAGE_NAME
    if not get_languages(language_names, ctypes.byref(count), None, ctypes.byref(size)) or not size.value:
        return []
    buffer = ctypes.create_unicode_buffer(size.value)
    if not get_languages(language_names, ctypes.byref(count), buffer, ctypes.byref(size)):
        return []
    return buffer[:].rstrip("\0").split("\0")


def system_locale() -> str:
    if sys.platform == "win32":
        try:
            candidates = _windows_ui_languages()
        except (AttributeError, OSError):
            candidates = []
    else:
        candidates = os.environ.get("LANGUAGE", "").split(":")
        candidates.append(os.environ.get("LC_ALL") or os.environ.get("LC_MESSAGES") or os.environ.get("LANG") or "")
    # Strip POSIX encoding/modifier suffixes; retain a compatible region for web formatting.
    try:
        candidates.append(locale.getlocale()[0] or "")
    except ValueError:
        pass
    for candidate in candidates:
        tag = re.split("[.@]", candidate, maxsplit=1)[0].replace("_", "-")
        if re.fullmatch(r"(en|de)(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?", tag, flags=re.IGNORECASE | re.ASCII):
            return tag
    return "en"
