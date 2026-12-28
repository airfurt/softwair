"use strict";

const byId = (id) => document.getElementById(id);
const read = (root, selector) => root.querySelector(selector);
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

const popular = [
  "America/New_York", "Europe/London", "Europe/Paris", "America/Los_Angeles",
  "Asia/Tokyo", "Asia/Dubai", "Asia/Singapore", "Australia/Sydney"
];

const regions = new Intl.DisplayNames(["de"], { type: "region" });
const normalize = (text) => text.toLocaleLowerCase("de-DE").replaceAll("ß", "ss")
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const cities = zoneRows.flatMap(([countryCode, zone, city, aliases], index) => {
  try {
    new Intl.DateTimeFormat("de", { timeZone: zone });
  } catch {
    return [];
  }
  const country = countryCode ? regions.of(countryCode) : "Zeitzone";
  return [{
    id: zoneRows.findIndex(row => row[1] === zone) === index ? zone : zone + "/" + city,
    zone, city, country,
    search: normalize([city, country, zone, aliases].join(" "))
  }];
}).sort((first, second) => first.city.localeCompare(second.city, "de"));

const citiesByID = new Map(cities.map(city => [city.id, city]));
const storageKey = "zeitvergleich.stadt";
function storedCity() {
  try {
    const id = window.bitrigPreferences?.city ?? localStorage.getItem(storageKey);
    if (citiesByID.has(id)) return citiesByID.get(id);
  } catch {
    // The converter also works when the browser blocks storage.
  }
  return citiesByID.get("America/New_York");
}

const state = { instant: Date.now(), live: true, city: storedCity(), problem: null };

function card(id) {
  const root = byId(id);
  return {
    id, root, hour: read(root, '[data-part="hour"]'), minute: read(root, '[data-part="minute"]'),
    timePicker: read(root, "[data-time-picker]"), slider: read(root, "[data-time-slider]"),
    date: read(root, "[data-date]"),
    dateLabel: read(root, "[data-date-label]"), shift: read(root, "[data-date-shift]"),
    daylight: read(root, "[data-daylight]"), zoneLabel: read(root, "[data-zone-label]"),
    offset: read(root, "[data-offset]"), notice: read(root, "[data-notice]")
  };
}
const berlin = card("berlin");
const destination = card("destination");
const cards = [berlin, destination];
const zoneOf = (view) => view === berlin ? Time.berlin : state.city.zone;
const cityOf = (view) => view === berlin ? "Berlin" : state.city.city;
const partsForEdit = (view) => state.problem?.view === view
  ? state.problem.requested
  : Time.partsAt(state.instant, zoneOf(view));

function setValue(input, value) {
  if (input.value !== value) input.value = value;
}

function render() {
  const berlinParts = partsForEdit(berlin);
  const cityParts = partsForEdit(destination);
  byId("mode").dataset.live = state.live;
  setText(byId("mode-label"), state.live ? "Live" : "Manuell");
  setText(byId("city-name"), state.city.city);
  setText(byId("city-country"), state.city.country);
  const title = "Uhr für " + state.city.city;
  if (destination.root.getAttribute("aria-label") !== title) {
    destination.root.setAttribute("aria-label", title);
    read(destination.root, ".time-entry").setAttribute("aria-label", "Uhrzeit in " + state.city.city);
    destination.hour.setAttribute("aria-label", "Stunden in " + state.city.city);
    destination.minute.setAttribute("aria-label", "Minuten in " + state.city.city);
    destination.date.setAttribute("aria-label", "Datum in " + state.city.city);
    destination.timePicker.setAttribute("aria-label", "Zeitauswahl für " + state.city.city);
    setText(read(destination.root, "[data-slider-label]"), "Uhrzeit in " + state.city.city + " verschieben");
    byId("select-city").setAttribute("aria-label", "Stadt auswählen, aktuell " + state.city.city);
  }

  const berlinOffset = Time.offsetAt(state.instant, Time.berlin);
  const cityOffset = Time.offsetAt(state.instant, state.city.zone);
  setText(byId("difference"), state.problem ? "Uhrzeit nicht verfügbar" : Time.differenceLabel(cityOffset - berlinOffset));
  renderCard(berlin, berlinParts, berlinOffset, 0);
  renderCard(destination, cityParts, cityOffset, Time.dateShift(berlinParts, cityParts));
}

