const dialog = document.querySelector("dialog");
const form = document.querySelector("#reservation");
const formBody = document.querySelector(".modal-body");
const confirmation = document.querySelector(".success-message");
const ticketName = document.querySelector("#ticket-name");
const ticketCity = document.querySelector("#ticket-city");
const ticketQty = document.querySelector("#ticket-qty");

function syncNavigation() {
  // Use the browser's decoded target, just like the city chooser and pass.
  const tourStop = document.querySelector(".stop-card:target");
  const missing = location.hash.startsWith("#etape-") && !tourStop;
  const notice = document.querySelector("#stage-notice");
  notice.hidden = !missing;
  if (missing && !dialog.open) notice.scrollIntoView({ block: "nearest" });
  const section = tourStop ? "#evenement" : location.hash || "#top";
  const signup = document.querySelector(".btn-signup");
  const city = tourStop?.querySelector(".stop-card__city").textContent;
  signup.textContent = city ? "Créer mon pass · " + city : "Créer mon pass";
  for (const link of document.querySelectorAll("#nav-links a")) {
    const current = link.hash === section;
    link.classList.toggle("active", current);
    if (current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange", syncNavigation);
syncNavigation();

const { first, last, email, birthdate, quantity } = form.elements;
// The visible tour cards supply the same choices, dates and formats everywhere.
const edition = document.querySelector("#edition").dateTime;
const venues = new Map();
const options = document.querySelector(".city-radios");
const template = document.querySelector("#city-template");
document.querySelectorAll(".stop-card").forEach((card, index) => {
  const city = card.querySelector(".stop-card__city").textContent.trim();
  const option = template.content.cloneNode(true);
  const radio = option.querySelector("input");
  const label = option.querySelector("label");
  radio.id = label.htmlFor = `location${index + 1}`;
  const venue = card.querySelector(".stop-card__meta").textContent;
  const dates = document.createElement("small");
  dates.textContent = venue.split(" · ")[0];
  const name = document.createElement("span");
  name.textContent = city;
  label.append(name, dates);
  radio.value = city;
  options.append(option);
  card.dataset.location = city;
  venues.set(city, {
    radio,
    anchor: card.id,
    venue,
    format: card.querySelector(".stop-card__meta:last-child").textContent,
    stage: card.querySelector(".stop-card__top span").textContent,
  });
});
// These are ordinary section links. Inspect a stop before opening the form.
const cities = document.querySelector(".hero-stage__cities");
for (const [city, stop] of venues) {
  const link = document.createElement("a");
  link.href = "#" + stop.anchor;
  link.textContent = city;
  cities.append(link);
}
cities.hidden = false;
document.querySelector(".hero-stage__caption-title").textContent = "Voir une étape";
const locations = form.elements.namedItem("location");
const summary = document.querySelector("#stop-summary");
const ticketVenue = document.querySelector("#ticket-venue");
const ticketStage = document.querySelector("#ticket-stage");
const stageUrl = document.querySelector("#stage-url");
const tourCity = document.querySelector("#tour-city");
const tourUrl = document.querySelector("#tour-url");

function stageLink(stop) {
  const link = new URL(location.href);
  link.search = "";
  link.hash = stop.anchor;
  // Do not share the local folder name when opening index.html directly.
  return link.protocol === "file:" ? "index.html" + link.hash : link.href;
}

function updateTourLink() {
  const stop = venues.get(tourCity.value);
  if (!stop) {
    tourUrl.value = "";
    tourUrl.dispatchEvent(new Event("change"));
    document.getElementById("tour-summary").textContent = "Sélectionnez une ville pour obtenir son lien.";
    return;
  }
  tourUrl.value = stageLink(stop);
  tourUrl.dispatchEvent(new Event("change"));
  document.getElementById("tour-summary").textContent = stageSummary(tourCity.value, stop);
}
for (const city of venues.keys()) {
  tourCity.add(new Option(city, city));
}
// Following a stage link can reuse the current document. Keep the public
// link in sync without changing the private form or its selected city.
const tourShare = document.querySelector("#tour-share");
tourShare.hidden = false;
function syncTourCity(saved) {
  const target = document.querySelector(".stop-card:target");
  const city = saved?.stage && [...venues.keys()].find(name => venues.get(name).anchor === saved.stage);
  if (city) {
    tourCity.value = city;
    tourShare.open = saved.open === true;
  } else if (target) tourCity.value = target.dataset.location;
  else if (location.hash.startsWith("#etape-")) tourCity.selectedIndex = -1;
  updateTourLink();
}
// A queued toggle from the page we just left can arrive before hashchange.
// Restore the panel during traversal so it cannot overwrite the next entry.
let programmeTimer;
function cancelProgrammeWrite() {
  clearTimeout(programmeTimer);
  programmeTimer = undefined;
}
window.addEventListener("popstate", event => {
  cancelProgrammeWrite();
  if (event.state?.programme) syncTourCity(event.state.programme);
});
window.addEventListener("hashchange", () => syncTourCity(history.state?.programme));
tourCity.addEventListener("change", updateTourLink);

// Only the public programme belongs to this history entry. The chosen city
// in a private pass can differ, and must never populate the sharing field.
function rememberProgramme() {
  cancelProgrammeWrite();
  const programme = { stage: venues.get(tourCity.value)?.anchor, open: tourShare.open };
  try {
    history.replaceState({ ...history.state, programme }, "");
  } catch {
    // The public link still works when an embedded page limits history.
  }
}
// Holding an arrow key can exhaust WebKit's history budget. Keep the
// poster and share field immediate, but batch sustained selection changes.
let nextCityWrite = 0;
tourCity.addEventListener("change", () => {
  const now = performance.now();
  if (nextCityWrite > now + 2400) {
    cancelProgrammeWrite();
    programmeTimer = setTimeout(rememberProgramme, 180);
    return;
  }
  nextCityWrite = Math.max(now, nextCityWrite) + 400;
  rememberProgramme();
});
function flushProgramme() {
  if (programmeTimer !== undefined) rememberProgramme();
}
tourCity.addEventListener("blur", flushProgramme);
document.addEventListener("click", event => {
  if (event.target.closest("a[href]")) flushProgramme();
}, true);
window.addEventListener("pagehide", flushProgramme);
tourShare.addEventListener("toggle", rememberProgramme);
const reloaded = performance.getEntriesByType("navigation")[0]?.type === "reload";
syncTourCity(reloaded ? null : history.state?.programme);
if (reloaded && history.state?.programme) rememberProgramme();

for (const field of [stageUrl, tourUrl]) {
  const panel = field.closest("details");
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "copy-stage";
  copy.textContent = "Copier le lien";
  const feedback = document.createElement("span");
  feedback.setAttribute("role", "status");
  field.after(copy, feedback);

  // The field only contains the public programme URL. A late permission
  // result must never move focus to another city or a reopened pass.
  let attempt = 0;
  function resetCopy() {
    attempt++;
    feedback.textContent = "";
    copy.hidden = !field.value;
  }
  resetCopy();
  field.addEventListener("change", resetCopy);
  panel.addEventListener("toggle", resetCopy);
  copy.addEventListener("click", async () => {
    if (!field.value) return;
    const current = ++attempt;
    copy.focus({ preventScroll: true });
    feedback.textContent = "";
    try {
      await navigator.clipboard.writeText(field.value);
      if (current === attempt) feedback.textContent = "Lien copié.";
    } catch {
      if (current !== attempt || !panel.open) return;
      feedback.textContent = "Copiez le lien dans le champ.";
      if (document.activeElement === copy) selectLink();
    }
  });
  const selectLink = () => {
    field.focus();
    // WebKit can move the caret after the click handler returns.
    requestAnimationFrame(() => {
      if (document.activeElement === field) field.select();
    });
  };
  field.addEventListener("focus", selectLink);
  field.addEventListener("click", selectLink);
}
const ticketFormat = document.querySelector("#ticket-format");
const printTour = document.querySelector("#print-tour");
printTour.hidden = false;
for (const button of [printTour, document.querySelector("#print-pass")]) {
  button.addEventListener("click", () => window.print());
}

function stageSummary(city, stop) {
  return `${city} ${edition} · ${stop.venue} · ${stop.format}`;
}

const dialogTitle = dialog.querySelector("#dialog-title");
const formTitle = dialogTitle.textContent;
const dismiss = dialog.querySelector(".close");
const formDismiss = dismiss.getAttribute("aria-label");

function showPass(ready) {
  formBody.hidden = ready;
  confirmation.hidden = !ready;
  dialogTitle.textContent = ready ? "Pass · " + locations.value : formTitle;
  dismiss.setAttribute("aria-label", ready ? "Effacer le pass et fermer" : formDismiss);
}

function updateVenue() {
  const stop = venues.get(locations.value);
  summary.textContent = stop
    ? stageSummary(locations.value, stop)
    : "Choisissez une ville pour voir la salle et le format.";
}

for (const radio of locations) radio.addEventListener("change", updateVenue);
document.querySelector("#edit-pass").addEventListener("click", () => {
  showPass(false);
  form.querySelector(":checked[name=location]").focus();
});

const terms = document.querySelector("#checkbox1");
const reminder = document.querySelector("#checkbox2");
const ticketReminder = document.querySelector("#ticket-reminder");
const issues = form.querySelector(".form-issues");
let attempted = false;

// The native date picker uses local calendar dates. Refresh the limit if the
// page stays open past midnight or is restored from browser history.
function updateBirthdateLimit() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  birthdate.max = `${today.getFullYear()}-${month}-${day}`;
}

// WebKit on some platforms falls back to a plain text field.
if (birthdate.type === "text") {
  document.querySelector("#birthdate-hint").hidden = false;
  birthdate.setAttribute("aria-describedby", "birthdate-hint");
}

// Count visible characters, including letters made from several code points.
// Spaces and invisible formatting alone cannot satisfy the two-character rule.
const graphemes = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("fr", { granularity: "grapheme" })
  : null;

function hasTwoCharacters(value) {
  const name = value.trim().normalize("NFC");
  let count = 0;
  for (const part of graphemes ? graphemes.segment(name) : name) {
    const character = graphemes ? part.segment : part;
    // Hangul fillers are letters and the empty Braille cell is a symbol.
    // Ignore blank characters for counting only, preserving the entered name.
    const visible = character.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, "");
    if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(visible)) continue;
    count++;
    if (count === 2) return true;
  }
  return false;
}

