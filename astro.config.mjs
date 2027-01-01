import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://athena-site-six.vercel.app",
  prefetch: false,
  integrations: [mdx(), sitemap({ filter: (page) => !/\/(play|doors)\//.test(page) })],
  vite: {
    plugins: [tailwindcss()]
  }
});
