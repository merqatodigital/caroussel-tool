import type { Connection, Message, NearbyMatch, Profile } from "./types";

/**
 * Thin fetch client for the Hono worker.
 * While the backend is under construction, any failed request falls back to
 * the local mock in src/lib/mock.ts so every screen stays clickable.
 * Delete `mockFallback` once the real routes are in place.
 */
async function req<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
      credentials: "include",
    });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

import * as mock from "./mock";

export async function createAnon(): Promise<Profile> {
  const p = await req<Profile>("/api/auth/anon", { method: "POST" });
  return p ?? mock.createAnon();
}

export async function saveProfile(patch: Partial<Profile>): Promise<void> {
  await req("/api/profile", { method: "PUT", body: JSON.stringify(patch) });
  mock.saveProfile(patch);
}

export async function goVisible(durationMin: number, h3Cell: string): Promise<number> {
  const r = await req<{ expires_at: number }>("/api/sessions", {
    method: "POST",
    body: JSON.stringify({ h3_cell: h3Cell, duration_min: durationMin }),
  });
  return r?.expires_at ?? mock.goVisible(durationMin);
}

export async function leaveSilently(): Promise<void> {
  await req("/api/sessions", { method: "DELETE" });
  mock.leaveSilently();
}

export async function nearby(): Promise<NearbyMatch[]> {
  const r = await req<NearbyMatch[]>("/api/nearby");
  return r ?? mock.nearby();
}

export async function connect(profileId: string): Promise<void> {
  await req("/api/connections", {
    method: "POST",
    body: JSON.stringify({ profile_id: profileId }),
  });
  mock.connect(profileId);
}

export async function connections(): Promise<Connection[]> {
  const r = await req<Connection[]>("/api/connections");
  return r ?? mock.connections();
}

export async function accept(id: string): Promise<void> {
  await req(`/api/connections/${id}/accept`, { method: "POST" });
  mock.accept(id);
}

export async function messages(connectionId: string): Promise<Message[]> {
  const r = await req<Message[]>(`/api/connections/${connectionId}/messages`);
  return r ?? mock.messages(connectionId);
}

export async function send(connectionId: string, body: string): Promise<void> {
  await req(`/api/connections/${connectionId}/messages`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
  mock.send(connectionId, body);
}