const names = (input, label) => ({
  controls: [input],
  error: () =>
    !hasTwoCharacters(input.value)
      ? `Le champ ${label} doit contenir au moins deux caractères visibles.`
      : "",
});

const fields = [
  names(first, "prénom"),
  names(last, "nom"),
  {
    controls: [email],
    error: () => {
      if (email.validity.valueMissing) return "Saisissez votre adresse e-mail.";
      return email.validity.typeMismatch ? "Saisissez une adresse e-mail valide." : "";
    },
  },
  {
    controls: [birthdate],
    error: () => {
      updateBirthdateLimit();
      if (birthdate.validity.badInput) return "Saisissez une date valide.";
      if (!birthdate.value) return "Saisissez votre date de naissance.";
      const iso = birthdate.value.trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
      const date = new Date(iso + "T00:00:00Z");
      if (iso.startsWith("0000") || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
        return "Saisissez une date valide.";
      }
      return iso > birthdate.max
        ? "La date de naissance ne peut pas être dans le futur."
        : "";
    },
  },
  {
    controls: [quantity],
    error: () => {
      const { badInput, valueMissing, rangeUnderflow, rangeOverflow, stepMismatch } =
        quantity.validity;
      if (badInput) return "Saisissez un nombre valide.";
      if (valueMissing) return "Saisissez le nombre de tournois.";
      if (rangeUnderflow || rangeOverflow) return "Le nombre doit être compris entre 0 et 99.";
      return stepMismatch ? "Saisissez un nombre entier." : "";
    },
  },
  {
    controls: Array.from(locations),
    error: () => (locations.value ? "" : "Sélectionnez un tournoi."),
  },
  {
    controls: [terms],
    error: () => (terms.checked ? "" : "Confirmez que vous avez compris le fonctionnement de la démo."),
  },
];

