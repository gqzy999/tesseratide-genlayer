import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/unbounded";
import "./studio.css";
import {
  $,
  me,
  setup,
  send,
  connect,
  switchNetwork,
  disconnect,
  sample,
  esc,
  short,
  read,
  safe,
  status,
  receipts,
} from "./ledger.js";
const colors = [
  "#ff6445",
  "#ffa9b6",
  "#ffdd5d",
  "#364bc5",
  "#56ddbc",
  "#a99af9",
];
const pigments = ["Paprika", "Rose", "Lemon", "Ultramarine", "Jade", "Lilac"];
const labels = {
  ALL: "Full wall",
  CORE: "Inner 8×8",
  RIM: "Outer two rings",
  SUN: "Warm only",
  SEA: "Cool only",
  MIX: "Warm + cool",
  MIRROR: "Left ↔ right",
  TURN: "Half turn",
  QUAD: "Both axes",
};
let wall = sample.record,
  ink = 0,
  marks = new Map(),
  layer = -1,
  online = false,
  version = 0,
  screen = "";
const rule = () => wall.rule.split(" ");
function orbit(i) {
  const twin = i + 11 - 2 * (i % 12),
    mode = rule()[2];
  return mode === "MIRROR"
    ? [i, twin]
    : mode === "QUAD"
      ? [i, twin, 143 - i, 143 - twin]
      : [i, 143 - i];
}
function allowed(i) {
  const x = i % 12,
    y = Math.floor(i / 12),
    core = x >= 2 && x < 10 && y >= 2 && y < 10;
  return rule()[0] === "ALL" || core === (rule()[0] === "CORE");
}
function palette(i) {
  return rule()[1] === "MIX" || rule()[1] === (i < 3 ? "SUN" : "SEA");
}
function tile(i, c) {
  const x = i % 12,
    y = Math.floor(i / 12),
    a = colors[c],
    b = ["#ffad8a", "#ff597e", "#ff9438", "#29246f", "#087e86", "#6555bb"][c];
  const shape = [
    "M0 0H60A60 60 0 0 1 0 60Z",
    "M0 0Q60 0 60 60Q0 60 0 0",
    "M0 0H60L0 60Z",
    "M0 0H60A60 60 0 0 1 0 60Z",
    "M0 0Q60 0 60 60Q0 60 0 0",
    "M30 0A30 30 0 1 0 30 60A30 30 0 1 0 30 0",
  ][c];
  return `<g transform="translate(30 30) scale(${x < 6 ? 1 : -1} ${y < 6 ? 1 : -1}) rotate(${90 * ((Math.min(x, 11 - x) + Math.min(y, 11 - y)) % 4)}) translate(-30 -30)"><rect width="60" height="60" fill="${b}"/><path d="${shape}" fill="${a}"/></g>`;
}
function paint() {
  const preview = new Map();
  for (const [i, c] of marks) for (const j of orbit(i)) preview.set(j, c);
  const visible =
    layer < 0
      ? null
      : new Set(
          wall.layers[layer].marks
            .split(",")
            .flatMap((m) => orbit(+m.split(":")[0])),
        );
  const board = $("board");
  board.replaceChildren();
  for (let i = 0; i < 144; i++) {
    const saved = wall.cells[i],
      c = saved?.[0] ?? preview.get(i),
      btn = document.createElement("button");
    btn.className =
      (saved ? "set " : preview.has(i) ? "wet " : "") +
      (allowed(i) ? "" : "blocked");
    btn.title =
      i +
      1 +
      " · " +
      (saved
        ? pigments[c] + " / " + saved[1]
        : !allowed(i)
          ? "Outside the brief"
          : "Add tile");
    btn.setAttribute("aria-label", btn.title);
    if (visible && !visible.has(i)) btn.style.opacity = ".15";
    if (c !== undefined)
      btn.innerHTML = `<svg viewBox="0 0 60 60">${tile(i, c)}</svg>`;
    btn.onclick = () => {
      if (saved) {
        layer = wall.layers.findIndex(
          (l) =>
            l.artist === saved[1] &&
            l.marks.split(",").some((m) => orbit(+m.split(":")[0]).includes(i)),
        );
        paint();
        $("caption").textContent = pigments[c] + " · " + short(saved[1]);
        return;
      }
      if (wall.state === "SEALED" || !allowed(i) || me.busy) return;
      layer = -1;
      const group = orbit(i);
      const old = group.find((n) => marks.has(n));
      if (old !== undefined) marks.delete(old);
      else if (marks.size >= 24)
        return status("A layer holds up to 24 brush marks.");
      else if (group.some((n) => wall.cells[n]))
        return status("This symmetry group intersects an existing tile.");
      else marks.set(i, ink);
      paint();
    };
    board.append(btn);
  }
  $("title").textContent = wall.title;
  $("tag").textContent = "✳  " + wall.state + "   /   12 × 12";
  $("brief").textContent = wall.brief;
  $("rule").innerHTML = rule()
    .map((s) => "<span>" + labels[s] + "</span>")
    .join("");
  $("tools").style.display = wall.state === "OPEN" ? "flex" : "none";
  $("inks").innerHTML = colors
    .map(
      (c, i) =>
        `<button aria-label="${pigments[i]}" title="${pigments[i]}" style="background:${c}" class="${ink === i ? "selected" : ""}" ${palette(i) ? "" : "disabled"}></button>`,
    )
    .join("");
  Array.from($("inks").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        ink = i;
        paint();
      }),
  );
  board.style.setProperty("--paint", colors[ink]);
  $("caption").textContent =
    layer >= 0
      ? "Layer " + (layer + 1) + " isolated · select All to restore"
      : wall.state === "SEALED"
        ? "Select a tile to reveal its maker."
        : pigments[ink] +
          " · " +
          preview.size +
          " new tiles · tap an empty tile";
  $("count").textContent = wall.layers.length;
  $("history").innerHTML =
    "<button id=all>All contributors <span>▦</span></button>" +
    wall.layers
      .map(
        (l, i) =>
          `<button class="${i === layer ? "on" : ""}"><i style="background:${colors[l.marks.split(":")[1][0]]}"></i>${short(l.artist)}<span>${l.marks.split(",").length * orbit(0).length} tiles</span></button>`,
      )
      .join("");
  Array.from($("history").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        layer = i - 1;
        paint();
      }),
  );
  refresh();
}
function refresh() {
  const n = Object.keys(wall.cells).length,
    host = me.address === wall.owner,
    ready = new Set(wall.layers.map((l) => l.artist)).size >= 2 && n >= 8;
  $("signature").textContent = me.address ? short(me.address) : "Sign in";
  $("action").innerHTML =
    `<div class=big>${n} tiles</div>${wall.state === "SEALED" ? "<button class=go id=download>Save artwork ↓</button>" : `<button id=place class=go ${!marks.size || !online || me.busy ? "disabled" : ""}>${me.busy ? "Confirming…" : !me.address ? "Sign your layer" : me.network !== 61999 ? "Change network" : "Commit layer →"}</button>${host ? `<button id=seal ${!ready || marks.size || !online || me.busy ? "disabled" : ""}>Seal wall</button>` : ""}<p>${ready ? "Host can seal this wall." : "Seal with 2 makers and at least 8 tiles."}</p>`}`;
  if ($("place"))
    $("place").onclick = safe(async () => {
      if (!me.address || me.network !== 61999) return signature();
      return send(
        "Add " + marks.size + " marks to " + wall.title,
        "inlay",
        [
          wall.key,
          wall.layers.length,
          [...marks].map((x) => x.join(":")).join(","),
        ],
        wall.key,
      );
    });
  if ($("seal"))
    $("seal").onclick = safe(() =>
      send(
        "Seal " + wall.title + " permanently",
        "seal",
        [wall.key, wall.layers.length],
        wall.key,
      ),
    );
  if ($("download")) {
    $("download").onclick = download;
    const b = document.createElement("button");
    b.textContent = "Replay layers";
    b.onclick = async () => {
      const original = wall;
      for (let i = 0; i < wall.layers.length; i++) {
        if (wall !== original) return;
        layer = i;
        paint();
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
      if (wall === original) {
        layer = -1;
        paint();
      }
    };
    $("action").append(b);
  }
  if (screen === "sign" && $("panel").open) signature();
  if ($("launch")) {
    $("launch").disabled = me.busy;
    $("launch").textContent = !me.address
      ? "Connect Wallet"
      : me.network !== 61999
        ? "Switch network"
        : "Request consensus →";
  }
}
function download() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 744 744" width="1488" height="1488"><metadata>GenLayer 61999 · ${sample.address} · ${wall.key} · ${[...new Set(wall.layers.map((l) => l.artist))].join(", ")}</metadata><rect width="744" height="744" fill="#231945"/>${Object.entries(
    wall.cells,
  )
    .map(
      ([i, [c]]) =>
        `<g transform="translate(${1 + (i % 12) * 62} ${1 + Math.floor(i / 12) * 62})">${tile(+i, c)}</g>`,
    )
    .join("")}</svg>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  a.download = "tessera-tide.svg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
