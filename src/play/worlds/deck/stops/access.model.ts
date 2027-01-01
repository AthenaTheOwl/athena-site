import data from "../data/access.json";

export interface Grant { id: string; kind: string; where: string; used: boolean }
export const grants: Grant[] = data.grants;
export const used = grants.filter((grant) => grant.used);

export interface Session { broken: Grant[]; idle: Grant[]; closed: Grant[] }
/** What a session looks like once some of the sign-ins have been taken away. */
export function session(taken: ReadonlySet<string>): Session {
  return {
    broken: used.filter((grant) => taken.has(grant.id)),
    idle: grants.filter((grant) => !grant.used && !taken.has(grant.id)),
    closed: grants.filter((grant) => !grant.used && taken.has(grant.id)),
  };
}
