import {
  days,
  defaults,
  parsePages,
  dateString,
  occurrences,
  calendar,
  stamp,
} from "./core.mjs";
const $ = (s) => document.querySelector(s);
let meals = [],
  filter = "All";
let storage = true;
let saved;
try {
  saved = JSON.parse(localStorage.getItem("actually-good-v1") || "null");
  if (saved && Array.isArray(saved.meals)) meals = saved.meals;
} catch {
  storage = false;
}
const today = new Date(),
  monday = new Date(today);
monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
const finish = new Date(today);
finish.setDate(finish.getDate() + 27);
const zones = [
  ...new Set([
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...(Intl.supportedValuesOf?.("timeZone") || [
      "Asia/Kolkata",
      "America/New_York",
      "Europe/London",
      "UTC",
    ]),
  ]),
];
for (const z of zones) {
  const o = document.createElement("option");
  o.value = z;
  o.textContent = z;
  $("#timezone").append(o);
}
for (const [id, value] of Object.entries({
  start: dateString(today),
  end: dateString(finish),
  anchor: dateString(monday),
  location: "",
  timezone: zones[0],
}))
  $("#" + id).value = saved?.[id] ?? value;
function save() {
  try {
    localStorage.setItem(
      "actually-good-v1",
      JSON.stringify({
        meals,
        ...Object.fromEntries(
          ["start", "end", "anchor", "location", "timezone"].map((id) => [
            id,
            $("#" + id).value,
          ]),
        ),
      }),
    );
  } catch {
    storage = false;
  }
}
function status(s) {
  $("#status").textContent = s;
}
function events() {
  return occurrences(
    meals,
    $("#start").value,
    $("#end").value,
    $("#anchor").value,
  );
}
function summary() {
  const selected = meals.filter((m) => m.vote === true).length;
  $("#count").textContent = selected;
  try {
    const es = events();
    $("#event-count").textContent = es.length
      ? `${es.length} calendar events · ${$("#timezone").value}`
      : selected
        ? "No matching dates in this range."
        : "Select meals to build your calendar.";
    $("#export").disabled = !es.length;
  } catch (e) {
    $("#event-count").textContent = e.message;
    $("#export").disabled = true;
  }
  save();
}
function node(tag, props = {}, text) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  if (text !== undefined) e.textContent = text;
  return e;
}
function render() {
  const box = $("#meals");
  box.replaceChildren();
  const list = meals.filter(
    (m) =>
      (filter === "All" || m.type === filter) &&
      (!$("#only").checked || m.vote === true),
  );
  for (const m of list) {
    const card = node("article", {
      className: "meal" + (m.vote === true ? " selected" : ""),
    });
    const top = node("div", { className: "meal-top" });
    const kind = node("select", { ariaLabel: "Meal type" });
    for (const t of Object.keys(defaults))
      kind.append(node("option", { value: t, selected: t === m.type }, t));
    kind.onchange = () => {
      m.type = kind.value;
      [m.start, m.end] = defaults[m.type];
      render();
    };
    top.append(kind);
    const cycle = node("select", { ariaLabel: "Week pattern" });
    for (const c of ["Weekly", "Odd", "Even"])
      cycle.append(
        node(
          "option",
          { value: c, selected: c === m.cycle },
          c === "Weekly" ? "Every week" : c + " week",
        ),
      );
    cycle.onchange = () => {
      m.cycle = cycle.value;
      summary();
    };
    top.append(cycle);
    card.append(top);
    const day = node("select", { ariaLabel: "Day of week" });
    days.forEach((d, i) =>
      day.append(
        node("option", { value: i, selected: i === Number(m.day) }, d),
      ),
    );
    day.onchange = () => {
      m.day = Number(day.value);
      summary();
    };
    card.append(node("h3", {}, days[m.day]), day);
    const dishes = node("textarea", {
      value: m.dishes,
      ariaLabel: days[m.day] + " " + m.type + " dishes",
    });
    dishes.oninput = () => {
      m.dishes = dishes.value;
      summary();
    };
    card.append(dishes);
    const times = node("div", { className: "times" });
    for (const key of ["start", "end"]) {
      const label = node("label", {}, key === "start" ? "Starts" : "Ends");
      const input = node("input", {
        type: "time",
        value: m[key],
        ariaLabel: m.type + " " + key,
      });
      input.onchange = () => {
        m[key] = input.value;
        summary();
      };
      label.append(input);
      times.append(label);
    }
    card.append(times);
    const votes = node("div", { className: "vote" });
    for (const [value, label] of [
      [true, "♡ Actually good"],
      [false, "I’ll pass"],
    ]) {
      const button = node(
        "button",
        { className: m.vote === value ? "on" : "" },
        label,
      );
      button.setAttribute("aria-pressed", m.vote === value);
      button.onclick = () => {
        m.vote = m.vote === value ? null : value;
        render();
      };
      votes.append(button);
    }
    card.append(votes);
    const foot = node("div", { className: "meal-foot" });
    const google = node("button", {}, "Google Calendar ↗");
    google.onclick = () => {
      try {
        const e = occurrences(
          [{ ...m, vote: true }],
          $("#start").value,
          $("#end").value,
          $("#anchor").value,
        )[0];
        if (!e)
          throw Error(
            "No occurrence of this meal in your selected date range.",
          );
        const params = new URLSearchParams({
          action: "TEMPLATE",
          text: "Actually good " + m.type.toLowerCase(),
          details: m.dishes,
          location: $("#location").value,
          ctz: $("#timezone").value,
          dates: stamp(e.date, e.start) + "/" + stamp(e.date, e.end),
        });
        window.open(
          "https://calendar.google.com/calendar/render?" + params,
          "_blank",
          "noopener",
        );
      } catch (e) {
        status(e.message);
      }
    };
    const del = node("button", {}, "Remove");
    del.onclick = () => {
      meals = meals.filter((x) => x.id !== m.id);
      render();
    };
    foot.append(google, del);
    card.append(foot);
    box.append(card);
  }
  if (!list.length)
    box.append(
      node(
        "div",
        { className: "empty" },
        meals.length
          ? "No meals match this filter."
          : "Your next great meal starts with a menu. ↥",
      ),
    );
  $("#description").textContent = meals.length
    ? `${meals.length} meal slots · Edit anything that needs correcting, then choose your favorites.`
    : "Load a menu to get started, or add a meal yourself.";
  summary();
}
$("#filters").onclick = (e) => {
  if (!e.target.dataset.filter) return;
  filter = e.target.dataset.filter;
  $("#filters .active").classList.remove("active");
  e.target.classList.add("active");
  render();
};
$("#only").onchange = render;
for (const id of ["start", "end", "anchor", "location", "timezone"])
  $("#" + id).onchange = summary;
