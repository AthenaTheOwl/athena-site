import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://athena-site-six.vercel.app",
  prefetch: false,
  // It covers the sound bar on narrow screens.
  devToolbar: { enabled: false },
  integrations: [mdx(), sitemap({ filter: (page) => !/^\/play(?:\/|$)/.test(new URL(page).pathname) })],
  vite: {
    plugins: [tailwindcss()]
  }
});
