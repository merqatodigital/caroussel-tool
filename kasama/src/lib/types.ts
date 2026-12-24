export type Intent = "hiring" | "learning" | "collaborating" | "social";

export interface Profile {
  id: string;
  trade: string;
  intent: Intent;
  avatar_seed: string;
  values: string[];
  passions: string[];
}

export interface NearbyMatch {
  profile_id: string;
  trade: string;
  avatar_seed: string;
  distance_bucket: string;
  shared_values: string[];
  shared_passions: string[];
  shared_intent: boolean;
  score: number;
}

export type ConnectionState = "pending" | "accepted" | "declined";

export interface Connection {
  id: string;
  profile_id: string;
  trade: string;
  avatar_seed: string;
  status: ConnectionState;
  preview: string;
  updated_at: number;
}

export interface Message {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string;
  created_at: number;
}
