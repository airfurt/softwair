const assert = require("node:assert/strict");
const test = require("node:test");
const Time = require("../time.js");

const berlin = Time.berlin;
const newYork = "America/New_York";
const local = (year, month, day, hour, minute = 0) => ({ year, month, day, hour, minute });

function convert(parts, source, destination) {
  const { matches } = Time.resolve(parts, source);
  assert.equal(matches.length, 1);
  return Time.partsAt(matches[0], destination);
}

test("Berlin und New York lassen sich in beide Richtungen umrechnen", () => {
  assert.equal(Time.timeValue(convert(local(2026, 12, 28, 12), berlin, newYork)), "06:00");
  assert.equal(Time.timeValue(convert(local(2026, 12, 28, 15), newYork, berlin)), "21:00");
});

test("Zeitumstellungen der USA und Deutschlands greifen an unterschiedlichen Tagen", () => {
  assert.equal(Time.timeValue(convert(local(2026, 3, 10, 12), berlin, newYork)), "07:00");
  assert.equal(Time.timeValue(convert(local(2026, 4, 2, 12), berlin, newYork)), "06:00");
  assert.equal(Time.timeValue(convert(local(2026, 10, 28, 12), berlin, newYork)), "07:00");
  assert.equal(Time.timeValue(convert(local(2026, 11, 3, 12), berlin, newYork)), "06:00");
});

test("Vor- und Folgetage funktionieren an einer Jahresgrenze in beide Richtungen", () => {
  const first = local(2026, 1, 1, 1);
  const previous = convert(first, berlin, newYork);
  assert.equal(Time.dateValue(previous), "2025-12-31");
  assert.equal(Time.timeValue(previous), "19:00");
  assert.equal(Time.dateShift(first, previous), -1);

  const firstNY = local(2025, 12, 31, 23);
  const future = convert(firstNY, newYork, berlin);
  assert.equal(Time.dateValue(future), "2026-01-01");
  assert.equal(Time.timeValue(future), "05:00");
  assert.equal(Time.dateShift(firstNY, future), 1);
  assert.equal(Time.dateShift(previous, first), 1);
});

test("Kathmandu und Delhi berücksichtigen Viertel- und Halbstunden", () => {
  const noon = local(2026, 12, 28, 12);
  assert.equal(Time.timeValue(convert(noon, berlin, "Asia/Kathmandu")), "16:45");
  assert.equal(Time.timeValue(convert(noon, berlin, "Asia/Kolkata")), "16:30");
  const instant = Time.resolve(noon, berlin).matches[0];
  const offset = Time.offsetAt(instant, "Asia/Kathmandu");
  assert.equal(Time.offsetLabel(offset), "UTC+05:45");
  assert.equal(Time.differenceLabel(offset - Time.offsetAt(instant, berlin)), "4 Stunden 45 Minuten voraus");
});

test("Eine übersprungene Berliner Stunde hat keinen Treffer und bietet 03:30 an", () => {
  const { matches, next } = Time.resolve(local(2026, 3, 29, 2, 30), berlin);
  assert.deepEqual(matches, []);
  assert.equal(Time.timeValue(Time.partsAt(next, berlin)), "03:30");
});

test("Die doppelte Berliner Stunde führt zu zwei verschiedenen Ortszeiten in New York", () => {
  const { matches } = Time.resolve(local(2026, 10, 25, 2, 30), berlin);
  assert.equal(matches.length, 2);
  assert.equal(matches[1] - matches[0], 60 * Time.minute);
  assert.deepEqual(matches.map(instant => Time.zoneName(instant, berlin)), ["MESZ", "MEZ"]);
  assert.deepEqual(matches.map(instant => Time.timeValue(Time.partsAt(instant, newYork))), ["20:30", "21:30"]);
});

test("New York erkennt die eigene fehlende und doppelte Stunde", () => {
  const gap = Time.resolve(local(2026, 3, 8, 2, 15), newYork);
  assert.deepEqual(gap.matches, []);
  assert.equal(Time.timeValue(Time.partsAt(gap.next, newYork)), "03:15");
  const fold = Time.resolve(local(2026, 11, 1, 1, 15), newYork);
  assert.deepEqual(fold.matches.map(instant => Time.timeValue(Time.partsAt(instant, berlin))), ["06:15", "07:15"]);
});

test("Auf Lord Howe verschiebt die Zeitumstellung die Uhr um eine halbe Stunde", () => {
  const zone = "Australia/Lord_Howe";
  const fold = Time.resolve(local(2026, 4, 5, 1, 45), zone);
  assert.equal(fold.matches[1] - fold.matches[0], 30 * Time.minute);
  const gap = Time.resolve(local(2026, 10, 4, 2, 15), zone);
  assert.deepEqual(gap.matches, []);
  assert.equal(Time.timeValue(Time.partsAt(gap.next, zone)), "02:45");
});

test("Ein durch eine Zeitzonenänderung übersprungener Kalendertag wird erkannt", () => {
  const zone = "Pacific/Apia";
  const gap = Time.resolve(local(2011, 12, 30, 12), zone);
  assert.deepEqual(gap.matches, []);
  assert.equal(Time.dateValue(Time.partsAt(gap.next, zone)), "2011-12-31");
});
