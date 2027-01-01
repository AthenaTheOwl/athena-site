// What the build produced, so that new pages and jobs are checked without editing a list.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Manifest } from "../src/play/contracts";

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

if (!existsSync("dist/play/sample/index.html") || !existsSync("dist/play/manifest.json")) throw new Error("Build the site first: npm run build:test");

export const routes = walk("dist")
  .filter((file) => file.endsWith(".html"))
  .map((file) => ("/" + relative("dist", file).split(sep).join("/")).replace(/index\.html$/, ""))
  .sort();
export const playRoutes = routes.filter((route) => route.startsWith("/play/"));
export const manifest = JSON.parse(readFileSync("dist/play/manifest.json", "utf8")) as Manifest;
/** A page for testing the engine. It exists only in a test build. */
export const SAMPLE = "/play/sample/";
