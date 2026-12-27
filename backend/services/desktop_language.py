"""Offline language resolution and copy needed before the desktop server starts."""

import ctypes
import locale
import os
import re
import sys

# Python catalogs ship in the Windows bundle and Ubuntu package without a separate data-file lookup.
NATIVE_TEXT = {
    "en": {
        "backup_in_progress": "A backup is already being saved.",
        "backup_suffix": "Choose a filename ending in .sqlite.",
        "backup_location": "Choose a location outside the active library and its recovery copies.",
        "empty_backup": "The backup was empty. Try again.",
        "backup_failed": "The backup could not be saved.",
        "open_origin": "Folders can only be opened from PeopleGallery.",
        "invalid_location": "The location is invalid.",
        "manager_failed": "The file manager could not be opened.",
        "lan_action": "This sharing action is unavailable.",
        "save_origin": "Files can only be saved from PeopleGallery.",
        "replace_title": "Replace file",
        "replace_filename": "Replace “{filename}”?",
        "file": "File",
        "import": "Add photos … (Ctrl+O)",
        "edit": "Edit",
        "search": "Search (Ctrl+F)",
        "view": "View",
        "back": "Back (Alt+Left)",
        "forward": "Forward (Alt+Right)",
        "startup_title": "PeopleGallery could not start",
        "startup_help": "Close this window and open PeopleGallery again. If the problem persists, check the error log.",
        "error_log": "Error log",
        "show_details": "Show technical details",
    },
    "de": {
        "backup_in_progress": "Eine Sicherung wird bereits gespeichert.",
        "backup_suffix": "Wähle einen Speicherort mit einem Dateinamen, der auf .sqlite endet.",
        "backup_location": "Wähle einen Speicherort außerhalb der aktiven Bibliothek und ihrer Wiederherstellungskopien.",
        "empty_backup": "Die Sicherung war leer. Versuche es erneut.",
        "backup_failed": "Die Sicherung konnte nicht gespeichert werden.",
        "open_origin": "Ordner können nur aus PeopleGallery geöffnet werden.",
        "invalid_location": "Der Speicherort ist ungültig.",
        "manager_failed": "Der Dateimanager konnte nicht geöffnet werden.",
        "lan_action": "Diese Freigabeaktion ist nicht verfügbar.",
        "save_origin": "Dateien können nur aus PeopleGallery gespeichert werden.",
        "replace_title": "Datei ersetzen",
        "replace_filename": "„{filename}“ ersetzen?",
        "file": "Datei",
        "import": "Bilder hinzufügen … (Strg+O)",
        "edit": "Bearbeiten",
        "search": "Suchen (Strg+F)",
        "view": "Ansicht",
        "back": "Zurück (Alt+Links)",
        "forward": "Vorwärts (Alt+Rechts)",
        "startup_title": "PeopleGallery konnte nicht starten",
        "startup_help": "Schließe dieses Fenster und öffne PeopleGallery erneut. Falls der Fehler wieder auftritt, "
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
