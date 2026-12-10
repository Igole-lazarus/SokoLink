export const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? 'https://sokolink-9.onrender.com'
    : 'http://localhost:5000')
).replace(/\/+$/, '');
