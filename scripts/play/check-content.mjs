import { relative } from "node:path";
import { contentProblems } from "./content.mjs";
import { read, report, slashes, walk } from "./lib.mjs";

const root = process.argv[2] ?? "src/data/play";
const problems = [];
let count = 0;
for (const kind of ["jobs", "machines", "playables"]) {
  for (const file of walk(`${root}/${kind}`).filter((f) => !f.endsWith(".gitkeep"))) {
    const name = slashes(relative(".", file));
    if (!file.endsWith(".json")) {
      problems.push(`${name}: content must be a .json file, or the build skips it`);
      continue;
    }
    count += 1;
    try {
      problems.push(...contentProblems(kind, name, JSON.parse(read(file))));
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  }
}
report("check-content", problems, `${count} content file(s)`);
