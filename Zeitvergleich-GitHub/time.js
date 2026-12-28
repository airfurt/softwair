"use strict";

const Time = (() => {
  const minute = 60_000;
  const day = 86_400_000;
  const berlin = "Europe/Berlin";
  const partsFormatters = new Map();
  const zoneFormatters = new Map();
  const offsetCache = new Map();
  const dateFormatter = new Intl.DateTimeFormat("de-DE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
  });

  function civilTime(parts) {
    const date = new Date(0);
    date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
    date.setUTCHours(parts.hour ?? 0, parts.minute ?? 0, parts.second ?? 0, 0);
    return date.getTime();
  }

  function partsAt(instant, zone) {
    if (!partsFormatters.has(zone)) {
      partsFormatters.set(zone, new Intl.DateTimeFormat("en-GB", {
        timeZone: zone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
        year: "numeric", month: "numeric", day: "numeric",
        hour: "numeric", minute: "numeric", second: "numeric"
      }));
    }
    const parts = {};
    for (const { type, value } of partsFormatters.get(zone).formatToParts(instant)) {
      if (type !== "literal") parts[type] = Number(value);
    }
    return parts;
  }

  function offsetAt(instant, zone) {
    return civilTime(partsAt(instant, zone)) - Math.floor(instant / 1000) * 1000;
  }

  function dayStart(parts) {
    return civilTime({ year: parts.year, month: parts.month, day: parts.day });
  }

  function offsetsNear(parts, zone) {
    const start = dayStart(parts);
    const key = zone + "/" + start;
    if (!offsetCache.has(key)) {
      // Sample on both sides of any IANA offset change near this local day.
      const offsets = new Set();
      for (let hours = -42; hours <= 66; hours += 6) {
        offsets.add(offsetAt(start + hours * 60 * minute, zone));
      }
      if (offsetCache.size >= 24) offsetCache.delete(offsetCache.keys().next().value);
      offsetCache.set(key, [...offsets]);
    }
    return offsetCache.get(key);
  }

  function resolve(parts, zone) {
    const requested = civilTime(parts);
    const matches = [];
    let next = null;
    let nextWall = Infinity;
    for (const offset of offsetsNear(parts, zone)) {
      const instant = requested - offset;
      const wall = civilTime(partsAt(instant, zone));
      if (wall === requested) matches.push(instant);
      if (wall > requested && wall < nextWall) {
        next = instant;
        nextWall = wall;
      }
    }
    return { matches: matches.sort((a, b) => a - b), next };
  }

  function dateShift(reference, destination) {
    return (dayStart(destination) - dayStart(reference)) / day;
  }

  function dateLabel(parts) {
    return dateFormatter.format(dayStart(parts));
  }

  const pad = (value) => String(value).padStart(2, "0");
  const timeValue = (parts) => pad(parts.hour) + ":" + pad(parts.minute);
  const dateValue = (parts) => String(parts.year).padStart(4, "0") + "-" + pad(parts.month) + "-" + pad(parts.day);

  function offsetLabel(offset) {
    const total = Math.round(Math.abs(offset) / 1000);
    const sign = offset < 0 ? "−" : "+";
    const seconds = total % 60;
    return "UTC" + sign + pad(Math.floor(total / 3600)) + ":" + pad(Math.floor(total / 60) % 60)
      + (seconds ? ":" + pad(seconds) : "");
  }

  function zoneName(instant, zone) {
    if (!zoneFormatters.has(zone)) {
      zoneFormatters.set(zone, [
        new Intl.DateTimeFormat("de-DE", { timeZone: zone, timeZoneName: "short" }),
        new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }),
        new Intl.DateTimeFormat("de-DE", { timeZone: zone, timeZoneName: "long" })
      ]);
    }
    const names = zoneFormatters.get(zone).map(formatter =>
      formatter.formatToParts(instant).find(part => part.type === "timeZoneName").value
    );
    const [germanShort, englishShort, germanLong] = names;
    if (zone === berlin && germanLong.startsWith("Mitteleuropäische")) {
      return germanLong.includes("Sommerzeit") ? "MESZ" : "MEZ";
    }
    if (!/^(GMT|UTC)[+−-]/.test(germanShort) && germanShort !== "GMT") return germanShort;
    if (!/^(GMT|UTC)[+−-]/.test(englishShort)) return englishShort;
    return germanLong;
  }

  function differenceLabel(offset) {
    if (offset === 0) return "Gleiche Uhrzeit";
    const total = Math.round(Math.abs(offset) / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = total % 60;
    const units = [];
    if (hours) units.push(hours + (hours === 1 ? " Stunde" : " Stunden"));
    if (minutes) units.push(minutes + (minutes === 1 ? " Minute" : " Minuten"));
    if (seconds) units.push(seconds + (seconds === 1 ? " Sekunde" : " Sekunden"));
    return units.join(" ") + (offset < 0 ? " zurück" : " voraus");
  }

  return { minute, berlin, partsAt, offsetAt, resolve, dateShift, dateLabel, pad, timeValue, dateValue,
    offsetLabel, zoneName, differenceLabel };
})();

if (typeof module !== "undefined") module.exports = Time;
