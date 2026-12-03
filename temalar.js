"use strict";
/* ---------- Temalar ---------- */
const THEMES = [
    ["", "Sade"],
    ["gece", "Gece sokağı"],
    ["defter", "Okul defteri"],
    ["orman", "Orman"],
    ["seker", "Pamuk şeker"],
    ["ekran", "Eski ekran"],
  ],
  TP = $("#themes");
function applyTheme() {
  const t = S && THEMES.some(x => x[0] === S.theme) ? S.theme : "";
  if (t) document.documentElement.dataset.tema = t;
  else delete document.documentElement.dataset.tema;
  const n = THEMES.find(x => x[0] === t);
  $("#themeBtn").setAttribute("aria-label", `Tema: ${n[1]}`);
}
function themes(on) {
  TP.classList.toggle("in", on);
  TP.inert = !on;
  $("#themeBtn").setAttribute("aria-expanded", on);
  if (on) {
    TP.style.left = Math.max(12, Math.min(innerWidth - 212, $("#themeBtn").getBoundingClientRect().left)) + "px";
    TP.innerHTML = THEMES.map(
      ([k, n]) =>
        `<button type="button" role="menuitemradio" aria-checked="${(S.theme || "") === k}" data-k="${k}"><i data-tema="${k || "sade"}"></i>${n}</button>`,
    ).join("");
  }
}
$("#themeBtn").onclick = e => {
  e.stopPropagation();
  themes(!TP.classList.contains("in"));
};
TP.onclick = e => {
  const b = e.target.closest("[data-k]");
  if (!b) return;
  S.theme = b.dataset.k;
  save();
  applyTheme();
  themes(false);
  $("#themeBtn").focus();
};
addEventListener(
  "pointerdown",
  e => {
    if (TP.classList.contains("in") && !e.target.closest("#themes,#themeBtn")) themes(false);
  },
  true,
);
addEventListener("keydown", e => {
  if (e.key !== "Escape" || dlg.open) return;
  if (TP.classList.contains("in")) {
    themes(false);
    $("#themeBtn").focus();
  } else if (sheet.tab) openSheet(null);
});
