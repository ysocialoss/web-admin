import assert from "node:assert/strict";
import test from "node:test";
import {
  addMonths, monthBounds, monthGrid, nextOccurrence, occurrencesBetween, sumByCurrency, toCents,
} from "../src/paymentSchedule.ts";

const schedule = (frequency, startsOn, endsOn = null) => ({ frequency, startsOn, endsOn });

test("month steps clamp to the end of shorter months without drifting", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-01-31", 2), "2026-03-31");
  assert.equal(addMonths("2028-02-29", 12), "2029-02-28");
  assert.equal(addMonths("2026-11-15", 2), "2027-01-15");
  assert.deepEqual(occurrencesBetween(schedule("monthly", "2026-01-31"), "2026-01-01", "2026-04-30"),
    ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
});

test("each frequency falls due on the expected dates", () => {
  const year = ["2027-01-01", "2027-12-31"];
  assert.equal(occurrencesBetween(schedule("daily", "2026-06-01"), ...year).length, 365);
  assert.deepEqual(occurrencesBetween(schedule("bimonthly", "2026-12-10"), ...year),
    ["2027-02-10", "2027-04-10", "2027-06-10", "2027-08-10", "2027-10-10", "2027-12-10"]);
  assert.deepEqual(occurrencesBetween(schedule("yearly", "2024-03-05"), ...year), ["2027-03-05"]);
  assert.deepEqual(occurrencesBetween(schedule("biennial", "2024-03-05"), ...year), []);
  assert.deepEqual(occurrencesBetween(schedule("biennial", "2025-03-05"), ...year), ["2027-03-05"]);
});

test("nothing falls due before the start or after the end date", () => {
  assert.deepEqual(occurrencesBetween(schedule("monthly", "2026-05-20"), "2026-04-01", "2026-04-30"), []);
  assert.deepEqual(occurrencesBetween(schedule("monthly", "2026-01-10", "2026-03-10"), "2026-01-01", "2026-12-31"),
    ["2026-01-10", "2026-02-10", "2026-03-10"]);
  assert.deepEqual(occurrencesBetween(schedule("daily", "2026-01-01", "2026-01-03"), "2026-01-02", "2026-01-31"),
    ["2026-01-02", "2026-01-03"]);
  assert.equal(nextOccurrence(schedule("yearly", "2020-01-01", "2025-01-01"), "2026-12-10"), null);
  assert.equal(nextOccurrence(schedule("biennial", "2025-12-11"), "2026-12-10"), "2027-12-11");
});

test("the month grid starts on Monday and covers the whole month", () => {
  const grid = monthGrid(2026, 11);
  assert.equal(grid.length, 6);
  assert.equal(grid[0][0], "2026-11-30");
  assert.ok(grid.flat().includes("2026-12-31"));
  assert.deepEqual(monthBounds(2026, 1), { from: "2026-02-01", to: "2026-02-28" });
});

test("totals add whole cents per currency", () => {
  assert.equal(toCents("49.9"), 4990);
  assert.equal(toCents("12"), 1200);
  assert.deepEqual(sumByCurrency([
    { amount: "0.10", currency: "EUR" }, { amount: "0.20", currency: "EUR" }, { amount: "5", currency: "USD" },
  ]), [{ currency: "EUR", cents: 30 }, { currency: "USD", cents: 500 }]);
});
