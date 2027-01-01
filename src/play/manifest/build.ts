import connections from "../../data/connections.json";
import doors from "../../data/doors.json";
import liveUrls from "../../data/live-urls.json";
import essayDoors from "../../data/play/essay-doors.json";
import worldData from "../../data/play/worlds.json";
import portfolio from "../../data/portfolio.json";
import type { Excerpt, Fold, Job, MachineCopy, Manifest, PlayableMeta, Scene, WorldId } from "../contracts";
import { assemble, type ManifestInput } from "./assemble";
import { readEssay } from "./essay";

// One object per file, in file name order.
const values = <T>(files: Record<string, unknown>) =>
  Object.keys(files).sort().map((path) => files[path] as T);

const essays = import.meta.glob<string>("../../pages/essays/*.mdx", { eager: true, query: "?raw", import: "default" });

export const worlds: Record<WorldId, { title: string; summary: string; page: string; open: boolean }> = worldData;

export const folds = values<Fold>(import.meta.glob("../../data/play/folds/*.json", { eager: true, import: "default" }));

export const manifest: Manifest = assemble({
  doors: doors as ManifestInput["doors"],
  portfolio,
  liveUrls,
  connections,
  cityDoors: worldData.city.doors,
  essays: Object.entries(essays)
    .map(([path, text]) => readEssay(path, text))
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug)),
  essayDoors,
  folds,
  jobs: values<Job>(import.meta.glob("../../data/play/jobs/*.json", { eager: true, import: "default" })),
  machines: values<MachineCopy>(import.meta.glob("../../data/play/machines/*.json", { eager: true, import: "default" })),
  scenes: values<Scene>(import.meta.glob("../../data/play/scenes/*.json", { eager: true, import: "default" })),
  playables: values<PlayableMeta>(import.meta.glob("../../data/play/playables/*.json", { eager: true, import: "default" })),
  excerpts: values<Excerpt>(import.meta.glob("../../data/play/excerpts/*.json", { eager: true, import: "default" })),
});
