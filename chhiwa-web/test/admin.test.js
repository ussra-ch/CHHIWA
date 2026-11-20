import test from "node:test";
import assert from "node:assert/strict";
import { csvText } from "../src/admin-utils.js";

test("CSV exports preserve accents, commas and quotes while neutralizing spreadsheet formulas", () => {
  const csv = csvText([
    ["Client", "Total"],
    ['=HYPERLINK("bad")', "65.00"],
    ["  +cmd", "x,y"],
    ['Nour "démo"', null],
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));
  assert.ok(csv.includes('"\'  +cmd"'));
  assert.ok(csv.includes('"x,y"'));
  assert.ok(csv.includes('"Nour ""démo""",""'));
});
