import { BRAND, chapters, colors, copy as c, motion } from "./config.js";

const paths = {
  logo: '<path d="M4 17h24l-1.5 8a4 4 0 0 1-4 3H9.5a4 4 0 0 1-4-3Z" fill="currentColor" stroke="none"/><path d="M2 17.5h28M6 13.7h20M10 9V6m6 3V2m6 7V5"/>',
  play: '<path d="m12 7 13 9-13 9Z" fill="currentColor" stroke="none"/>',
  menu: '<path d="M5 11h22M5 21h22"/>',
  down: '<path d="M16 5v22M7 18l9 9 9-9"/>',
  mic: '<rect x="12" y="3" width="8" height="17" rx="4"/><path d="M7 15a9 9 0 0 0 18 0m-9 9v5m-4 0h8"/>',
  write: '<path d="m6 26 6-1L26 11l-5-5L7 20Zm12-17 5 5M6 29h20"/>',
  share: '<path d="M16 21V4m-6 6 6-6 6 6M6 19v7h20v-7"/>',
  hand: '<path d="M11 18V8a2 2 0 0 1 4 0v9-12a2 2 0 0 1 4 0v12-9a2 2 0 0 1 4 0v10-6a2 2 0 0 1 4 0v8c0 6-3 9-9 9-4 0-6-2-8-5l-5-7a2 2 0 0 1 3-3Z"/>',
  steps: '<path d="m3 9 3 3 5-6m4 3h14M3 21l3 3 5-6m4 3h14"/>',
  type: '<path d="M3 8h17M11.5 8v17m-4 0h8m3-11h11m-5.5 0v11"/>',
  speed: '<path d="M4 24a13 13 0 1 1 24 0ZM16 20l6-8"/>',
};
function icon(key) {
  return (
    '<svg class="icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    paths[key] +
    "</svg>"
  );
}
function brand() {
  return (
    '<a class="brand" href="#top" aria-label="' +
    BRAND +
    ' home"><span class="brand-icon">' +
    icon("logo") +
    "</span>" +
    BRAND +
    "</a>"
  );
}
function btn(label, href, style = "", play = false) {
  return (
    '<a href="' +
    href +
    '" class="button ' +
    style +
    '">' +
    (play ? icon("play") : "") +
    label +
    "</a>"
  );
}
function link(txt, href) {
  return '<a href="' + href + '">' + txt + "</a>";
}
function chapter(item, i) {
  let heading = i ? "h2" : "h1";
  return (
    '<section id="chapter-' +
    (i + 1) +
    '" class="chapter" aria-labelledby="title-' +
    i +
    '"><' +
    heading +
    ' id="title-' +
    i +
    '">' +
    (i
      ? item.title
      : "<span>" +
        item.title.split(" ").slice(0, 2).join(" ") +
        "</span> " +
        item.title.split(" ").slice(2).join(" ")) +
    "</" +
    heading +
    "><p>" +
    item.text +
    "</p>" +
    (i === 0
      ? '<div class="actions">' +
        btn(c.listen, "#listen", "", true) +
        btn(c.share, "#share", "secondary") +
        "</div>"
      : i === 4
        ? btn(c.see, "#listen")
        : "") +
    "</section>"
  );
}
const navLinks =
  link(c.how, "#listen") +
  link(c.share, "#share") +
  link(c.explore, "#features");
const wave = [
  5, 9, 17, 12, 23, 34, 18, 12, 26, 40, 30, 16, 22, 33, 18, 9, 16, 24, 13, 8, 4,
];
export const theme =
  Object.entries(colors)
    .map(([k, v]) => "--" + k + ":" + v)
    .join(";") +
  ";--scene-height:" +
  motion.desktopHeight +
  "vh;--mobile-scene-height:" +
  motion.mobileHeight +
  "vh";
export const markup = `
<a href="#main" class="skip">Skip to content</a>
<header><div class="nav-inner">${brand()}<nav aria-label="Main navigation">${navLinks}${btn(c.listen, "#listen")}</nav><button class="menu-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-menu">${icon("menu")}</button></div><nav id="mobile-menu" aria-label="Mobile navigation" hidden>${navLinks}${btn(c.listen, "#listen")}</nav></header>
<main id="main"><div class="pot-overlay" aria-hidden="true"><canvas id="pot-canvas" aria-hidden="true"></canvas></div><div id="scene"><div class="stage">
<div class="visual" aria-hidden="true"><div class="fallback-art" hidden></div></div>
<div class="chapter-wrap">${chapters.map(chapter).join("")}</div>
<div class="scene-tools"><a class="next" href="#chapter-2">${icon("down")}<span>${c.scroll}</span></a><div class="chapter-nav" aria-label="Story chapters" role="navigation"><span class="count" aria-hidden="true">01 / 05</span>${chapters.map((x, i) => '<a href="#chapter-' + (i + 1) + '" aria-label="Chapter ' + (i + 1) + ": " + x.name + '"><i></i></a>').join("")}</div></div>
</div></div>
<section class="section modes" id="listen"><div class="pot-slot" data-stop="5" aria-hidden="true"></div><div class="mode-card"><div class="mock" role="img" aria-label="Recipe interface mockup with a voice waveform and reading lines"><div class="sample"><b>${c.demoTitle}</b><div class="audio-line"><span>${icon("play")}</span><div class="wave">${wave.map((n) => '<i style="--bar:' + n + 'px"></i>').join("")}</div></div><div class="sample-lines"><i></i><i></i><i></i></div></div></div><div class="card-copy"><h2>${c.modes}</h2><p>${c.modesBody}</p></div></div></section>
<section class="section upload" id="share"><div class="upload-main"><h2>${c.upload}</h2><ol class="steps">${c.steps.map((s, i) => '<li><span class="step-tile">' + icon(["write", "mic", "share"][i]) + "</span><b>" + (i + 1) + ". " + s + "</b></li>").join("")}</ol>${btn(c.share, "#")}</div><div class="pot-slot" data-stop="6" aria-hidden="true"></div></section>
<section class="section features" id="features"><div class="pot-slot" data-stop="7" aria-hidden="true"></div><div class="features-main"><h2>${c.features}</h2><div class="feature-grid">${c.items.map(([a, b, k]) => "<div>" + icon(k) + "<h3>" + a + "</h3><p>" + b + "</p></div>").join("")}</div></div></section>
<section class="closing"><div class="closing-inner"><div class="closing-copy"><h2>${c.closing}</h2>${btn(c.listen, "#listen", "light", true)}</div><div class="pot-slot" data-stop="8" aria-hidden="true"></div></div></section></main>
<footer class="section"><div class="footer-main"><div class="footer-brand">${brand()}<div class="pot-slot" data-stop="9" aria-hidden="true"></div></div>${[
  [
    c.footer[0],
    [
      [c.how, "#listen"],
      [c.explore, "#features"],
    ],
  ],
  [c.footer[1], [[c.share, "#share"]]],
  [c.footer[2], [[c.about, "#chapter-1"]]],
]
  .map(
    ([title, items]) =>
      "<div><h2>" +
      title +
      "</h2>" +
      items.map(([a, b]) => link(a, b)).join("") +
      "</div>",
  )
  .join(
    "",
  )}</div><div class="legal">© ${BRAND}${link(c.back, "#top")}</div></footer>`;
