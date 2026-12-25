// One native button handles keyboard, touch and mouse without global shortcuts.
(() => {
  const button = document.querySelector("#reaction");
  button.disabled = false;
  const status = document.querySelector("#reaction-status");
  const scores = document.querySelector("#reaction-scores");
  const best = document.querySelector("#reaction-best");
  const sound = document.querySelector("#reaction-sound");
  const soundStatus = document.querySelector("#sound-status");
  let audio;

  function disableSound() {
    sound.checked = false;
    const previous = audio;
    audio = undefined;
    previous?.close().catch(() => {});
  }

  function unavailable() {
    disableSound();
    soundStatus.textContent = "Son indisponible. Le signal visuel reste actif.";
  }

  sound.checked = false;
  sound.parentElement.hidden = !window.AudioContext;
  sound.addEventListener("change", () => {
    soundStatus.textContent = "";
    if (!sound.checked) return disableSound();
    try {
      const context = new window.AudioContext();
      audio = context;
      context.resume().catch(() => {
        if (context === audio) unavailable();
      });
    } catch {
      unavailable();
    }
  });

  function beep() {
    if (!audio) return;
    if (audio.state !== "running") return unavailable();
    try {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      const now = audio.currentTime;
      tone.frequency.value = 660;
      volume.gain.setValueAtTime(0, now);
      volume.gain.linearRampToValueAtTime(0.08, now + 0.008);
      volume.gain.linearRampToValueAtTime(0, now + 0.1);
      tone.connect(volume).connect(audio.destination);
      tone.start(now);
      tone.stop(now + 0.1);
    } catch {
      unavailable();
    }
  }

  const clearTimes = document.querySelector("#clear-times");
  const duel = document.querySelector("#duel");
  const target = document.querySelector("#duel-target");
  const scoreboard = document.querySelector("#duel-scores");

  function showScoreboard(show) {
    scoreboard.hidden = !show;
    scores.hidden = show;
  }

  function markRound(cell, elapsed, slowest, median) {
    cell.style.setProperty("--elapsed", (100 * elapsed / slowest) + "%");
    if (median) {
      cell.dataset.median = "true";
      cell.setAttribute("aria-describedby", "median-cue");
    } else {
      delete cell.dataset.median;
      cell.removeAttribute("aria-describedby");
    }
  }

  function clearMark(cell) {
    delete cell.dataset.median;
    cell.removeAttribute("aria-describedby");
    cell.style.removeProperty("--elapsed");
  }

  function compareRounds(median) {
    const first = [...previousSeries.times, opponent];
    const second = [...times, median];
    // One scale for all six rounds so lengths remain comparable across players.
    const slowest = Math.max(1, ...first, ...second);
    scoreboard.querySelectorAll("td").forEach((cell, index) => {
      const player = index % 2 ? second : first;
      const round = Math.floor(index / 2);
      cell.textContent = String(player[round]);
      // Mark one observed round per player, even when times are tied.
      markRound(cell, player[round], slowest, round === player.indexOf(player[3]));
    });
    showScoreboard(true);
  }

  const challengeLabel = duel.textContent;
  let completedSeries = 0;
  let previousSeries;
  let previousMedian;
  let completedSummary;
  let opponent;
  let bestMedian;
  const times = [];
  let phase = "idle";
  let visibility;
  let timer;
  let frame;
  let start;

  function display(next, label, message) {
    if (next === "idle") {
      visibility?.takeRecords();
      visibility?.disconnect();
    }
    phase = next;
    button.dataset.phase = next;
    button.textContent = label;
    status.textContent = message;
  }

  function cancel(message) {
    if (phase === "idle") return;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    display("idle", "Réessayer", message);
  }

  function recordTime(elapsed) {
    times.push(elapsed);
    clearTimes.hidden = false;
    const score = scores.children[times.length - 1];
    score.textContent = elapsed + " ms";
    score.removeAttribute("aria-hidden");
    if (times.length === 3) {
      const median = [...times].sort((a, b) => a - b)[1];
      const slowest = Math.max(1, ...times);
      const marked = times.indexOf(median);
      times.forEach((time, index) => markRound(scores.children[index], time, slowest, index === marked));
      return median;
    }
  }

  function resetRounds() {
    delete button.dataset.result;
    times.length = 0;
    for (const score of scores.children) {
      clearMark(score);
      score.textContent = "";
      score.setAttribute("aria-hidden", "true");
    }
    showScoreboard(false);
    duel.hidden = true;
    duel.textContent = challengeLabel;
  }

  // A new group can use the same device without inheriting a pass score,
  // the previous duel or a record, even halfway through a rematch.
  clearTimes.addEventListener("click", () => {
    interrupt();
    resetRounds();
    completedSummary = previousSeries = previousMedian = opponent = bestMedian = undefined;
    best.hidden = target.hidden = clearTimes.hidden = true;
    best.textContent = target.textContent = "";
    scoreboard.querySelectorAll("td").forEach(cell => {
      cell.textContent = "";
      clearMark(cell);
    });
    display("idle", "Jouer", "Temps effacés. Prêt pour la première manche ?");
    button.focus();
  });

  function offerChallenge() {
    duel.textContent = scoreboard.hidden ? challengeLabel : "Défier J2 sur sa médiane de " + previousMedian + " ms";
    duel.hidden = false;
  }

  function beginReplay(challenge) {
    previousSeries = { times: [...times], result: button.dataset.result, duel: !scoreboard.hidden };
    opponent = challenge ? previousMedian : undefined;
    resetRounds();
    duel.textContent = challenge ? "Annuler le défi" : "Annuler la reprise";
    duel.hidden = false;
  }

  // The next player starts their own timer after the device changes hands.
  duel.addEventListener("click", () => {
    if (previousSeries) {
      const message = opponent == null ? "Reprise annulée" : "Défi annulé";
      cancel("");
      resetRounds();
      previousSeries.times.forEach(recordTime);
      button.dataset.result = previousSeries.result;
      showScoreboard(previousSeries.duel);
      previousSeries = undefined;
      opponent = undefined;
      offerChallenge();
      target.hidden = true;
      display("idle", "Rejouer", message + " · " + completedSummary);
      button.focus();
      return;
    }
    beginReplay(true);
    target.textContent = "Médiane de J1 · " + opponent + " ms";
    target.hidden = false;
    display("idle", "J2 · Jouer", previousSeries.duel
      ? "J2 devient J1. Passez la main pour trois nouvelles manches."
      : "Passez la main. La médiane la plus basse en trois manches gagne.");
    button.focus();
  });

  // With two rounds recorded, the last time can only move the
  // median between those two bounds. A tie can still be decisive.
  function lastRoundHint() {
    const low = Math.min(...times);
    const high = Math.max(...times);
    if (high < opponent) return "Deux temps plus rapides. Terminez la série pour valider la victoire.";
    if (low > opponent) return "J1 garde l’avantage. Terminez la série pour connaître l’écart.";
    if (low === high) return "Deux temps identiques à la cible. Terminez la série pour valider l’égalité.";
    if (low === opponent) return opponent + " ms ou moins pour égaliser.";
    const win = "Moins de " + opponent + " ms pour gagner";
    return high === opponent ? win + ", sinon égalité." : win + ". À " + opponent + " ms, égalité.";
  }

  function duelResult(median) {
    const gap = Math.abs(opponent - median);
    const outcome = gap === 0 ? "Égalité." : (median < opponent ? "J2" : "J1") + " gagne de " + gap + " ms.";
    return outcome + " Médianes · J1 " + opponent + " ms · J2 " + median + " ms";
  }

  function play(pressedAt = performance.now()) {
    if (phase === "waiting" || (phase === "ready" && pressedAt < start)) {
      cancel("Trop tôt ! Cette tentative ne compte pas.");
      return;
    }
    if (phase === "ready") {
      const elapsed = Math.round(pressedAt - start);
      const median = recordTime(elapsed);
      if (median !== undefined) {
        // Equal times can belong to different players. Cancelling a replay
        // keeps the previous series and its pass preference intact.
        button.dataset.series = String(++completedSeries);
        const improved = bestMedian !== undefined && median < bestMedian;
        bestMedian = Math.min(bestMedian ?? median, median);
        best.hidden = false;
        best.textContent = "Meilleure médiane · " + bestMedian + " ms";
        const result = "Médiane " + median + " ms · Meilleur temps " + Math.min(...times) + " ms";
        // The pass can opt into this finished series. Keep both players in
        // a duel so we never assign another player's record to a visitor.
        button.dataset.result = opponent == null
          ? median + " ms"
          : "J1 " + opponent + " ms · J2 " + median + " ms";
        if (opponent != null) compareRounds(median);
        previousSeries = undefined;
        previousMedian = median;
        offerChallenge();
        target.hidden = true;
        const summary = improved ? result + " · Nouvelle meilleure série !" : result;
        completedSummary = opponent == null ? summary : duelResult(median);
        display("idle", "Rejouer", completedSummary);
        opponent = undefined;
      } else {
        const hint = opponent != null && times.length === 2 ? "\n" + lastRoundHint() : "";
        display("idle", "Manche suivante", elapsed + " ms · " + times.length + " sur 3" + hint);
      }
      return;
    }
    // Keyboard focus can stay on the button after scrolling away.
    button.scrollIntoView?.({ block: "nearest", behavior: "instant" });
    // A restart and another scroll can occur before the next paint.
    // Request a fresh observation even if both frames end off screen.
    visibility?.observe(button);
    if (times.length === 3) beginReplay(false);
    display("waiting", "Patientez…", "Manche " + (times.length + 1) + " sur 3");
    timer = setTimeout(() => {
      // A timer can fire between frames. Start with the rendering update
      // that reveals GO, keeping a press before that frame a false start.
      frame = requestAnimationFrame(() => {
        display("ready", "GO !", "Maintenant !");
        start = performance.now();
        beep();
      });
    }, 1400 + Math.random() * 2600);
  }

  // Some engines omit click after a long hold. Commit on release over the
  // button, but measure from pointerdown so a pre-signal hold cannot score.
  // The event may have waited in the main thread queue. Use its original
  // timestamp when it shares the performance clock's time origin.
  function pressTime(event) {
    const now = performance.now();
    const stamp = event?.timeStamp;
    return stamp > 0 && stamp <= now ? stamp : now;
  }

  let press;
  let handledRelease = false;
  let shortcut = false;
  // WebKit can move focus to the parent section on mousedown. Keep a
  // keyboard-to-mouse switch inside the same round without suppressing blur
  // when the player actually leaves the game.
  button.addEventListener("mousedown", event => {
    if (event.button !== 0) return;
    event.preventDefault();
    button.focus({ preventScroll: true });
  });
  button.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    handledRelease = false;
    press = { id: event.pointerId, time: pressTime(event) };
  });
  button.addEventListener("pointercancel", event => {
    if (press?.id === event?.pointerId) press = undefined;
  });
  button.addEventListener("pointerup", event => {
    if (!event.isPrimary || event.button !== 0 || !press || press.id !== event.pointerId) return;
    const pressedAt = press.time;
    press = undefined;
    handledRelease = true;
    const rect = button.getBoundingClientRect();
    if (event.clientX >= rect.left && event.clientX < rect.right &&
        event.clientY >= rect.top && event.clientY < rect.bottom) play(pressedAt);
  });
  button.addEventListener("click", event => {
    // Firefox may omit modifier flags from the native keyboard click.
    if (event && !event.detail && (shortcut || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey)) return;
    // Keep native activation for assistive technology and click-only devices.
    if (event?.detail && handledRelease) {
      handledRelease = false;
      return;
    }
    const pressedAt = event?.detail && press ? press.time : pressTime(event);
    press = undefined;
    play(pressedAt);
  });
  button.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && phase !== "idle") {
      event.preventDefault();
      interrupt();
      return;
    }
    if (!["Enter", " "].includes(event.key)) return;
    shortcut = event.shiftKey || event.altKey || event.ctrlKey || event.metaKey;
    if (shortcut) return;
    event.preventDefault();
    if (event.repeat) return;
    // A held pointer released after a keyboard score belongs to the old round.
    if (press) {
      press = undefined;
      handledRelease = true;
    }
    play(pressTime(event));
  });
  button.addEventListener("keyup", event => {
    // The default Space click follows keyup, Enter fires before it.
    if (shortcut && ["Enter", " "].includes(event.key)) {
      setTimeout(() => { shortcut = false; }, 0);
    }
  });
  const interrupt = () => {
    shortcut = false;
    if (press) handledRelease = true;
    press = undefined;
    cancel("Manche interrompue. Vos temps sont conservés.");
  };
  // Scrolling does not blur a focused button. A sliver of the button
  // still intersects the viewport even when the central GO is invisible.
  if (window.IntersectionObserver) {
    const threshold = 0.75;
    visibility = new IntersectionObserver(entries => {
      if (phase !== "idle" && entries.at(-1).intersectionRatio < threshold) interrupt();
    }, { threshold });
  }
  button.addEventListener("blur", interrupt);
  window.addEventListener("blur", interrupt);
  // Print preview can suspend the game without a blur or visibility change.
  window.addEventListener("beforeprint", interrupt);
  window.addEventListener("pagehide", () => {
    interrupt();
    disableSound();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interrupt();
  });
})();
