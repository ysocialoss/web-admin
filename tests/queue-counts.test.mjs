import assert from "node:assert/strict";
import test from "node:test";
import { parseQueues, sameQueues } from "../src/queueCounts.ts";

const response = { role: "admin", reports: 3, appeals: 0, waitlist: 12, flags: 1, contact: 4, safety: 2 };

test("a queue response becomes role and counts", () => {
  assert.deepEqual(parseQueues(response), {
    role: "admin",
    counts: { reports: 3, appeals: 0, waitlist: 12, flags: 1, contact: 4, safety: 2 },
  });
});

test("moderators receive null for admin-only queues", () => {
  const state = parseQueues({ ...response, role: "moderator", contact: null, safety: null });
  assert.equal(state.role, "moderator");
  assert.equal(state.counts.contact, null);
  assert.equal(state.counts.safety, null);
});

test("malformed responses are rejected", () => {
  assert.throws(() => parseQueues({ ...response, reports: -1 }));
  assert.throws(() => parseQueues({ ...response, role: "user" }));
  assert.throws(() => parseQueues({ role: "admin" }));
  assert.throws(() => parseQueues(null));
});

test("equal states compare equal so polling does not re-render", () => {
  assert.equal(sameQueues(parseQueues(response), parseQueues({ ...response })), true);
  assert.equal(sameQueues(parseQueues(response), parseQueues({ ...response, reports: 4 })), false);
  assert.equal(sameQueues(parseQueues(response), parseQueues({ ...response, role: "moderator" })), false);
  assert.equal(sameQueues({ role: null, counts: null }, { role: null, counts: null }), true);
  assert.equal(sameQueues({ role: null, counts: null }, parseQueues(response)), false);
});
