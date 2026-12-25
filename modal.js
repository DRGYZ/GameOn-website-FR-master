const dialog = document.querySelector("dialog");
const form = document.querySelector("#reservation");
const formBody = document.querySelector(".modal-body");
const confirmation = document.querySelector(".success-message");
const ticketName = document.querySelector("#ticket-name");
const ticketCity = document.querySelector("#ticket-city");
const ticketQty = document.querySelector("#ticket-qty");

const { first, last, email, birthdate, quantity } = form.elements;
const venues = new Map();
const options = document.querySelector(".city-radios");
const template = document.querySelector("#city-template");
for (const [city, stop] of tourStops) {
  const option = template.content.cloneNode(true);
  const radio = option.querySelector("input");
  const label = option.querySelector("label");
  radio.id = label.htmlFor = `location${venues.size + 1}`;
  const dates = document.createElement("small");
  dates.textContent = stop.venue.split(" · ")[0];
  const name = document.createElement("span");
  name.textContent = city;
  label.append(name, dates);
  radio.value = city;
  options.append(option);
  venues.set(city, { ...stop, radio });
}
const locations = form.elements.namedItem("location");
const summary = document.querySelector("#stop-summary");
const ticketVenue = document.querySelector("#ticket-venue");
const ticketStage = document.querySelector("#ticket-stage");
const stageUrl = document.querySelector("#stage-url");
const ticketFormat = document.querySelector("#ticket-format");
document.querySelector("#print-pass").addEventListener("click", () => window.print());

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
const editPass = document.querySelector("#edit-pass");
const cancelEdit = document.querySelector("#cancel-edit");
const submit = form.querySelector("[type=submit]");
const initialSubmit = submit.value;
let previousPass;

// Keep a snapshot only while editing. Never put form values into markup,
// browser history, or a link. The confirmed ticket stays intact until save.
function finishEditing() {
  previousPass = undefined;
  cancelEdit.hidden = true;
  submit.value = initialSubmit;
}

editPass.addEventListener("click", () => {
  previousPass = {
    values: [first, last, email, birthdate, quantity].map(input => [input, input.value]),
    city: locations.value,
    accepted: terms.checked,
    reminder: reminder.checked,
  };
  showPass(false);
  dialogTitle.textContent = "Modifier mon pass";
  dismiss.setAttribute("aria-label", "Effacer le pass et fermer");
  submit.value = "Mettre à jour le pass";
  cancelEdit.hidden = false;
  form.querySelector(":checked[name=location]").focus();
});

function discardEdits() {
  if (!previousPass) return;
  for (const [input, value] of previousPass.values) input.value = value;
  locations.value = previousPass.city;
  terms.checked = previousPass.accepted;
  reminder.checked = previousPass.reminder;
  finishEditing();
  clearValidationErrors();
  updateVenue();
  showPass(true);
  editPass.focus();
}
cancelEdit.addEventListener("click", discardEdits);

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
  else if (firstControl.name === "location") options.before(error);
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

function fillExample() {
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
  if (invalid) focusField(invalid.controls[0]);
  else form.querySelector("[type=submit]").focus();
}

document.querySelector("#fill-example").addEventListener("click", fillExample);

// Focusing the input alone can strand its label or error just outside
// the scrollable dialog, particularly when the keyboard reduces its height.
function focusField(input) {
  input.focus({ preventScroll: true });
  const group = input.closest(".formData");
  const body = dialog.querySelector(".dialog-body");
  const bounds = body.getBoundingClientRect();
  const field = group.getBoundingClientRect();
  const control = input.closest(".city-option, .check-row") || input;
  if (field.top < bounds.top + 6 || field.bottom > bounds.bottom - 6) {
    body.scrollTop += field.top - bounds.top - 8;
    // At very large text sizes the prompt itself can exceed the viewport.
    if (control.getBoundingClientRect().bottom > bounds.bottom) {
      control.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }
}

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
    button.addEventListener("click", () => focusField(input));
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
    const linked = linkedTourStop();
    const stop = venues.get(button.dataset.location ?? linked?.dataset.location);
    if (stop) stop.radio.checked = true;
    updateVenue();
    updateBirthdateLimit();
    // Start above the example and privacy notice, even on a short screen.
    // WebKit does not always focus a clicked button. Give the native
    // dialog a reliable return target before moving focus inside it.
    button.focus({ preventScroll: true });
    const example = button.id === "try-pass";
    if (example) dialogTitle.textContent = "Essai avec un profil fictif";
    dialog.showModal();
    dialog.querySelector(".dialog-body").scrollTop = 0;
    if (example) fillExample();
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
  if (previousPass || formBody.hidden || locations.value || terms.checked || reminder.checked ||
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
  const series = reaction.dataset.series || "";
  if (!result || series !== resultLabel.dataset.series) showArcade.checked = false;
  resultLabel.dataset.series = series;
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
  dialogTitle.textContent = "Défi · 3 manches";
  dismiss.setAttribute("aria-label", "Retour au pass");
  dialog.querySelector(".dialog-body").scrollTop = 0;
  // The same recovery control works inside the pass. On success the
  // loader moves focus to Play only if the visitor stayed on Retry.
  const retry = arcade.querySelector(".feature-retry:not([hidden])");
  if (reaction.disabled && retry) {
    retry.focus();
    retry.click();
  } else {
    reaction.focus({ preventScroll: true });
    // Position the signal and scores together before the first press.
    // Focusing just the button can leave its lower edge against the dialog.
    const consolePanel = reaction.closest(".warmup-console");
    const body = dialog.querySelector(".dialog-body");
    if (consolePanel.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom) {
      consolePanel.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }
});
document.querySelector("#back-to-pass").addEventListener("click", returnToPass);
// A single Escape unwinds one layer. Handle keydown before native
// dialog cancellation, which can become non-cancelable after repeats.
function leavePassPanel(event) {
  if (arcadePanel.hidden && !previousPass) return;
  event.preventDefault();
  if (previousPass) discardEdits();
  else returnToPass();
}

dialog.addEventListener("keydown", event => {
  // Keep the first Escape with an active game or text composition.
  if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
  if (event.repeat) return event.preventDefault();
  leavePassPanel(event);
});
dialog.addEventListener("cancel", leavePassPanel);

function clearPass() {
  finishEditing();
  restoreConsole();
  showArcade.checked = false;
  resultLabel.textContent = "";
  arcadeChoice.hidden = true;
  updateArcadeRow();
  form.reset();
  document.querySelector("#ticket-skyline").replaceChildren();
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
    focusField(invalid[0].controls[0]);
    return;
  }

  finishEditing();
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
  // Stamp only the confirmed city. Cancelling an edit keeps the old pass.
  const skyline = document.getElementById(stop.anchor).querySelector(".stop-card__heading svg");
  document.querySelector("#ticket-skyline").replaceChildren(skyline.cloneNode(true));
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
  linkedTourStop()?.focus({ preventScroll: true });
}
