const PRODUCTION_BACKEND_URL = 'https://sokolink-9.onrender.com';
const PRODUCTION_FRONTEND_URL = 'https://soko-link-nine.vercel.app';

function getOrigin(value, fallback) {
    if (typeof value !== 'string' || !value.trim() || value.trim() === 'undefined') {
        return fallback;
    }

    try {
        const url = new URL(value.trim());
        if (url.protocol === 'https:' || url.protocol === 'http:') {
            return url.origin;
        }
    } catch (error) {
        return fallback;
    }

    return fallback;
}

function getOAuthUrls(env = process.env) {
    const isProduction = env.NODE_ENV === 'production';
    const backendFallback = isProduction ? PRODUCTION_BACKEND_URL : 'http://localhost:5000';
    const frontendFallback = isProduction ? PRODUCTION_FRONTEND_URL : 'http://localhost:5173';
    const frontendSetting = typeof env.FRONTEND_URL === 'string'
        ? env.FRONTEND_URL.split(',')[0]
        : '';

    return {
        backendUrl: getOrigin(env.BACKEND_URL, backendFallback),
        frontendUrl: getOrigin(frontendSetting, frontendFallback)
    };
}

module.exports = getOAuthUrls;
