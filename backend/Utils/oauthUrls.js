const PRODUCTION_BACKEND_URL = 'https://sokolink-9.onrender.com';
const PRODUCTION_FRONTEND_URL = 'https://soko-link-nine.vercel.app';

function isLocalUrl(value) {
    try {
        const hostname = new URL(value).hostname;
        return hostname === 'localhost' || hostname === '127.0.0.1';
    } catch (error) {
        return false;
    }
}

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
    const configuredBackendUrl = getOrigin(env.BACKEND_URL, '');
    const isProduction = env.NODE_ENV === 'production' ||
        env.RENDER === 'true' ||
        Boolean(env.RENDER_EXTERNAL_URL || env.RENDER_SERVICE_ID) ||
        Boolean(configuredBackendUrl && !isLocalUrl(configuredBackendUrl));
    const backendFallback = isProduction ? PRODUCTION_BACKEND_URL : 'http://localhost:5000';
    const frontendFallback = isProduction ? PRODUCTION_FRONTEND_URL : 'http://localhost:5173';
    const frontendSetting = typeof env.FRONTEND_URL === 'string'
        ? env.FRONTEND_URL.split(',')[0]
        : '';
    const backendUrl = configuredBackendUrl && !(isProduction && isLocalUrl(configuredBackendUrl))
        ? configuredBackendUrl
        : backendFallback;
    const configuredFacebookUrl = getOrigin(env.FACEBOOK_CALLBACK_URL, backendUrl);
    const facebookUrl = backendUrl.startsWith('https://') && configuredFacebookUrl.startsWith('http://')
        ? backendUrl
        : configuredFacebookUrl;

    return {
        backendUrl,
        frontendUrl: getOrigin(frontendSetting, frontendFallback),
        facebookCallbackUrl: `${facebookUrl}/auth/facebook/callback`
    };
}

module.exports = getOAuthUrls;
