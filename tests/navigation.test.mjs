import assert from "node:assert/strict";
import test from "node:test";
import {
  activeNavId, attentionItems, attentionTotal, badgeLabel, navGroups, sectionIdForPath, visibleGroups, visibleItems,
} from "../src/navigation.ts";

const counts = { reports: 3, appeals: 0, waitlist: 12, flags: 1, contact: 4, safety: 2 };

test("admins see every item and moderators do not see admin-only ones", () => {
  const all = navGroups.flatMap(group => group.items).map(item => item.id);
  assert.deepEqual(visibleItems("admin").map(item => item.id), all);
  const moderator = visibleItems("moderator").map(item => item.id);
  assert.ok(!moderator.includes("safety"));
  assert.ok(!moderator.includes("contact"));
  assert.ok(moderator.includes("reports"));
  assert.deepEqual(visibleItems(null).map(item => item.id), moderator);
});

test("item ids and paths are unique and match their path segment", () => {
  const items = navGroups.flatMap(group => group.items);
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  assert.equal(new Set(items.map(item => item.path)).size, items.length);
  for (const item of items) assert.equal(item.path, item.id === "overview" ? "/" : "/" + item.id);
});

test("empty groups are dropped", () => {
  assert.ok(visibleGroups("moderator").every(group => group.items.length > 0));
});

test("paths resolve to the right section", () => {
  assert.equal(sectionIdForPath("/"), "overview");
  assert.equal(sectionIdForPath("/reports/123"), "reports");
  assert.equal(sectionIdForPath("/features/events"), "features");
  assert.equal(sectionIdForPath("/does-not-exist"), "overview");
});

test("user profiles highlight Users in the navigation", () => {
  assert.equal(activeNavId("/moderation/user/abc"), "users");
  assert.equal(activeNavId("/moderation/post/abc"), "moderation");
  assert.equal(activeNavId("/moderation"), "moderation");
});

test("badge labels hide zero and cap large counts", () => {
  assert.equal(badgeLabel(0), undefined);
  assert.equal(badgeLabel(null), undefined);
  assert.equal(badgeLabel(undefined), undefined);
  assert.equal(badgeLabel(7), "7");
  assert.equal(badgeLabel(99), "99");
  assert.equal(badgeLabel(100), "99+");
});

test("attention items skip empty queues, follow priority and respect the role", () => {
  assert.deepEqual(attentionItems(counts, "admin").map(entry => entry.item.id), ["safety", "reports", "waitlist", "flags", "contact"]);
  assert.deepEqual(attentionItems(counts, "moderator").map(entry => entry.item.id), ["reports", "waitlist", "flags"]);
  assert.deepEqual(attentionItems(null, "admin"), []);
  assert.equal(attentionTotal(counts, "admin"), 22);
  assert.equal(attentionTotal(counts, "moderator"), 16);
  assert.equal(attentionTotal({ ...counts, contact: null, safety: null }, "moderator"), 16);
});
