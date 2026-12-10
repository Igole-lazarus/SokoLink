export const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? '/backend'
    : 'http://localhost:5000')
).replace(/\/+$/, '');
