# Changes following the Samba field test

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/smb-ui-refactor.md)

**Baseline:** `144f851`. Production UI, isolated FastAPI databases and Samba 4.22 negotiating SMB 3.1.1 over a Linux FUSE client. These measurements do not establish native Windows or Linux CIFS behavior.

### Findings

- With 68 supported files the queue reported one second remaining after 25 files, although the local run took 156 seconds. Over SMB it still reported one second after 80.5 and 120 seconds. Treat premature estimates, stalled work and changing file costs explicitly.
- Eight equivalent upright images used different raw pixels and EXIF orientations. Tag 4 produced a distance of 0.972 and another group despite identical upright previews. Apply orientation consistently before comparing faces and rendering crops.
- Of 15,260 registered locations, 7,520 inode values exceeded SQLite’s signed integer range. Handle this consistently during import and rename. File identity alone cannot prove unchanged contents: timestamp restoration can hide edits and a rename can change an inode.

### Evidence requirements

Separate controlled browser failures, SMB/FUSE observations and native CIFS results. Report file and pixel checks, reused model outputs and fresh inference separately. Do not extrapolate a complete 15,000-photo inference run from focused cases. Compare perceived progress, recovery and protection of existing data before promoting performance changes.

<a id="refactoring-nach-dem-samba-praxistest"></a>
<a id="befunde"></a>
<a id="umsetzung"></a>
<a id="beobachtungen-aus-der-laufenden-anwendung"></a>
<a id="abnahme-vor-develop"></a>