for (const field of fields) {
  const [firstControl] = field.controls;
  const error = document.createElement("p");
  error.id = `${firstControl.id}-error`;
  error.className = "field-error";
  error.hidden = true;
  if (firstControl === terms) firstControl.closest(".check-row").after(error);
  else firstControl.closest(".formData").append(error);
  field.message = error;
  for (const control of field.controls) {
    const hint = control.getAttribute("aria-describedby");
    control.setAttribute("aria-describedby", hint ? `${hint} ${error.id}` : error.id);
    const clearOnEdit = () => {
      if (!attempted) return;
      const wasValid = error.hidden;
      if (validateField(field) !== wasValid) updateIssues();
    };
    control.addEventListener("input", clearOnEdit);
    control.addEventListener("change", clearOnEdit);
  }
}

function validateField({ controls, error, message }) {
  const text = error();
  if (message.textContent === text) return !text;
  message.textContent = text;
  message.hidden = !text;
  for (const control of controls) {
    if (text) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  }
  return !text;
}

document.querySelector("#fill-example").addEventListener("click", () => {
  const example = [
    [first, "Camille"], [last, "Laurent"], [email, "camille.laurent@example.org"],
    [birthdate, "2000-01-01"], [quantity, "0"],
  ];
  for (const [field, value] of example) {
    if (!field.value && !field.validity.badInput) field.value = value;
  }
  if (attempted) {
    fields.forEach(validateField);
    updateIssues();
  }
  const invalid = fields.find(field => field.error());
  (invalid?.controls[0] ?? form.querySelector("[type=submit]")).focus();
});

