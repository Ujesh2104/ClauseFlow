// ClauseFlow — Shared backend API base URL
// Uses VITE_API_URL in deployed builds (Vercel) and defaults to localhost:8080 for local development.
const rawApiUrl = String(import.meta.env.VITE_API_URL || 'http://localhost:8080').trim()

export const API_BASE_URL = (rawApiUrl || 'http://localhost:8080').replace(/\/+$/, '')
