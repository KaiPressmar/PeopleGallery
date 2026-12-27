const { test } = require("node:test");
const assert = require("node:assert/strict");
const { reviewedSelection, editReview, estimateOffset } = require("./load-typescript.cjs")(
  "src/components/albums/tripReview.ts",
);

test("review includes only measured and explicitly accepted photos, respects exclusions, and can undo", () => {
  const previous = { rejected: false, included: [4], excluded: [2], revision: 3 };
  const removed = editReview(previous, [{ id: 1 }, { id: 4 }], false);
  assert.deepEqual([...reviewedSelection([1, 2], removed)], []);
  const included = editReview(removed, [{ id: 2 }, { id: 3 }], true);
  assert.deepEqual(included, { included: [2, 3], excluded: [1, 4], revision: 3, rejected: false });
  assert.deepEqual([...reviewedSelection([1, 2], previous)], [1, 4]);
});
test("camera offsets retain direction and minute differences", () => {
  assert.equal(estimateOffset(-7620), "−2:07");
  assert.equal(estimateOffset(1800), "+0:30");
});
