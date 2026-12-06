import assert from "node:assert/strict";
import test from "node:test";
import { neighbors, parseTrail, stepIndex, triageKey } from "../src/reportTrail.ts";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const c = "33333333-3333-4333-8333-333333333333";
const plain = { metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };

test("parseTrail keeps valid ids in order and drops everything else", () => {
  assert.deepEqual(parseTrail(JSON.stringify([a, "nope", 5, b, null])), [a, b]);
});

test("parseTrail tolerates missing, malformed and non array values", () => {
  assert.deepEqual(parseTrail(null), []);
  assert.deepEqual(parseTrail(""), []);
  assert.deepEqual(parseTrail("{"), []);
  assert.deepEqual(parseTrail(JSON.stringify({ a })), []);
});

test("parseTrail caps the trail length", () => {
  const many = Array.from({ length: 500 }, () => a);
  assert.equal(parseTrail(JSON.stringify(many)).length, 200);
});

test("neighbors returns the surrounding reports", () => {
  assert.deepEqual(neighbors([a, b, c], b), { index: 1, total: 3, prev: a, next: c });
});

test("neighbors has no previous at the start and no next at the end", () => {
  assert.deepEqual(neighbors([a, b, c], a), { index: 0, total: 3, prev: null, next: b });
  assert.deepEqual(neighbors([a, b, c], c), { index: 2, total: 3, prev: b, next: null });
});

test("neighbors reports an unknown id without neighbors", () => {
  assert.deepEqual(neighbors([a, b], c), { index: -1, total: 2, prev: null, next: null });
  assert.deepEqual(neighbors([], a), { index: -1, total: 0, prev: null, next: null });
});

test("triageKey maps the triage keys", () => {
  assert.equal(triageKey({ ...plain, key: "j" }), "next");
  assert.equal(triageKey({ ...plain, key: "k" }), "prev");
  assert.equal(triageKey({ ...plain, key: "d" }), "dismiss");
  assert.equal(triageKey({ ...plain, key: "r" }), "resolve");
  assert.equal(triageKey({ ...plain, key: "Enter", target: { tagName: "BODY" } }), "open");
});

test("triageKey ignores other keys and modified keys", () => {
  assert.equal(triageKey({ ...plain, key: "x" }), null);
  assert.equal(triageKey({ ...plain, key: "j", ctrlKey: true }), null);
  assert.equal(triageKey({ ...plain, key: "r", metaKey: true }), null);
  assert.equal(triageKey({ ...plain, key: "d", altKey: true }), null);
  assert.equal(triageKey({ ...plain, key: "k", shiftKey: true }), null);
});

test("triageKey never fires while typing", () => {
  for (const tagName of ["INPUT", "input", "SELECT", "TEXTAREA"]) {
    assert.equal(triageKey({ ...plain, key: "j", target: { tagName } }), null);
  }
  assert.equal(triageKey({ ...plain, key: "d", target: { tagName: "DIV", isContentEditable: true } }), null);
});

test("triageKey leaves Enter to focused buttons and links", () => {
  assert.equal(triageKey({ ...plain, key: "Enter", target: { tagName: "BUTTON" } }), null);
  assert.equal(triageKey({ ...plain, key: "Enter", target: { tagName: "A" } }), null);
  assert.equal(triageKey({ ...plain, key: "j", target: { tagName: "BUTTON" } }), "next");
});

test("stepIndex starts at the edges and clamps", () => {
  assert.equal(stepIndex(-1, 1, 5), 0);
  assert.equal(stepIndex(-1, -1, 5), 4);
  assert.equal(stepIndex(2, 1, 5), 3);
  assert.equal(stepIndex(4, 1, 5), 4);
  assert.equal(stepIndex(0, -1, 5), 0);
  assert.equal(stepIndex(0, 1, 0), -1);
});
