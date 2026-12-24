// Generate only on demand. Everything drawn comes from the public schedule.
(() => {
  const colors = {
    "etape-new-york": "#ce1028",
    "etape-san-francisco": "#2045aa",
    "etape-seattle": "#006751",
    "etape-chicago": "#3e2a8c",
    "etape-boston": "#8f143a",
    "etape-portland": "#121316",
  };

  // Both entry points draw the same six public cards. Keep only finished
  // PNGs for this page, never the canvas or a temporary font rendering.
  const posters = new WeakMap();
  function poster(card) {
    if (posters.has(card)) return posters.get(card);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const ink = "#121316";
    const paper = "#faf7f0";
    const red = "#ce1028";
    const yellow = "#fde047";
    const city = card.querySelector(".stop-card__city").textContent;
    const stage = card.querySelector(".stop-card__top span").textContent;
    const [when, where] = card.querySelector(".stop-card__meta").textContent.split(" · ");
    const year = document.getElementById("edition").dateTime;
    const format = card.querySelector(".stop-card__meta:last-child").textContent;

    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    function text(value, x, y, size, color, mono = false) {
      ctx.fillStyle = color;
      ctx.font = mono ? '700 ' + size + 'px "JetBrains Mono", monospace'
        : '700 ' + size + 'px "Space Grotesk", sans-serif';
      ctx.fillText(value, x, y, size > 90 ? 924 : 912);
    }

    rect(0, 0, 1080, 1350, ink);
    rect(24, 24, 1032, 1302, paper);
    text("GameOn", 72, 119, 80, red);
    ctx.textAlign = "right";
    text("ARCADE FESTIVAL / " + year, 1004, 105, 34, ink, true);
    ctx.textAlign = "left";
    const background = colors[card.id] ?? red;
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
    text(format, 76, 1150, 52, ink);
    rect(24, 1218, 1032, 108, ink);
    text("ÉVÉNEMENT FICTIF / SANS VALEUR D’ENTRÉE", 76, 1290, 37, paper, true);
    const image = canvas.toDataURL("image/png");
    if (document.fonts?.status === "loaded" && image.startsWith("data:image/png")) {
      posters.set(card, image);
    }
    return image;
  }

  for (const link of document.querySelectorAll(".poster")) {
    const details = link.closest("details");
    const field = details.querySelector("input");
    let waitingForFonts = false;
    function refresh() {
      link.hidden = true;
      if (!details.open || !field.value) return;
      const hash = new URL(field.value, location.href).hash;
      const card = document.getElementById(hash.slice(1));
      if (!card?.matches(".stop-card")) return;
      const filename = "gameon-" + card.id + ".png";
      if (link.download !== filename) {
        const image = poster(card);
        if (!image) return;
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
})();
