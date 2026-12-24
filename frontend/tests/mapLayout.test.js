import test from "node:test";
import assert from "node:assert/strict";
import { columns, pathTo, treeRows } from "../src/mapLayout.js";

const account = (id, via, hops) => ({ id, via, hops, label: id });
const map = {
  start: { id: "laptop" },
  accounts: [account("mail", "laptop", 1), account("bank", "mail", 2), account("shop", "mail", 2), account("odd", null, 1)],
  links: [{ from: "laptop", to: "mail" }, { from: "mail", to: "bank" }, { from: "mail", to: "odd" }],
};

test("finds the route to an account", () => {
  assert.deepEqual(pathTo(map, "bank"), ["laptop", "mail", "bank"]);
});

test("a loop can't hang the page", () => {
  assert.equal(pathTo({ accounts: [account("a", "b", 1), account("b", "a", 1)] }, "a").length, 2);
});

test("the phone tree shows every account once, under its parent", () => {
  assert.deepEqual(treeRows(map).map((r) => [r.account.id, r.depth, r.up]),
    [["mail", 1, 1], ["bank", 2, 1], ["shop", 2, 2], ["odd", 1, 4]]);
});

test("boxes stay on screen and don't overlap", () => {
  const { pos, boxW, boxH, height } = columns(map, 700);
  const boxes = Object.values(pos);
  for (const a of boxes) {
    assert.ok(a.x >= 0 && a.x + boxW <= 700 && a.y >= 0 && a.y + boxH <= height);
    for (const b of boxes) {
      if (a !== b) assert.ok(Math.abs(a.x - b.x) >= boxW || Math.abs(a.y - b.y) >= boxH);
    }
  }
});

test("narrow screens use the tree", () => assert.equal(columns(map, 340), null));
