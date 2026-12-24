import type { Connection, Message, NearbyMatch, Profile } from "./types";

/** Dev-only stand-in until the Hono routes exist. Not shipped to prod logic. */

const now = () => Math.floor(Date.now() / 1000);

let me: Profile = {
  id: "me",
  trade: "Product designer",
  intent: "collaborating",
  avatar_seed: "kasama-dev",
  values: ["climate", "mentoring"],
  passions: ["design", "startups"],
};

let expiresAt = 0;
let visible = false;
const pendingConnects = new Set<string>();

const seeds: NearbyMatch[] = [
  { profile_id: "u1", trade: "Founder", avatar_seed: "alpha", distance_bucket: "0.5 km", shared_values: ["climate"], shared_passions: ["design"], shared_intent: true, score: 78 },
  { profile_id: "u2", trade: "Engineer", avatar_seed: "beta", distance_bucket: "1 km", shared_values: ["mentoring", "climate"], shared_passions: ["startups"], shared_intent: false, score: 64 },
  { profile_id: "u3", trade: "Product designer", avatar_seed: "gamma", distance_bucket: "2 km", shared_values: [], shared_passions: ["design"], shared_intent: true, score: 52 },
];

const conns: Connection[] = [
  { id: "c1", profile_id: "u1", trade: "Founder", avatar_seed: "alpha", status: "accepted", preview: "Sounds good — let's talk tomorrow.", updated_at: now() - 120 },
];
const msgs: Record<string, Message[]> = {
  c1: [
    { id: "m1", connection_id: "c1", sender_id: "u1", body: "Hey — saw we matched on climate + design.", created_at: now() - 300 },
    { id: "m2", connection_id: "c1", sender_id: "me", body: "Hi! Yes, I'm working on circular packaging right now.", created_at: now() - 240 },
    { id: "m3", connection_id: "c1", sender_id: "u1", body: "Sounds good — let's talk tomorrow.", created_at: now() - 120 },
  ],
};

export function createAnon(): Profile {
  return me;
}
export function saveProfile(patch: Partial<Profile>): void {
  me = { ...me, ...patch };
}
export function goVisible(durationMin: number): number {
  visible = true;
  expiresAt = now() + durationMin * 60;
  return expiresAt;
}
export function leaveSilently(): void {
  visible = false;
  expiresAt = 0;
}
export function nearby(): NearbyMatch[] {
  if (!visible || expiresAt <= now()) return [];
  return seeds.filter((s) => !pendingConnects.has(s.profile_id));
}
export function connect(profileId: string): void {
  pendingConnects.add(profileId);
}
export function connections(): Connection[] {
  return conns;
}
export function accept(id: string): void {
  const c = conns.find((x) => x.id === id);
  if (c) c.status = "accepted";
}
export function messages(connectionId: string): Message[] {
  return msgs[connectionId] ?? [];
}
export function send(connectionId: string, body: string): void {
  (msgs[connectionId] ??= []).push({
    id: `m${Date.now()}`,
    connection_id: connectionId,
    sender_id: "me",
    body,
    created_at: now(),
  });
}
