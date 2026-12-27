# Desktop regression review for 0.17.1

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/desktop-audit-0171.md)

The isolated test library contained nine trips with overlapping dates and places, plus real photos with varied formats and capture conditions.

### Findings and regression cases

- Archive naming must affect only visible group members or checked faces. Show the count and check actual membership, status and library identity before saving. Exercise stale ownership, mixed groups and legitimate assignments.
- Back up before separating clearly contradictory archive rows. Offer uncertain historical corrections for explicit review, preserve valid assignments and allow undo of the most recent confirmed correction.
- Preview a backup’s date and contents before restoring. Test cancellation, invalid files, active work, SQLite journals and recovery from initialization failure.
- Show final rename targets and conflicts. Never replace a file that arrived after preview. Test changed sources, multiple locations, Unicode and long Windows paths.
- Localize complete dates. Distinguish numbered visits from places and inferred dates from saved locations. Exercise leap days, reversed ranges and missing coordinates.
- Keep hardware status and test results together. Close on Escape, outside click or navigation. Check keyboard focus, compact windows and CPU fallback.
- Show millimeters and pixels, and export multiple numbered PNGs as one ZIP. Check resolution, custom dimensions and destination conflicts.

Chromium evidence does not establish Windows or Ubuntu package behavior. Native NVIDIA and SMB cases require real target hardware and a share.

<a id="nachprüfung-für-face-manager-0171"></a>