function renderCard(view, parts, offset, shift) {
  if (!view.hour.hasAttribute("data-draft")) setValue(view.hour, Time.pad(parts.hour));
  if (!view.minute.hasAttribute("data-draft")) setValue(view.minute, Time.pad(parts.minute));
  setValue(view.slider, String(parts.hour * 60 + parts.minute));
  view.slider.setAttribute("aria-valuetext", Time.timeValue(parts) + " Uhr");
  if (document.activeElement !== view.timePicker) setValue(view.timePicker, Time.timeValue(parts));
  if (document.activeElement !== view.date) setValue(view.date, Time.dateValue(parts));
  setText(view.dateLabel, Time.dateLabel(parts));
  view.shift.hidden = shift === 0;
  if (shift) {
    setText(view.shift, shift === -1 ? "Vortag" : shift === 1 ? "Folgetag" : (shift > 0 ? "+" : "−") + Math.abs(shift) + " Tage");
    view.shift.title = "Kalendertag im Vergleich zu Berlin";
  }

  const night = parts.hour < 6 || parts.hour >= 18;
  view.daylight.toggleAttribute("data-night", night);
  read(view.daylight, "use").setAttribute("href", night ? "#moon" : "#sun");
  setText(read(view.daylight, "span"), night ? "Nacht" : "Tag");
  const unavailable = state.problem?.view === view;
  setText(view.zoneLabel, unavailable ? "Zeitumstellung" : Time.zoneName(state.instant, zoneOf(view)));
  view.offset.hidden = unavailable;
  if (!unavailable) setText(view.offset, Time.offsetLabel(offset));
  renderNotice(view, parts, offset);
}

function showNotice(view, message, actions = []) {
  const notice = view.notice;
  if (!message) {
    notice.hidden = true;
    notice.replaceChildren();
    delete notice.dataset.message;
    return;
  }
  const key = JSON.stringify([message, actions.map(action => action.label)]);
  if (notice.dataset.message !== key) {
    notice.dataset.message = key;
    const text = document.createElement("p");
    text.setAttribute("role", "status");
    text.textContent = message;
    notice.replaceChildren(text);
    if (actions.length) {
      const row = document.createElement("div");
      row.className = "notice-actions";
      for (const action of actions) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = action.label;
        button.addEventListener("click", () => setInstant(action.instant, view.timePicker));
        row.append(button);
      }
      notice.append(row);
    }
  }
  notice.hidden = false;
  notice.querySelectorAll("button").forEach((button, index) => {
    if (actions[index].selected !== undefined) button.setAttribute("aria-pressed", actions[index].selected);
  });
}

function renderNotice(view, parts, offset) {
  const zone = zoneOf(view);
  if (state.problem?.view === view) {
    const { message, next } = state.problem;
    const actions = next === null ? [] : [{
      label: "Auf " + Time.timeValue(Time.partsAt(next, zone)) + " Uhr setzen", instant: next
    }];
    showNotice(view, message, actions);
    return;
  }
  const { matches } = Time.resolve({ ...parts, second: 0 }, zone);
  if (matches.length < 2) {
    showNotice(view);
    return;
  }
  showNotice(view, Time.timeValue(parts) + " Uhr kommt wegen der Zeitumstellung zweimal vor.",
    matches.map((instant, index) => {
      const optionOffset = Time.offsetAt(instant, zone);
      return {
        label: (index + 1) + ". Mal · " + Time.offsetLabel(optionOffset),
        instant, selected: offset === optionOffset
      };
    })
  );
}

function clearDrafts() {
  for (const view of cards) {
    view.hour.removeAttribute("data-draft");
    view.minute.removeAttribute("data-draft");
    view.hour.removeAttribute("aria-invalid");
    view.minute.removeAttribute("aria-invalid");
  }
}