$("#add").onclick = () => {
  filter = "All";
  $("#only").checked = false;
  $("#filters .active").classList.remove("active");
  $("#filters button").classList.add("active");
  meals.unshift({
    id: crypto.randomUUID(),
    day: 0,
    type: "Lunch",
    cycle: "Weekly",
    dishes: "",
    start: "12:00",
    end: "13:00",
    vote: null,
  });
  render();
  $("#review").scrollIntoView({ behavior: "smooth" });
};
$("#sample").onclick = async () => {
  try {
    const r = await fetch("campus-menu.json");
    if (!r.ok) throw Error("Sample menu could not be loaded.");
    const pages = await r.json();
    const parsed = parsePages(pages);
    if (!parsed.length) throw Error("Sample menu could not be read.");
    if (
      meals.length &&
      !confirm("Replace your current menu and picks with the campus menu?")
    )
      return;
    meals = parsed;
    $("#start").value = "2026-09-01";
    $("#end").value = "2026-10-31";
    $("#anchor").value = "2026-08-31";
    status(
      "Loaded the September–October 2026 campus menu. Confirm the odd-week anchor with your dining hall.",
    );
    render();
    $("#review").scrollIntoView({ behavior: "smooth" });
  } catch (e) {
    status(e.message);
  }
};
async function upload(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) || file.size > 20 * 1024 * 1024) {
    status("Choose a PDF smaller than 20 MB.");
    return;
  }
  status("Reading " + file.name + "…");
  $("#pdf").disabled = true;
  try {
    let lib;
    try {
      lib =
        await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
    } catch {
      throw Error(
        "The PDF reader could not load. Check your internet connection, try the campus menu, or add meals manually.",
      );
    }
    lib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
    const pdf = await lib.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    }).promise;
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .filter((i) => i.str)
          .map((i) => ({
            str: i.str,
            x: i.transform[4],
            y: i.transform[5],
            width: i.width,
          })),
      );
    }
    await pdf.destroy();
    const parsed = parsePages(pages);
    if (!parsed.length)
      throw Error(
        "Could not identify a weekday-column menu. Scanned or differently arranged PDFs need manual meal entry. Your existing picks are unchanged.",
      );
    if (
      meals.length &&
      !confirm("Replace your current menu and picks with this PDF?")
    ) {
      status("Kept your current menu.");
      return;
    }
    meals = parsed;
    render();
    status(
      `Read ${parsed.length} meal slots from ${file.name}. Review dishes, weekdays, week pattern, and times below.`,
    );
    $("#review").scrollIntoView({ behavior: "smooth" });
  } catch (e) {
    status(e.message || "Unable to read this PDF. Try manual meal entry.");
  } finally {
    $("#pdf").disabled = false;
    $("#pdf").value = "";
  }
}
$("#pdf").onchange = (e) => upload(e.target.files[0]);
const drop = $("#drop");
for (const name of ["dragover", "dragleave", "drop"])
  drop.addEventListener(name, (e) => {
    e.preventDefault();
    drop.classList.toggle("drag", name === "dragover");
    if (name === "drop") upload(e.dataTransfer.files[0]);
  });
$("#export").onclick = () => {
  try {
    const es = events();
    if (!es.length) return;
    const blob = new Blob(
      [calendar(es, $("#timezone").value, $("#location").value)],
      { type: "text/calendar;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const a = node("a", { href: url, download: "actually-good-meals.ics" });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    status(
      `Downloaded ${es.length} events. Import the .ics file in Google Calendar → Settings → Import & export.`,
    );
  } catch (e) {
    status(e.message);
  }
};
$("#how").onclick = () => $("#help").showModal();
$("#close").onclick = () => $("#help").close();
render();
if (!storage)
  status(
    "Browser storage is unavailable. Your picks will only last for this visit.",
  );