function updateIssues() {
  const invalid = fields.filter(({ message }) => !message.hidden);
  const count = invalid.length;
  issues.hidden = count === 0;
  const heading = issues.querySelector("p");
  const label = count === 1 ? "1 champ à corriger" : count + " champs à corriger";
  if (heading.textContent !== label) heading.textContent = label;
  const buttons = invalid.map(({ controls }) => {
    const input = controls[0];
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = ({
      first: "Prénom", last: "Nom", email: "E-mail", birthdate: "Naissance",
      quantity: "Tournois", location1: "Ville", checkbox1: "Pass démo",
    })[input.id];
    button.addEventListener("click", () => input.focus());
    return button;
  });
  issues.querySelector(".issue-links").replaceChildren(...buttons);
}

function clearValidationErrors() {
  attempted = false;
  issues.hidden = true;
  for (const field of fields) {
    field.message.textContent = "";
    field.message.hidden = true;
    for (const control of field.controls) {
      control.removeAttribute("aria-invalid");
    }
  }
}

document.querySelectorAll(".modal-btn").forEach((button) => {
  button.addEventListener("click", () => {
    // A previous close event may still be queued when another stop opens.
    clearPass();
    // An explicit tour card always takes precedence over a shared destination.
    const linked = document.querySelector(".stop-card:target");
    const stop = venues.get(button.dataset.location ?? linked?.dataset.location);
    if (stop) stop.radio.checked = true;
    updateVenue();
    updateBirthdateLimit();
    // Start above the example and privacy notice, even on a short screen.
    // WebKit does not always focus a clicked button. Give the native
    // dialog a reliable return target before moving focus inside it.
    button.focus({ preventScroll: true });
    dialog.showModal();
    dialog.querySelector(".dialog-body").scrollTop = 0;
  });
});

dialog.querySelectorAll(".close, .btn-close").forEach((button) => {
  button.addEventListener("click", () => {
    if (arcadePanel.hidden) dialog.close();
    else returnToPass();
  });
});

dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  // Only an untouched form is safe to dismiss from the backdrop.
  // Completed passes also remain editable until explicitly closed.
  if (formBody.hidden || locations.value || terms.checked || reminder.checked ||
      [first, last, email, birthdate, quantity].some(input => input.value || input.validity.badInput)) return;
  dialog.close();
});

const showArcade = document.querySelector("#show-arcade");
const arcadeChoice = document.querySelector("#arcade-choice");
const resultLabel = document.querySelector("#arcade-result");
const resultRow = document.querySelector("#arcade-row");
const ticketArcade = document.querySelector("#ticket-arcade");

function updateArcadeRow() {
  resultRow.hidden = !showArcade.checked || !resultLabel.textContent;
  ticketArcade.textContent = resultRow.hidden ? "" : resultLabel.textContent;
}
showArcade.addEventListener("change", updateArcadeRow);

const hideName = document.querySelector("#hide-name");
function updatePrivacy() {
  const anonymous = hideName.checked;
  ticketName.closest(".success-ticket__row").hidden = anonymous;
  ticketName.textContent = anonymous ? "" : `${first.value.trim()} ${last.value.trim()}`.normalize("NFC");
  for (const row of confirmation.querySelectorAll(".private-row")) row.hidden = anonymous;
}
hideName.addEventListener("change", updatePrivacy);

