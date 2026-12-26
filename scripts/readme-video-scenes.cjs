const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const run = promisify(execFile);
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Turn the two public portraits already present in the screenshot fixture into
// a seekable four-second WebM. No system ffmpeg, private media or network input.
async function portraitClip(fixture) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "readme-portraits-"));
  try {
    const python = process.env.PYTHON_BIN || path.resolve(__dirname, "../backend/.venv/bin/python");
    const { stdout } = await run(
      python,
      [
        "-c",
        `
import cv2, json, sys
from pathlib import Path

source, output = map(Path, sys.argv[1:])
portraits = [
    ("Eileen-Collins-NASA.jpg", "Eileen Marie Collins", (178, 66, 86, 108)),
    ("Grace-Hopper-Navy.jpg", "Grace Brewster Hopper", (165, 138, 185, 205)),
]
size = 640
writer = cv2.VideoWriter(str(output / "Portraits.webm"), cv2.VideoWriter_fourcc(*"VP80"), 10, (size, size))
if not writer.isOpened():
    raise RuntimeError("The README video fixture needs the OpenCV VP8 encoder.")
faces = []
try:
    for i, (filename, name, box) in enumerate(portraits):
        image = cv2.imread(str(source / filename))
        if image is None:
            raise FileNotFoundError(source / filename)
        height, width = image.shape[:2]
        side = min(width, height)
        left = (width - side) // 2
        top = min((height - side) // 2, box[1] // 2)
        square = cv2.resize(image[top:top+side, left:left+side], (size, size))
        if i == 0:
            cv2.imwrite(str(output / "poster.jpg"), square)
        for _ in range(20):
            writer.write(square)
        x, y, w, h = box
        faces.append(dict(id=901+i, person_name=name, cluster_id=None, review_status="active",
                          video_time_ms=1000+i*2000, bbox_x=round((x-left)*size/side),
                          bbox_y=round((y-top)*size/side), bbox_w=round(w*size/side), bbox_h=round(h*size/side)))
finally:
    writer.release()
print(json.dumps(faces))
`,
        path.join(fixture.photos_root, "Porträts"),
        directory,
      ],
      { encoding: "utf8" },
    );
    return {
      faces: JSON.parse(stdout),
      video: fs.readFileSync(path.join(directory, "Portraits.webm")),
      poster: fs.readFileSync(path.join(directory, "poster.jpg")),
    };
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

// Chromium uses byte ranges when loading metadata or seeking in an actual video.
function serveVideo(route, content) {
  const headers = { "accept-ranges": "bytes", "cache-control": "no-store" };
  const request = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range || "");
  if (!request) return route.fulfill({ contentType: "video/webm", body: content, headers });
  const start = Number(request[1]);
  const end = request[2] ? Math.min(Number(request[2]), content.length - 1) : content.length - 1;
  if (start > end)
    return route.fulfill({
      status: 416,
      headers: { "content-range": `bytes */${content.length}` },
    });
  return route.fulfill({
    status: 206,
    contentType: "video/webm",
    headers: { ...headers, "content-range": `bytes ${start}-${end}/${content.length}` },
    body: content.subarray(start, end + 1),
  });
}

module.exports = function videoScenes({ newPage, open, capture, DESKTOP, COMPACT, fixture }) {
  return {
    async "video-frame"(browser) {
      const clip = await portraitClip(fixture);
      const entry = {
        id: 9202,
        filename: "Portraits.webm",
        image_path: "/Demo/Portraits.webm",
        media_type: "video",
        image_width: 640,
        image_height: 640,
        duration_ms: 4000,
        faces: clip.faces,
        created_at: null,
        content_hash: null,
        location_count: 1,
        locations: [],
      };
      for (const [name, viewport] of [
        ["video-frame", DESKTOP],
        ["video-frame-compact", COMPACT],
      ]) {
        const page = await newPage(browser, viewport);
        await page.route("**/api/images?**", (route) =>
          route.fulfill({
            json: { items: [entry], total: 1, has_more: false, available_persons: [] },
          }),
        );
        await page.route(/\/api\/images\/9202\/thumbnail(?:\?.*)?$/, (route) =>
          route.fulfill({ contentType: "image/jpeg", body: clip.poster }),
        );
        await page.route(/\/api\/images\/9202\/file(?:\?.*)?$/, (route) =>
          serveVideo(route, clip.video),
        );
        await page.route("**/api/images/9202/media", (route) =>
          route.fulfill({
            json: { media_type: "video", duration_ms: entry.duration_ms, fps: 10 },
          }),
        );
        await open(page, "#/bilder");
        await page.getByRole("button", { name: "Portraits.webm abspielen", exact: true }).click();
        const gallery = page.getByRole("dialog", { name: "Bildansicht" });
        await gallery.locator("video").evaluate(async (video) => {
          await video.play();
          video.pause();
        });
        await gallery
          .getByRole("combobox", { name: "Zu einem Gesicht im Video springen" })
          .selectOption(String(clip.faces[0].id));
        await page.waitForFunction(() => {
          const video = document.querySelector(".gallery-motion video");
          return video && video.paused && !video.seeking && Math.abs(video.currentTime - 1) < 0.02;
        });
        await gallery
          .getByRole("button", { name: "Einzelbild kopieren" })
          .and(page.locator(":enabled"))
          .waitFor();
        await capture(page, name, { live: true });
        await page.context().close();
      }
    },
  };
};