function setInstant(instant, fallbackFocus) {
  const active = document.activeElement;
  state.instant = instant;
  state.live = false;
  state.problem = null;
  clearDrafts();
  render();
  if (fallbackFocus && !active.isConnected) fallbackFocus.focus();
}

function apply(view, parts) {
  const zone = zoneOf(view);
  const requested = { ...parts, second: 0 };
  const currentParts = Time.partsAt(state.instant, zone);
  if (!state.problem && Time.dateValue(parts) === Time.dateValue(currentParts)
      && Time.timeValue(parts) === Time.timeValue(currentParts)) return;

  const { matches, next } = Time.resolve(requested, zone);
  if (!matches.length) {
    state.live = false;
    state.problem = {
      view, next, requested,
      message: Time.timeValue(parts) + " Uhr gibt es am " + Time.dateLabel(parts)
        + " in " + cityOf(view) + " wegen der Zeitumstellung nicht."
    };
    clearDrafts();
    render();
    return;
  }
  const currentOffset = Time.offsetAt(state.instant, zone);
  const sameDate = Time.dateValue(parts) === Time.dateValue(currentParts);
  const preferred = sameDate ? matches.find(instant => Time.offsetAt(instant, zone) === currentOffset) : undefined;
  setInstant(preferred ?? matches[0]);
}

function commitField(view, input) {
  const part = input.dataset.part;
  const max = part === "hour" ? 23 : 59;
  if (!/^\d{1,2}$/.test(input.value) || Number(input.value) > max) return false;
  apply(view, { ...partsForEdit(view), [part]: Number(input.value) });
  return true;
}

for (const view of cards) {
  view.slider.addEventListener("input", () => {
    const minutes = Number(view.slider.value);
    apply(view, {
      ...partsForEdit(view),
      hour: Math.floor(minutes / 60),
      minute: minutes % 60
    });
  });

  for (const input of [view.hour, view.minute]) {
    input.addEventListener("focus", () => {
      requestAnimationFrame(() => { if (document.activeElement === input && !input.hasAttribute("data-draft")) input.select(); });
    });
    input.addEventListener("input", (event) => {
      const digits = input.value.replace(/\D/g, "").slice(0, 2);
      setValue(input, digits);
      input.setAttribute("data-draft", "");
      if (digits.length < 2) {
        input.removeAttribute("aria-invalid");
        return;
      }
      const accepted = commitField(view, input);
      input.toggleAttribute("aria-invalid", !accepted);
      if (accepted && input === view.hour && event.inputType === "insertText") view.minute.focus();
    });
    input.addEventListener("blur", () => {
      if (input.hasAttribute("data-draft")) commitField(view, input);
      input.removeAttribute("data-draft");
      input.removeAttribute("aria-invalid");
      render();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        if (input === view.hour) view.minute.focus();
        else input.blur();
      }
      if (event.key === ":") {
        event.preventDefault();
        view.minute.focus();
      }
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        const part = input.dataset.part;
        const parts = partsForEdit(view);
        const count = part === "hour" ? 24 : 60;
        const step = event.key === "ArrowUp" ? 1 : -1;
        apply(view, { ...parts, [part]: (parts[part] + step + count) % count });
        input.select();
      }
      if (event.key === "Escape") {
        input.removeAttribute("data-draft");
        input.blur();
      }
    });
    input.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text")?.trim() ?? "";
      const match = /^(\d{1,2}):(\d{2})$/.exec(text);
      if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return;
      event.preventDefault();
      apply(view, { ...partsForEdit(view), hour: Number(match[1]), minute: Number(match[2]) });
    });
  }

  const changeTime = () => {
    if (!view.timePicker.validity.valid || !view.timePicker.value) return;
    const [hour, minute] = view.timePicker.value.split(":").map(Number);
    apply(view, { ...partsForEdit(view), hour, minute });
  };
  view.timePicker.addEventListener("input", changeTime);
  view.timePicker.addEventListener("change", changeTime);
  view.timePicker.addEventListener("blur", () => setValue(view.timePicker, Time.timeValue(partsForEdit(view))));

  const changeDate = () => {
    if (!view.date.validity.valid || !view.date.value) return;
    const [year, month, day] = view.date.value.split("-").map(Number);
    if (year < 1 || year > 9999) return;
    apply(view, { ...partsForEdit(view), year, month, day });
  };
  view.date.addEventListener("input", changeDate);
  view.date.addEventListener("change", changeDate);
  view.date.addEventListener("blur", () => setValue(view.date, Time.dateValue(partsForEdit(view))));

  for (const picker of [view.timePicker, view.date]) {
    picker.addEventListener("click", () => {
      // On Safari the native control handles opening the picker when showPicker is unavailable.
      try { picker.showPicker?.(); } catch { }
    });
  }
}

