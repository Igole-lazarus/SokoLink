const crypto = require('crypto');

let devFallbackSecret;

function getJwtSecret() {
    const configuredSecret = process.env.JWT_SECRET?.trim();
    if (configuredSecret) {
        return configuredSecret;
    }

    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET environment variable is required in production.');
    }

    if (!devFallbackSecret) {
        devFallbackSecret = crypto.randomBytes(32).toString('hex');
        console.warn('[Auth] JWT_SECRET not set; using a temporary development secret.');
    }

    return devFallbackSecret;
}

module.exports = getJwtSecret;
