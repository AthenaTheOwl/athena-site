import { previewWorlds } from "../release";
import connections from "../../data/connections.json";
import doors from "../../data/doors.json";
import liveUrls from "../../data/live-urls.json";
import essayDoors from "../../data/play/essay-doors.json";
import firstJob from "../../data/play/jobs/buildout.json";
import worldData from "../../data/play/worlds.json";
import portfolio from "../../data/portfolio.json";
import type { Manifest, WorldId } from "../contracts";
import { assemble } from "./assemble";
import { sourceParagraphs } from "../fold/blocks";
import { foldSchema } from "./schema";
import { readEssay } from "./essay";

// One object per file, in file name order.
const values = (files: Record<string, unknown>) =>
  Object.keys(files).sort().map((path) => files[path]);

const essays = import.meta.glob<string>("../../pages/essays/*.mdx", { eager: true, query: "?raw", import: "default" });

export const worlds: Record<WorldId, { title: string; summary: string; page: string; open: boolean }> = worldData;

export const folds = foldSchema.array().parse(values(import.meta.glob("../../data/play/folds/*.json", { eager: true, import: "default" })));

const modules = import.meta.glob("../playables/*/index.ts", { eager: true, import: "default" });
const paragraphs: Record<string, number> = {};
const essaysByDate = Object.entries(essays).map(([path, text]) => {
  const essay = readEssay(path, text);
  paragraphs[essay.slug] = sourceParagraphs(text).length;
  return essay;
}).sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

export const manifest: Manifest = assemble({
  doors, modules, paragraphs,
  portfolio,
  liveUrls,
  connections,
  cityDoors: worldData.city.doors,
  essays: essaysByDate,
  essayDoors,
  folds,
  jobs: previewWorlds ? values(import.meta.glob("../../data/play/jobs/*.json", { eager: true, import: "default" })) : [firstJob],
  machines: previewWorlds ? values(import.meta.glob("../../data/play/machines/*.json", { eager: true, import: "default" })) : [],
  scenes: previewWorlds ? values(import.meta.glob("../../data/play/scenes/*.json", { eager: true, import: "default" })) : [],
  playables: values(import.meta.glob("../../data/play/playables/*.json", { eager: true, import: "default" })),
  excerpts: [], // No excerpts have been cleared for publication.
});
