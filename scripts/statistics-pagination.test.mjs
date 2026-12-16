import assert from "node:assert/strict";
import test from "node:test";
import { fetchAllPages, fetchAllByIds } from "../lib/supabase/paginate.ts";
import { getWeeklyTrainingTemplate, getWeeklyTrainingDates } from "../lib/onboarding/training-template.ts";

test("pagination preserves all 1213 attendance rows and Pey's 53 sessions", async () => {
  const rows = Array.from({ length: 1213 }, (_, i) => ({ id: i + 1, player_id: i % 23 === 0 ? 26 : 99 }));
  const calls = [];
  const response = await fetchAllPages(async (from, to) => {
    calls.push([from, to]);
    return { data: rows.slice(from, to + 1), error: null };
  });
  assert.equal(response.error, null);
  assert.deepEqual(response.data, rows);
  assert.equal(response.data.filter(r => r.player_id === 26).length, 53);
  assert.deepEqual(calls, [[0, 499], [500, 999], [1000, 1499]]);
});
test("batched team associations retain every row and deduplicate filter IDs", async () => {
  const ids = Array.from({ length: 130 }, (_, i) => i + 1);
  const rows = ids.flatMap(team_id => Array.from({ length: 11 }, (_, i) => ({ team_id, player_id: i + 1 })));
  const response = await fetchAllByIds([...ids, 1, 100], async (batch, from, to) => {
    assert.ok(batch.length <= 100);
    return { data: rows.filter(row => batch.includes(row.team_id)).slice(from, to + 1), error: null };
  });
  assert.equal(response.error, null);
  assert.deepEqual(response.data, rows);
});
test("a failed page never returns partial statistics", async () => {
  const error = { message: "page failed" };
  assert.deepEqual(await fetchAllPages(async from => from === 0
    ? { data: Array(500).fill(1), error: null }
    : { data: null, error }), { data: null, error });
});
test("empty or exact-multiple pages terminate correctly", async () => {
  assert.deepEqual(await fetchAllByIds([], async () => assert.fail("empty filter queried")), { data: [], error: null });
  const result = await fetchAllPages(async (from, to) => ({ data: Array.from({ length: 1000 }, (_, i) => i).slice(from, to + 1), error: null }));
  assert.equal(result.data.length, 1000);
});
test("training preset respects selected season dates and limits", () => {
  const season = { start_date: "2027-01-01", end_date: "2027-12-31" };
  const template = getWeeklyTrainingTemplate(season, 4);
  assert.equal(template.firstDate, "2027-01-07");
  assert.equal(template.startTime, "19:00");
  const dates = getWeeklyTrainingDates(template.firstDate, template.lastDate, 4);
  assert.equal(dates.length, 52);
  assert.ok(dates.every(date => date >= season.start_date && date <= season.end_date));
  assert.equal(getWeeklyTrainingTemplate({start_date:"2027-01-01",end_date:"2027-01-02"},4).firstDate,"");
});
