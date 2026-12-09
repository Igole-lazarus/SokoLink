import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import axios from 'axios'
import './index.css'
import App from './App.jsx'

// Global Axios configuration for Vercel -> Render communication
const API_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '/backend' : 'http://localhost:5000')
).replace(/\/+$/, '')

const backendOrigins = new Set([
  import.meta.env.VITE_BACKEND_URL,
  import.meta.env.VITE_API_URL,
  'http://localhost:5000',
  'http://127.0.0.1:5000',
  'https://sokolink-9.onrender.com',
].filter(Boolean).map((url) => new URL(url, window.location.origin).origin))

axios.defaults.baseURL = import.meta.env.PROD ? '' : API_URL

axios.interceptors.request.use((config) => {
  if (import.meta.env.PROD && config.url) {
    const requestUrl = new URL(config.url, window.location.origin)
    if (backendOrigins.has(requestUrl.origin)) {
      config.url = `/backend${requestUrl.pathname}${requestUrl.search}${requestUrl.hash}`
    }
  } else if (config.url?.startsWith('http://localhost:5000')) {
    config.url = config.url.replace('http://localhost:5000', API_URL)
  } else if (config.url?.startsWith('http://127.0.0.1:5000')) {
    config.url = config.url.replace('http://127.0.0.1:5000', API_URL)
  }
  return config
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