byId("now").addEventListener("click", () => {
  state.live = true;
  state.instant = Date.now();
  state.problem = null;
  clearDrafts();
  render();
});

function tick() {
  if (state.live) {
    const now = Date.now();
    const currentMinute = Math.floor(state.instant / Time.minute);
    state.instant = now;
    if (Math.floor(now / Time.minute) !== currentMinute) render();
  }
}
setInterval(tick, 500);
document.addEventListener("visibilitychange", tick);

const dialog = byId("city-dialog");
const openDialog = byId("select-city");
const citySearch = byId("city-search");
const cityList = byId("city-list");

function chooseCity(city) {
  state.city = city;
  state.problem = null;
  clearDrafts();
  try {
    window.webkit?.messageHandlers?.cityPreference?.postMessage(city.id);
    localStorage.setItem(storageKey, city.id);
  } catch { }
  dialog.close();
  render();
}

function listSection(fragment, heading, entries) {
  if (entries.length === 0) return;
  if (heading) {
    const title = document.createElement("h3");
    title.textContent = heading;
    fragment.append(title);
  }
  for (const city of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "city-option";
    button.setAttribute("aria-pressed", city.id === state.city.id);
    const label = document.createElement("span");
    const name = document.createElement("span");
    name.className = "option-name";
    name.textContent = city.city;
    const detail = document.createElement("span");
    detail.className = "option-detail";
    detail.textContent = city.country + " · " + city.zone;
    label.append(name, detail);
    button.append(label);
    if (city.id === state.city.id) {
      button.insertAdjacentHTML("beforeend", '<svg class="icon" aria-hidden="true"><use href="#check"/></svg>');
    }
    button.addEventListener("click", () => chooseCity(city));
    fragment.append(button);
  }
}

function renderCities() {
  const query = normalize(citySearch.value);
  const list = document.createDocumentFragment();
  if (query) {
    const terms = query.split(" ");
    const matches = cities.filter(city => terms.every(term => city.search.includes(term)));
    const rank = (city) => normalize(city.city) === query ? 0
      : normalize(city.city).startsWith(query) ? 1 : 2;
    matches.sort((a, b) => rank(a) - rank(b));
    listSection(list, "", matches);
    setText(byId("search-status"), matches.length + " Treffer gefunden");
    if (!matches.length) {
      const message = document.createElement("p");
      message.className = "empty";
      message.textContent = "Keine passende Stadt oder Zeitzone gefunden.";
      list.append(message);
    }
  } else {
    const favorites = popular.map(id => citiesByID.get(id)).filter(Boolean);
    listSection(list, "Häufig gewählt", favorites);
    listSection(list, "Alle Städte und Zeitzonen", cities.filter(city => !popular.includes(city.id)));
    setText(byId("search-status"), "");
  }
  cityList.replaceChildren(list);
  cityList.scrollTop = 0;
}

openDialog.setAttribute("aria-expanded", "false");
openDialog.addEventListener("click", () => {
  citySearch.value = "";
  renderCities();
  dialog.showModal();
  openDialog.setAttribute("aria-expanded", "true");
  citySearch.focus();
});
byId("close-dialog").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  openDialog.setAttribute("aria-expanded", "false");
  openDialog.focus();
});
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
citySearch.addEventListener("input", renderCities);
citySearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === "ArrowDown") {
    const first = read(cityList, "button");
    if (!first) return;
    event.preventDefault();
    if (event.key === "Enter") first.click();
    else first.focus();
  }
});

render();
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Offline-Speicher:", error));
}