// Move the existing console so both entry points share one timer, one
// audio context and one result. Keep its page slot while the dialog is open.
const arcade = document.querySelector("#arcade");
const arcadePanel = document.querySelector("#pass-arcade");
const slot = document.createElement("div");
const playPass = document.querySelector("#play-pass");
const reaction = document.querySelector("#reaction");

function syncResult() {
  const result = reaction.dataset.result || "";
  if (result !== resultLabel.textContent) showArcade.checked = false;
  resultLabel.textContent = result;
  arcadeChoice.hidden = !result;
  updateArcadeRow();
}

function restoreConsole() {
  if (arcadePanel.hidden) return;
  slot.replaceWith(arcade);
  arcadePanel.hidden = true;
}

function returnToPass() {
  restoreConsole();
  syncResult();
  showPass(true);
  playPass.focus();
}

playPass.addEventListener("click", () => {
  slot.style.height = arcade.getBoundingClientRect().height + "px";
  arcade.replaceWith(slot);
  arcadePanel.append(arcade);
  arcadePanel.hidden = false;
  confirmation.hidden = true;
  dialogTitle.textContent = "Défi réflexes";
  dismiss.setAttribute("aria-label", "Retour au pass");
  dialog.querySelector(".dialog-body").scrollTop = 0;
  // The same recovery control works inside the pass. On success the
  // loader moves focus to Play only if the visitor stayed on Retry.
  const retry = arcade.querySelector(".feature-retry:not([hidden])");
  if (reaction.disabled && retry) {
    retry.focus();
    retry.click();
  } else {
    reaction.focus();
  }
});
document.querySelector("#back-to-pass").addEventListener("click", returnToPass);
dialog.addEventListener("cancel", event => {
  if (arcadePanel.hidden) return;
  event.preventDefault();
  returnToPass();
});

function clearPass() {
  restoreConsole();
  showArcade.checked = false;
  resultLabel.textContent = "";
  arcadeChoice.hidden = true;
  updateArcadeRow();
  form.reset();
  stageUrl.value = "";
  stageUrl.closest("details").open = false;
  hideName.checked = false;
  for (const field of [ticketName, ticketCity, ticketQty, ticketVenue, ticketFormat, ticketStage, ticketReminder, summary]) field.textContent = "";
  clearValidationErrors();
  showPass(false);
}

dialog.addEventListener("close", () => {
  if (!dialog.open) clearPass();
});
// A cached history entry can retain the complete DOM, including the hidden pass.
// Clear it synchronously before suspension, without reacting to tab switches.
window.addEventListener("pagehide", () => {
  if (dialog.open) dialog.close();
  clearPass();
});
// WebKit can restore control values after pageshow, even without a cached DOM.
window.addEventListener("pageshow", () => {
  setTimeout(() => {
    if (!dialog.open) clearPass();
  }, 0);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  attempted = true;
  const invalid = fields.filter((field) => !validateField(field));
  updateIssues();
  if (invalid.length) {
    invalid[0].controls[0].focus();
    return;
  }

  updatePrivacy();
  if (ticketCity) {
    ticketCity.textContent = locations.value;
  }
  if (ticketQty) {
    ticketQty.textContent = String(quantity.valueAsNumber);
  }

  const stop = venues.get(locations.value);
  stageUrl.value = stageLink(stop);
  stageUrl.dispatchEvent(new Event("change"));
  ticketVenue.textContent = stop.venue;
  ticketStage.textContent = stop.stage + " · " + edition;
  ticketFormat.textContent = stop.format;
  ticketReminder.textContent = reminder.checked ? "Oui" : "Non";
  syncResult();
  showPass(true);
  dialog.querySelector(".dialog-body").scrollTop = 0;
  confirmation.querySelector("p").focus({ preventScroll: true });
});

for (const trigger of document.querySelectorAll(".modal-btn")) trigger.disabled = false;

// A shared stage can receive the browser's fragment scroll while its button
// is still disabled. Restore keyboard access without taking focus from a visitor.
if (document.activeElement === document.body) {
  document.querySelector(".stop-card:target")?.focus({ preventScroll: true });
}
