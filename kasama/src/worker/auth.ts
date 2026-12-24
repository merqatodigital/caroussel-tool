/**
 * BACKEND GOES HERE (owned by the team).
 *
 * Custom anonymous auth:
 *  - POST /api/auth/anon creates a profile UUID + random avatar_seed
 *  - sign { pid, iat } with HMAC-SHA256(env.SESSION_SECRET)
 *  - set httpOnly secure cookie `kasama_session`
 *  - middleware verifies cookie, loads profile, 401 if missing
 *
 * PRIVACY: never log raw coordinates; sessions store h3_cell only.
 */
export {};
