import assert from "node:assert/strict";
import test from "node:test";
import { commandsFor, isPaletteShortcut, moveSelection, rankCommands, scoreText } from "../src/palette.ts";

test("commandsFor hides admin-only pages from moderators", () => {
  const moderator = commandsFor("moderator").map(command => command.id);
  const admin = commandsFor("admin").map(command => command.id);
  assert.ok(!moderator.includes("safety"));
  assert.ok(!moderator.includes("contact"));
  assert.ok(admin.includes("safety"));
  assert.ok(admin.includes("contact"));
  assert.ok(admin.includes("features/events"));
});

test("commandsFor hides admin-only pages while the role is unknown", () => {
  assert.ok(!commandsFor(null).some(command => command.id === "safety"));
});

test("scoreText prefers exact, then prefix, then word start, then substring, then subsequence", () => {
  const exact = scoreText("users", "Users");
  const prefix = scoreText("use", "Users");
  const word = scoreText("review", "Content review");
  const inner = scoreText("sers", "Users");
  const fuzzy = scoreText("usr", "Users");
  assert.ok(exact > prefix && prefix > word && word > inner && inner > fuzzy && fuzzy > 0);
});

test("scoreText returns zero when characters are missing or out of order", () => {
  assert.equal(scoreText("xyz", "Users"), 0);
  assert.equal(scoreText("sru", "Users"), 0);
});

test("scoreText does not fuzzy match queries shorter than three characters", () => {
  assert.equal(scoreText("te", "Safety incidents"), 0);
  assert.ok(scoreText("saf", "Safety incidents") > 0);
  assert.ok(scoreText("sft", "Safety incidents") > 0);
});

test("scoreText escapes regular expression characters in the query", () => {
  assert.doesNotThrow(() => scoreText("(", "Users"));
  assert.equal(scoreText("(", "Users"), 0);
});

test("rankCommands keeps the original order for an empty query and respects the limit", () => {
  const commands = commandsFor("admin");
  assert.deepEqual(rankCommands("", commands, 3).map(command => command.id), commands.slice(0, 3).map(command => command.id));
  assert.deepEqual(rankCommands("   ", commands, 2).map(command => command.id), commands.slice(0, 2).map(command => command.id));
});

test("rankCommands puts the best title match first", () => {
  const commands = commandsFor("admin");
  assert.equal(rankCommands("rep", commands)[0].id, "reports");
  assert.equal(rankCommands("sys", commands)[0].id, "system");
  assert.equal(rankCommands("ev", commands)[0].id, "features/events");
});

test("rankCommands matches keywords when the title does not match", () => {
  const commands = commandsFor("admin");
  assert.equal(rankCommands("audit", commands)[0].id, "activity");
  assert.equal(rankCommands("nsfw", commands)[0].id, "flags");
});

test("rankCommands returns nothing for an unmatched query", () => {
  assert.deepEqual(rankCommands("zzzzqq", commandsFor("admin")), []);
});

test("rankCommands never offers admin-only pages to moderators", () => {
  const commands = commandsFor("moderator");
  assert.ok(!rankCommands("safety", commands).some(command => command.id === "safety"));
  assert.ok(!rankCommands("contact", commands).some(command => command.id === "contact"));
});

test("isPaletteShortcut accepts ctrl or meta with k only", () => {
  const base = { key: "k", metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
  assert.equal(isPaletteShortcut({ ...base, ctrlKey: true }), true);
  assert.equal(isPaletteShortcut({ ...base, metaKey: true }), true);
  assert.equal(isPaletteShortcut({ ...base, metaKey: true, key: "K" }), true);
  assert.equal(isPaletteShortcut(base), false);
  assert.equal(isPaletteShortcut({ ...base, ctrlKey: true, shiftKey: true }), false);
  assert.equal(isPaletteShortcut({ ...base, ctrlKey: true, altKey: true }), false);
  assert.equal(isPaletteShortcut({ ...base, ctrlKey: true, key: "j" }), false);
});

test("moveSelection wraps in both directions and survives an empty list", () => {
  assert.equal(moveSelection(0, 1, 3), 1);
  assert.equal(moveSelection(2, 1, 3), 0);
  assert.equal(moveSelection(0, -1, 3), 2);
  assert.equal(moveSelection(5, 1, 0), 0);
});
