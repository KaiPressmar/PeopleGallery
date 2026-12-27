# Desktop interaction and performance

[Original decision record and detailed evidence](https://github.com/KaiPressmar/PeopleGallery/blob/4df66ab7fb47eb665cbdc9ebd664dfa17a1e6aa1/docs/plans/native-desktop-workflows.md)

### Acceptance strategy

Measure startup to interaction, first feedback and final completion separately for search, scrolling, photo opening and import. Record the platform, host, library size, cache state and background work. Compare installed WebViews separately from browsers.

Keep window size, maximization and zoom device-local. Respect screen bounds and leave placement to Wayland. Verify accelerator keys, input methods, dialogs and mouse history buttons without duplicate navigation. Dropping folders adds candidates for review, never starts importing automatically.

Preserve photo selection and focus across filtering, resizing and navigation. Start comparisons read-only. Save only stable filter values and surface invalid references when applying them. Include a large archive, compact windows and high DPI.

### Technology and historical evidence

ONNX Runtime, NumPy and SQLite already execute substantial native work. Consider Rust or C++ only for repeatable measured bottlenecks. Compare whole-workflow speed, CPU, memory and Windows/Ubuntu packaging costs.

The original implementation passed the repository checks and split browser runs. Ubuntu 22.04, 24.04 and 26.04 packages were tested with WebKitGTK, Xvfb and CPU inference. Ubuntu 26.04 opened the import picker from GTK. Automated Windows DPI checks were not interactive WebView2, file-manager, mouse or reference-hardware tests.

<a id="desktop-bedienung-und-performance"></a>
<a id="umsetzung-und-abnahme"></a>
<a id="sprachentscheidung"></a>
<a id="unabhängiges-review-vor-der-umsetzung"></a>
<a id="abnahme-dieser-umsetzung"></a>
