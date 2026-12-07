import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const stylesDir = resolve(root, "apps/landing/src/styles");
const files = ["tokens.css", "base.css", "layout.css", "scene.css"];
const raw = files.map((f) => readFileSync(resolve(stylesDir, f), "utf8")).join("\n");

const SCOPE = ".cookalong-landing-root";

function scopeSelectorList(selectorText) {
  return selectorText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((sel) => {
      if (sel === ":root" || sel === "html" || sel === "body") return SCOPE;
      if (sel.startsWith(":root ")) return `${SCOPE} ${sel.slice(6)}`;
      if (sel.startsWith("html ") || sel.startsWith("body ")) {
        return `${SCOPE} ${sel.replace(/^(?:html|body)\s+/, "")}`;
      }
      if (sel.startsWith(".stacked") || sel.startsWith(".no-webgl")) {
        return `${SCOPE}${sel}`;
      }
      return `${SCOPE} ${sel}`;
    })
    .join(", ");
}

function transformCss(cssText) {
  let out = "";
  let i = 0;
  const len = cssText.length;

  while (i < len) {
    const ch = cssText[i];
    if (ch === "/" && cssText[i + 1] === "*") {
      const end = cssText.indexOf("*/", i + 2);
      const stop = end === -1 ? len : end + 2;
      out += cssText.slice(i, stop);
      i = stop;
      continue;
    }

    const openBrace = cssText.indexOf("{", i);
    if (openBrace === -1) {
      out += cssText.slice(i);
      break;
    }

    const header = cssText.slice(i, openBrace).trim();
    if (!header) {
      i = openBrace + 1;
      continue;
    }

    // Find matching closing brace
    let depth = 1;
    let j = openBrace + 1;
    while (j < len && depth > 0) {
      if (cssText[j] === "{") depth++;
      else if (cssText[j] === "}") depth--;
      j++;
    }
    const body = cssText.slice(openBrace + 1, j - 1);

    if (header.startsWith("@font-face") && body.includes("@fontsource-variable/inter")) {
      i = j;
      continue;
    } else if (header.startsWith("@media") || header.startsWith("@supports")) {
      out += `${header} {\n${transformCss(body)}\n}\n`;
    } else if (header.startsWith("@")) {
      out += `${header} {\n${body}\n}\n`;
    } else {
      out += `${scopeSelectorList(header)} {\n${body}\n}\n`;
    }
    i = j;
  }

  return out;
}

const headerComment =
  "/* Auto-generated from tokens/base/layout/scene.css by scripts/scope-landing-css.mjs. Do not edit manually. */\n";
const scoped = headerComment + transformCss(raw);
writeFileSync(resolve(stylesDir, "scoped.css"), scoped, "utf8");
console.log(`Wrote scoped landing CSS (${scoped.length} bytes)`);
