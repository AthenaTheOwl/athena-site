// Small helpers shared by the checks in this folder.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { gzipSync } from "node:zlib";

export const KB = 1024;

export function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

export const slashes = (path) => path.split(sep).join("/");
export const gzipSize = (data) => gzipSync(data).length;
export const sizeOf = (path) => statSync(path).size;
export const read = (path) => readFileSync(path, "utf8");

/** Every built page as { route, file, html }. */
export function pages(dist) {
  return walk(dist)
    .filter((file) => file.endsWith(".html"))
    .map((file) => {
      const path = "/" + slashes(relative(dist, file));
      return { route: path.replace(/index\.html$/, ""), file, html: read(file) };
    });
}

/** Prints each problem and sets the exit code. */
export function report(name, problems, checked) {
  if (problems.length) {
    console.error(`${name}: ${problems.length} problem(s)`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
  } else {
    console.log(`${name}: ok (${checked})`);
  }
}
