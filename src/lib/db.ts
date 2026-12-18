import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { CrushProfile, StoredProfile, UserProfile } from "./types";

type SqlValue = string;
interface Statement {
  bind(...values: SqlValue[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
}
interface DiagnosisDatabase {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
}
type Row = { id: string; pair_id: string; kind: StoredProfile["kind"]; created_at: string; data: string };

async function database(): Promise<DiagnosisDatabase> {
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as { OMOI_DB?: DiagnosisDatabase }).OMOI_DB;
  if (!db) throw new Error("OMOI_DB binding is required");
  return db;
}

export async function saveProfilePair(pairId: string, user: UserProfile, crush: CrushProfile) {
  const db = await database();
  const now = new Date();
  const expiry = new Date(now);
  expiry.setMonth(expiry.getMonth() + 6);
  const createdAt = now.toISOString();
  const expiresAt = expiry.toISOString();
  function insert(kind: StoredProfile["kind"], p: UserProfile | CrushProfile) {
    return db.prepare(
      "INSERT INTO profiles (id, pair_id, kind, created_at, expires_at, prefecture, gender, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(crypto.randomUUID(), pairId, kind, createdAt, expiresAt, p.prefecture, p.gender, JSON.stringify(p));
  }
  // A D1 batch is transactional: a pair cannot be saved halfway.
  await db.batch([
    db.prepare("DELETE FROM profiles WHERE expires_at <= ?").bind(createdAt),
    insert("user", user),
    insert("crush", crush),
  ]);
}

export async function fetchCandidateProfiles(
  kind: StoredProfile["kind"],
  target: UserProfile | CrushProfile,
  excludedPairId: string,
): Promise<StoredProfile[]> {
  const db = await database();
  const { results } = await db.prepare(
    "SELECT id, pair_id, kind, created_at, data FROM profiles WHERE kind = ? AND pair_id <> ? AND expires_at > ? AND prefecture = ? AND gender = ? ORDER BY created_at DESC"
  ).bind(kind, excludedPairId, new Date().toISOString(), target.prefecture, target.gender).all<Row>();
  return results.map(row => ({
    id: row.id, pairId: row.pair_id, kind: row.kind, createdAt: row.created_at,
    data: JSON.parse(row.data) as StoredProfile["data"],
  }));
}