function panel(title, html, kind = "") {
  screen = kind;
  $("inside").innerHTML = "<h2>" + title + "</h2>" + html;
  if (!$("panel").open) $("panel").showModal();
}
function signature() {
  panel(
    "Maker’s mark",
    me.address
      ? `${esc(me.mode)}<p>${me.address}</p>${me.address === wall.owner ? "Host" : "Contributing artist"} · ${me.network === 61999 ? me.balance + " GEN · Studionet 61999" : "Network " + me.network + "<button id=switch>Switch to Studionet</button>"}<button id=off>Disconnect</button>`
      : "Each signed layer permanently credits your address. Draft marks stay in your browser until you sign.<button class=go id=login>Connect Wallet</button>",
    "sign",
  );
  if ($("off")) $("off").onclick = disconnect;
  if ($("login"))
    $("login").onclick = safe(async () => {
      $("panel").close();
      await connect();
    });
  if ($("switch")) $("switch").onclick = safe(switchNetwork);
}
$("create").onclick = () => {
  panel(
    "Start a wall",
    `<label>Name<input id=name maxlength=42 placeholder="Low tide"></label><label>Artist brief · English<textarea id=text maxlength=320>Work inside the central eight by eight square only. Use cool colours only. Rotate each mark by half a turn.</textarea></label><p>Specify the full wall, outer two rings or inner 8×8. Choose warm, cool or both palettes and left/right reflection, half turn or both axes. The rule becomes permanent.</p><button id=launch class=go></button>`,
    "new",
  );
  $("launch").onclick = safe(async () => {
    if (!me.address) return connect();
    if (me.network !== 61999) return switchNetwork();
    const n = crypto.getRandomValues(new Uint32Array(1))[0],
      title = $("name").value.trim(),
      brief = $("text").value.trim();
    if (!title) return $("name").focus();
    if (!/^[ -~]{18,320}$/.test(brief)) {
      return $("text").focus();
    }
    $("panel").close();
    await send(
      "Publish commission: " + title,
      "commission",
      [n, title, brief],
      me.address + "/" + n,
    );
  });
  refresh();
};
async function load(key = location.hash.slice(1) || wall.key) {
  const v = ++version;
  $("fresh").textContent = "Reading wall…";
  try {
    const item = await read("inspect_record", key);
    if (v !== version) return;
    wall = item;
    online = true;
    layer = -1;
    marks.clear();
    ink = palette(0) ? 0 : 3;
    history.replaceState(null, "", "#" + key);
    $("fresh").textContent = "● LATEST-FINAL";
    paint();
  } catch (e) {
    online = false;
    $("fresh").textContent = "Saved copy · retry";
    refresh();
    throw e;
  }
}
async function gallery(skip = 0) {
  panel("Walls", "<div id=list>Looking up walls…</div>");
  const d = $("list");
  try {
    const items = await read("recent", skip);
    d.innerHTML =
      items
        .map(
          (w) =>
            `<button>${esc(w.title)} · ${w.state}<br>${short(w.key.split("/")[0])}</button>`,
        )
        .join("") || "End of gallery";
    Array.from(d.children).forEach(
      (b, i) =>
        (b.onclick = safe(() => {
          if (marks.size && !confirm("Discard your draft layer?")) return;
          $("panel").close();
          return load(items[i].key);
        })),
    );
    for (const [label, num] of [
      ["Back", skip - 8],
      ["More", skip + 8],
    ])
      if (num >= 0 && (num < skip || items.length === 8)) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = () => gallery(num);
        d.append(b);
      }
  } catch {
    d.textContent = "Gallery unavailable. Please reopen to retry.";
  }
}
$("gallery").onclick = () => gallery();
$("signature").onclick = signature;
$("undo").onclick = () => {
  marks.delete([...marks.keys()].pop());
  paint();
};
$("reset").onclick = () => {
  marks.clear();
  layer = -1;
  paint();
};
$("proof").onclick = () =>
  panel(
    "Provenance",
    `Host<p>${wall.owner}</p>Consensus rule<p>${wall.rule}</p>${wall.layers.map((l, i) => `<p>Layer ${i + 1} · ${l.artist}</p>`).join("")}${receipts(wall.key)}<p>Contract · ${sample.address}</p>`,
  );
$("info").onclick = () =>
  panel(
    "A shared surface",
    "Validators read the host’s brief independently and agree on the area, colours and reflection. Choose a colour and tap empty tiles to preview the rule. Tap again to remove a draft group. Each batch lands together or fails together. Signed tiles never move. Only the host can seal and unlock the SVG print.",
  );
$("share").onclick = safe(async () => {
  await navigator.clipboard.writeText(
    location.href.split("#")[0] + "#" + wall.key,
  );
  status("Wall link copied.");
});
setup(refresh, load);
paint();
safe(load)();
window.onhashchange = () => safe(load)();
