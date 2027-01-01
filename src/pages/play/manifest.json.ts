import { manifest } from "../../play/manifest/build";

export const GET = () =>
  new Response(JSON.stringify(manifest), { headers: { "content-type": "application/json" } });
