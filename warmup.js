// One native button handles keyboard, touch and mouse without global shortcuts.
(() => {
  const button = document.querySelector("#reaction");
  const status = document.querySelector("#reaction-status");
  const scores = document.querySelector("#reaction-scores");
  const times = [];
  let phase = "idle";
  let timer;
  let start;

  function display(next, label, message) {
    phase = next;
    button.dataset.phase = next;
    button.textContent = label;
    status.textContent = message;
  }

  function cancel(message) {
    if (phase === "idle") return;
    clearTimeout(timer);
    display("idle", "Réessayer", message);
  }

  function play(pressedAt = performance.now()) {
    if (phase === "waiting" || (phase === "ready" && pressedAt < start)) {
      cancel("Trop tôt ! Cette tentative ne compte pas.");
      return;
    }
    if (phase === "ready") {
      const elapsed = Math.round(pressedAt - start);
      times.push(elapsed);
      const score = document.createElement("li");
      score.textContent = elapsed + " ms";
      scores.append(score);
      if (times.length === 3) {
        const median = [...times].sort((a, b) => a - b)[1];
        display("idle", "Rejouer", "Temps médian : " + median + " ms · Record : " + Math.min(...times) + " ms");
      } else {
        display("idle", "Manche suivante", elapsed + " ms · " + times.length + " sur 3");
      }
      return;
    }
    if (times.length === 3) {
      times.length = 0;
      scores.replaceChildren();
    }
    display("waiting", "Patientez…", "Manche " + (times.length + 1) + " sur 3");
    timer = setTimeout(() => {
      display("ready", "GO !", "Maintenant !");
      start = performance.now();
    }, 1400 + Math.random() * 2600);
  }

  // Use the time of the press, like keyboard input, but wait for a click
  // to commit it. Scrolling or dragging off the target never scores.
  let pointerStart;
  button.addEventListener("pointerdown", event => {
    pointerStart = event.isPrimary && event.button === 0 ? performance.now() : undefined;
  });
  button.addEventListener("pointercancel", () => { pointerStart = undefined; });
  button.addEventListener("click", event => {
    const pressedAt = event?.detail ? pointerStart : undefined;
    pointerStart = undefined;
    play(pressedAt);
  });
  button.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) play();
  });
  const interrupt = () => {
    pointerStart = undefined;
    cancel("Manche interrompue. Vos temps sont conservés.");
  };
  button.addEventListener("blur", interrupt);
  window.addEventListener("blur", interrupt);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interrupt();
  });
})();
