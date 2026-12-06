import { defineConfig } from "vite";
import { markup, theme } from "./src/page.js";
import { BRAND, chapters } from "./src/config.js";

export default defineConfig({
  plugins: [
    {
      name: "recipe-page",
      transformIndexHtml: {
        order: "pre",
        handler: (html) =>
          html
            .replace("__PAGE__", markup)
            .replace("__THEME__", theme)
            .replace("__TITLE__", BRAND + " — " + chapters[0].title),
      },
    },
  ],
  server: { host: "0.0.0.0", allowedHosts: true },
});
