import assert from "node:assert/strict";
import test from "node:test";
import { displayNameProblem } from "../src/displayName.ts";

test("accepts symbols, punctuation, and emoji", () => {
  for (const name of ["ySocial Team ✓", "Support (official)", "Q&A Bot!", "👩‍💻 Dev", "🇩🇪 Berlin", "Ada ❤️", "José Ñúñez", "  Ada   Lovelace "])
    assert.equal(displayNameProblem(name), "", name);
});

test("rejects invisible, control, and direction characters", () => {
  for (const name of ["", "   ", "ㅤ", "a\u200Bb", "a\u202Eb", "a\u200Db", "a\uFE0Fb", "\u2800", "a\nb", "a\u0000b", "a\uE000b", "x̂̃̄̅", "x".repeat(33)])
    assert.notEqual(displayNameProblem(name), "", JSON.stringify(name));
});
