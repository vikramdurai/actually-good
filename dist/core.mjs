export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const defaults = {
  Breakfast: ["07:45", "09:30"],
  Lunch: ["12:00", "14:30"],
  Snacks: ["17:15", "18:30"],
  Dinner: ["19:45", "21:30"],
};
export function parsePages(pages) {
  const meals = [];
  for (const items of pages) {
    const text = items.map((i) => i.str).join(" ");
    const cycle = /EVEN\s+WEEK/i.test(text)
      ? "Even"
      : /ODD\s+WEEK/i.test(text)
        ? "Odd"
        : "Weekly";
    const headers = days.map((day) =>
      items.find((i) => i.str.trim().toLowerCase() === day.toLowerCase()),
    );
    if (headers.some((x) => !x)) continue;
    const centers = headers.map((i) => i.x + i.width / 2);
    const sections = items
      .filter((i) =>
        /^(Breakfast|Lunch|Snacks|Dinner)\s*(\(|$)/i.test(i.str.trim()),
      )
      .map((i) => ({
        ...i,
        type: i.str.match(/Breakfast|Lunch|Snacks|Dinner/i)[0],
      }))
      .sort((a, b) => b.y - a.y);
    for (let s = 0; s < sections.length; s++) {
      const sec = sections[s];
      const bottom = sections[s + 1]?.y ?? -Infinity;
      for (let d = 0; d < 7; d++) {
        const left = d === 0 ? -Infinity : (centers[d - 1] + centers[d]) / 2;
        const right = d === 6 ? Infinity : (centers[d] + centers[d + 1]) / 2;
        const cells = items
          .filter(
            (i) =>
              i.y < sec.y - 3 &&
              i.y > bottom + 3 &&
              i.x >= left &&
              i.x < right &&
              i.str.trim() &&
              !/^Note:|^The menus presented/i.test(i.str),
          )
          .sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));
        const lines = [];
        for (const i of cells) {
          const prev = lines.at(-1);
          if (prev && Math.abs(prev.y - i.y) < 4)
            prev.text += " " + i.str.trim();
          else lines.push({ y: i.y, text: i.str.trim() });
        }
        let dishes = lines
          .map((i) => i.text)
          .join("\n")
          .trim();
        if (s === sections.length - 1)
          dishes = dishes.split(/Note:/i)[0].trim();
        if (dishes)
          meals.push({
            id: crypto.randomUUID(),
            day: d,
            type: sec.type,
            cycle,
            dishes,
            start: defaults[sec.type][0],
            end: defaults[sec.type][1],
            vote: null,
          });
      }
    }
  }
  return meals;
}
export function dateString(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function occurrences(meals, start, end, anchor) {
  if (
    ![start, end, anchor].every((value) => {
      const date = new Date(value + "T12:00:00");
      return (
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(date.getTime()) &&
        dateString(date) === value
      );
    })
  )
    throw Error("Choose a first date, last date, and odd-week Monday.");
  const a = new Date(anchor + "T12:00:00"),
    first = new Date(start + "T12:00:00"),
    last = new Date(end + "T12:00:00");
  if (first > last)
    throw Error("The last date must be on or after the first date.");
  if ((last - first) / 86400000 > 730)
    throw Error("Choose a range of two years or less.");
  if (a.getDay() !== 1) throw Error("The odd-week anchor must be a Monday.");
  const result = [];
  for (const m of meals.filter((m) => m.vote === true)) {
    if (!m.dishes.trim()) throw Error("Enter dishes for every selected meal.");
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(m.start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(m.end) ||
      m.end <= m.start
    )
      throw Error(
        "Every selected meal needs an end time after its start time.",
      );
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      const week = Math.floor(Math.round((d - a) / 86400000) / 7);
      const cycle = ((week % 2) + 2) % 2 === 0 ? "Odd" : "Even";
      if (
        (d.getDay() + 6) % 7 === Number(m.day) &&
        (m.cycle === "Weekly" || m.cycle === cycle)
      )
        result.push({ ...m, date: dateString(d) });
    }
  }
  return result.sort((a, b) =>
    (a.date + a.start).localeCompare(b.date + b.start),
  );
}
export function stamp(date, time) {
  return date.replaceAll("-", "") + "T" + time.replace(":", "") + "00";
}
export function escapeICS(s) {
  return String(s)
    .replaceAll("\\", "\\\\")
    .replaceAll("\r", "")
    .replaceAll("\n", "\\n")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,");
}
function fold(line) {
  const out = [];
  let part = "";
  for (const c of line) {
    if (new TextEncoder().encode(part + c).length > 73) {
      out.push(part);
      part = " " + c;
    } else part += c;
  }
  out.push(part);
  return out.join("\r\n");
}
export function calendar(events, zone, location) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Actually Good//Dining Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const e of events)
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}-${e.date}@actuallygood.local`,
      `DTSTAMP:${new Date()
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "")}`,
      `DTSTART;TZID=${zone}:${stamp(e.date, e.start)}`,
      `DTEND;TZID=${zone}:${stamp(e.date, e.end)}`,
      `SUMMARY:${escapeICS("Actually good " + e.type.toLowerCase() + ": " + e.dishes.split("\n")[0])}`,
      `DESCRIPTION:${escapeICS(e.dishes)}`,
      `LOCATION:${escapeICS(location)}`,
      "END:VEVENT",
    );
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
