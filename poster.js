// Generate only on demand. Keep public schedule artwork separate from local match results.
(() => {
  const ink = "#121316";
  const paper = "#faf7f0";
  const red = "#ce1028";
  const yellow = "#fde047";

  // Canvas readback can be blocked or return the empty data URL.
  // Never offer that value as a download or cache it for a later retry.
  function encodePoster(canvas) {
    try {
      const png = canvas.toDataURL("image/png");
      const prefix = "data:image/png;base64,";
      return png.startsWith(prefix) && png.length > prefix.length ? png : null;
    } catch {
      return null;
    }
  }

  function createPoster() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    let ctx;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      return null;
    }
    if (!ctx) return null;
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    function text(value, x, y, size, color, mono = false, maxWidth = size > 90 ? 924 : 912) {
      ctx.fillStyle = color;
      ctx.font = mono ? '700 ' + size + 'px "JetBrains Mono", monospace'
        : '700 ' + size + 'px "Space Grotesk", sans-serif';
      ctx.fillText(value, x, y, maxWidth);
    }

    return { canvas, ctx, rect, text };
  }

  // Both entry points draw the same six public cards. Keep only finished
  // PNGs for this page, never the canvas or a temporary font rendering.
  const posters = new WeakMap();
  function poster(card) {
    if (posters.has(card)) return posters.get(card);
    const drawing = createPoster();
    if (!drawing) return null;
    const { canvas, ctx, rect, text } = drawing;
    const city = card.querySelector(".stop-card__city").textContent;
    const stage = card.querySelector(".stop-card__top span").textContent;
    const [when, where] = card.querySelector(".stop-card__meta").textContent.split(" · ");
    const year = document.getElementById("edition").dateTime;
    const format = card.querySelector(".stop-card__meta:last-child").textContent;

    rect(0, 0, 1080, 1350, ink);
    rect(24, 24, 1032, 1302, paper);
    text("GameOn", 72, 119, 80, red);
    ctx.textAlign = "right";
    text("ARCADE FESTIVAL / " + year, 1004, 105, 34, ink, true);
    ctx.textAlign = "left";
    const skyline = card.querySelector(".stop-card__heading svg");
    const background = skyline?.getAttribute("fill") ?? red;
    rect(24, 158, 1032, 680, background);
    for (let x = 56; x < 1040; x += 44) {
      for (let y = 185; y < 832; y += 44) rect(x, y, 5, 5, "#ffffff55");
    }
    // Pixel-art controller, with a different stage lit on each poster.
    const pixels = [
      "   ###########   ",
      "  #...........#  ",
      " #..K......Y...# ",
      " #.KKK......R..# ",
      " #..K....B.....# ",
      "#......###......#",
      "#....##   ##....#",
      "#...#       #...#",
      " ###         ### ",
    ];
    const palette = { "#": ink, ".": paper, K: ink, Y: yellow, R: red, B: "#3877ed" };
    pixels.forEach((row, i) => [...row].forEach((pixel, j) => {
      if (palette[pixel]) rect(200 + j * 40, 212 + i * 40, 40, 40, palette[pixel]);
    }));
    const stops = document.querySelectorAll(".stop-card");
    stops.forEach((stop, i) => rect(398 + i * 50, 597, 34, 12, stop === card ? yellow : "#ffffff77"));
    text(city, 71, 776, 148, paper);
    rect(24, 838, 1032, 102, yellow);
    text(stage, 76, 904, 40, ink, true);
    ctx.textAlign = "right";
    text(when + " " + year, 1004, 904, 38, ink, true);
    ctx.textAlign = "left";
    text(where, 76, 1059, 78, ink);
    text(format, 76, 1150, 52, ink, false, 660);
    // Reuse the schedule artwork at integer pixel scale on the export.
    if (skyline && typeof Path2D === "function") {
      ctx.save();
      ctx.translate(764, 1082);
      ctx.scale(5, 5);
      for (const path of skyline.querySelectorAll("path")) {
        ctx.fillStyle = path.hasAttribute("fill") ? paper : background;
        ctx.fill(new Path2D(path.getAttribute("d")));
      }
      ctx.restore();
    }
    rect(24, 1218, 1032, 108, ink);
    text("ÉVÉNEMENT FICTIF / SANS VALEUR D’ENTRÉE", 76, 1290, 37, paper, true);
    const image = encodePoster(canvas);
    if (image && document.fonts?.status === "loaded") {
      posters.set(card, image);
    }
    return image;
  }

  for (const link of document.querySelectorAll(".poster")) {
    const details = link.closest("details");
    const field = details.querySelector("input");
    const notice = document.createElement("p");
    notice.className = "poster-notice";
    notice.setAttribute("role", "status");
    field.parentElement.append(notice);
    let waitingForFonts = false;
    function refresh() {
      link.hidden = true;
      notice.textContent = "";
      if (!details.open || !field.value) return;
      const hash = new URL(field.value, location.href).hash;
      const card = document.getElementById(hash.slice(1));
      if (!card?.matches(".stop-card")) return;
      const filename = "gameon-" + card.id + ".png";
      if (link.download !== filename) {
        const image = poster(card);
        if (!image) {
          link.removeAttribute("download");
          link.removeAttribute("href");
          link.querySelector("img").removeAttribute("src");
          notice.textContent = "Affiche indisponible. Copiez le lien ou rouvrez ce panneau pour réessayer.";
          return;
        }
        link.href = image;
        link.querySelector("img").src = image;
        link.download = filename;
        // Canvas pixels do not follow a CSS font swap. Keep the early
        // download usable and redraw the current city once fonts settle.
        if (document.fonts?.status === "loading" && !waitingForFonts) {
          waitingForFonts = true;
          document.fonts.ready.then(() => {
            waitingForFonts = false;
            link.removeAttribute("download");
            refresh();
          });
        }
      }
      link.hidden = false;
    }
    field.addEventListener("change", refresh);
    details.addEventListener("toggle", refresh);
    refresh();
  }

  function scorePoster(mode) {
    const drawing = createPoster();
    if (!drawing) return null;
    const { ctx, rect, text } = drawing;
    rect(0, 0, 1080, 1350, ink);
    rect(24, 24, 1032, 134, paper);
    text("GameOn", 72, 119, 80, red);
    ctx.textAlign = "right";
    text("DÉFI RÉFLEXES / " + mode, 1004, 105, 34, ink, true);
    ctx.textAlign = "left";
    for (let x = 56; x < 1040; x += 44) {
      for (let y = 185; y < 510; y += 44) rect(x, y, 5, 5, "#ffffff33");
    }
    rect(24, 1200, 1032, 126, yellow);
    return drawing;
  }

  function soloPoster(times) {
    const drawing = scorePoster("SOLO");
    if (!drawing) return null;
    const { canvas, ctx, rect, text } = drawing;
    const [best, median, slowest] = [...times].sort((a, b) => a - b);
    text(median + " ms", 70, 371, 194, yellow);
    text("Temps médian", 76, 459, 58, paper);
    times.forEach((value, i) => {
      const y = 628 + i * 196;
      const isMedian = i === times.indexOf(median);
      const color = isMedian ? yellow : "#83d8ff";
      text("M" + (i + 1), 76, y, 56, color, true);
      if (isMedian) text("MÉDIANE", 192, y, 36, color, true);
      ctx.textAlign = "right";
      text(value + " ms", 1004, y, 68, paper, true, 600);
      ctx.textAlign = "left";
      rect(76, y + 34, 928, 32, "#36373f");
      rect(76, y + 34, 928 * value / Math.max(1, slowest), 32, color);
    });
    text("MEILLEUR TEMPS  /  " + best + " ms", 76, 1278, 48, ink, true);
    return encodePoster(canvas);
  }

  function duelPoster(scores) {
    const drawing = scorePoster("DUEL");
    if (!drawing) return null;
    const { canvas, ctx, rect, text } = drawing;
    const [one, two] = scores.slice(6);
    const gap = Math.abs(one - two);
    const slowest = Math.max(1, ...scores);
    const blue = "#83d8ff";
    const pink = "#ff9aaf";
    text(gap ? (one < two ? "J1" : "J2") + " gagne !" : "Égalité !", 70, 357, 166, yellow);
    text(gap ? gap + " ms d’avance" : "Même médiane", 76, 459, 58, paper);
    [blue, pink].forEach((color, player) => {
      const x = 76 + 480 * player;
      rect(x, 545, 448, 96, color);
      text("J" + (player + 1), x + 24, 611, 57, ink, true);
      for (let i = 0; i < 4; i++) {
        const value = scores[2 * i + player];
        const y = 723 + 126 * i;
        text(i === 3 ? "MÉD." : "M" + (i + 1), x, y, 32, color, true);
        ctx.textAlign = "right";
        ctx.fillStyle = paper;
        ctx.font = '700 ' + (i === 3 ? 62 : 46) + 'px "JetBrains Mono", monospace';
        ctx.fillText(value + " ms", x + 448, y, 330);
        ctx.textAlign = "left";
        rect(x, y + 22, 448, 15, "#36373f");
        rect(x, y + 22, 448 * value / slowest, 15, color);
      }
    });
    text("LA PLUS PETITE MÉDIANE GAGNE", 76, 1278, 44, ink, true);
    return encodePoster(canvas);
  }

  const save = document.querySelector("#save-score");
  const board = document.querySelector("#duel-scores");
  const warning = document.createElement("span");
  warning.textContent = " Export PNG indisponible. Réessayez ou conservez les temps affichés.";
  save.hidden = false;
  save.addEventListener("click", () => {
    // Export only the current completed series. A replay may leave
    // the previous duel in hidden cells until the next round finishes.
    if (!document.querySelector("#reaction").dataset.result) return;
    const solo = board.hidden;
    const image = solo
      ? soloPoster(Array.from(document.querySelectorAll("#reaction-scores li"), cell => parseInt(cell.textContent, 10)))
      : duelPoster(Array.from(board.querySelectorAll("td"), cell => Number(cell.textContent)));
    warning.remove();
    if (!image) {
      document.querySelector("#reaction-status").append(warning);
      return;
    }
    const link = document.createElement("a");
    link.download = solo ? "gameon-serie.png" : "gameon-duel.png";
    link.href = image;
    link.click();
  });
})();
