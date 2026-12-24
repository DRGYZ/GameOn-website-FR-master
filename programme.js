(() => {
  // These are ordinary section links. Inspect a stop before opening the form.
  const cities = document.querySelector(".hero-stage__cities");
  for (const [city, stop] of tourStops) {
    const link = document.createElement("a");
    link.href = "#" + stop.anchor;
    link.textContent = city;
    cities.append(link);
  }
  cities.hidden = false;
  document.querySelector(".hero-stage__caption-title").textContent = "Voir une étape";
  // Print styles shorten the page. Return to the same part of the screen
  // after printing or cancelling, including when using the browser shortcut.
  window.addEventListener("beforeprint", () => {
    const top = window.scrollY;
    window.addEventListener("afterprint", () => {
      window.scrollTo({ top, behavior: "instant" });
    }, { once: true });
  });

  const printTour = document.querySelector("#print-tour");
  printTour.hidden = false;
  printTour.addEventListener("click", () => window.print());
  const stageUrl = document.querySelector("#stage-url");
  const tourCity = document.querySelector("#tour-city");
  const tourUrl = document.querySelector("#tour-url");

  function updateTourLink() {
    const stop = tourStops.get(tourCity.value);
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
  for (const city of tourStops.keys()) {
    tourCity.add(new Option(city, city));
  }
  // Following a stage link can reuse the current document. Keep the public
  // link in sync without changing the private form or its selected city.
  const tourShare = document.querySelector("#tour-share");
  tourShare.hidden = false;
  function syncTourCity(saved) {
    const target = linkedTourStop();
    const city = saved?.stage && [...tourStops.keys()].find(name => tourStops.get(name).anchor === saved.stage);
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
    const programme = { stage: tourStops.get(tourCity.value)?.anchor, open: tourShare.open };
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
})();
