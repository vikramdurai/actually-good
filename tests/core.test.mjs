import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
import { parsePages, occurrences, calendar } from "../dist/core.mjs";
const meals = parsePages(
  JSON.parse(
    fs.readFileSync(new URL("../dist/campus-menu.json", import.meta.url)),
  ),
);
test("actual provided PDF yields 56 alternating weekday meals", () => {
  assert.equal(meals.length, 56);
  assert.equal(meals.filter((m) => m.cycle === "Odd").length, 28);
  assert.match(
    meals.find((m) => m.cycle === "Odd" && m.day === 6 && m.type === "Dinner")
      .dishes,
    /Biryani/i,
  );
  assert.match(
    meals.find(
      (m) => m.cycle === "Odd" && m.day === 0 && m.type === "Breakfast",
    ).dishes,
    /Pongal/i,
  );
});
test("alternating weeks and inclusive date limits", () => {
  const m = {
    id: "test",
    day: 0,
    cycle: "Odd",
    vote: true,
    type: "Lunch",
    dishes: "Rice, dal",
    start: "12:00",
    end: "13:00",
  };
  const es = occurrences([m], "2026-09-01", "2026-09-30", "2026-08-31");
  assert.deepEqual(
    es.map((e) => e.date),
    ["2026-09-14", "2026-09-28"],
  );
  const text = calendar(es, "Asia/Kolkata", "Dining hall");
  assert.match(text, /DTSTART;TZID=Asia\/Kolkata:20260914T120000/);
  assert.match(text, /Rice\\, dal/);
  assert.ok(text.endsWith("END:VCALENDAR\r\n"));
  assert.equal(
    occurrences(
      [{ ...m, vote: false }],
      "2026-09-01",
      "2026-09-30",
      "2026-08-31",
    ).length,
    0,
  );
});
test("rejects invalid range, anchor, and times", () => {
  assert.throws(() =>
    occurrences([], "2026-10-02", "2026-10-01", "2026-08-31"),
  );
  assert.throws(() =>
    occurrences([], "2026-09-01", "2026-09-30", "2026-09-01"),
  );
  assert.throws(() =>
    occurrences(
      [{ vote: true, dishes: "Rice", start: "13:00", end: "12:00" }],
      "2026-09-01",
      "2026-09-30",
      "2026-08-31",
    ),
  );
});

test("rejects nonexistent dates and out-of-range clock times", () => {
  for (const invalid of ["2026-02-30", "2026-13-01", "2026-00-10"]) {
    assert.throws(() => occurrences([], invalid, "2026-12-31", "2026-08-31"));
    assert.throws(() => occurrences([], "2026-01-01", invalid, "2026-08-31"));
    assert.throws(() => occurrences([], "2026-01-01", "2026-12-31", invalid));
  }
  for (const [start, end] of [
    ["24:00", "25:00"],
    ["12:60", "13:00"],
    ["12:00", "23:99"],
  ]) {
    assert.throws(() =>
      occurrences(
        [{ vote: true, dishes: "Rice", start, end }],
        "2026-09-01",
        "2026-09-30",
        "2026-08-31",
      ),
    );
  }
});
