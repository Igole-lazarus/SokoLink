require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken'); // Required for JWT verification
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
// M-Pesa routes
const mpesaRoutes = require('./routes/mpesaRoutes');

// --- Additional Imports for Social Login ---
const axios = require('axios');
const cookieParser = require('cookie-parser');

// --- Passport and Session Imports ---
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;

// Import the updated Staff model
const Staff = require('./Models/Staff');

// Import your Staff routes here once created
// const staffRoutes = require('./routes/staffRoutes'); 
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const assistantRoutes = require('./routes/assistantRoutes');
const fixColgateProduct = require('./Utils/colgateProductMigration');
const getOAuthUrls = require('./Utils/oauthUrls');
const getJwtSecret = require('./Utils/jwtSecret');

const app = express();
const { backendUrl, frontendUrl, facebookCallbackUrl } = getOAuthUrls();

// --- CRITICAL FIX FOR NGROK ---
// Tells Express to trust the Ngrok proxy so it allows 'secure: true' cookies to be sent over the tunnel.
app.set('trust proxy', 1);

const isHttpsBackend =
    process.env.NODE_ENV === 'production' ||
    backendUrl.startsWith('https://');

// --- Middleware ---
// Strict CORS configuration to allow Session ID cookies to pass between React and Express
const allowedOrigins = new Set([
    'https://soko-link-nine.vercel.app',
    'http://localhost:5173',
    frontendUrl,
    ...(process.env.FRONTEND_URL || '').split(','),
    ...(process.env.FRONTEND_URLS || '').split(',')
].map(origin => origin.trim().replace(/\/+$/, '')).filter(Boolean));

const vercelPreviewRegex = /^https:\/\/soko-link-[a-z0-9-]+\.vercel\.app$/;

app.use(cors({
    origin: (origin, callback) => {
        const normalizedOrigin = origin?.replace(/\/+$/, '');
        if (!origin || allowedOrigins.has(normalizedOrigin) || vercelPreviewRegex.test(normalizedOrigin)) {
            return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'Uploads')));
app.use('/api/mpesa', mpesaRoutes);
app.use('/api/products', productRoutes);
app.use('/api/assistant', assistantRoutes);
app.use(cookieParser()); // Added for TikTok CSRF state token

// --- Session & Passport Middleware ---
app.use(session({
    secret: process.env.SESSION_SECRET || 'a_secure_random_string',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: isHttpsBackend,
        httpOnly: true, // Prevents client-side JS from accessing the session cookie
        sameSite: isHttpsBackend ? 'none' : 'lax'
    }
}));

app.use(passport.initialize());
app.use(passport.session());

// --- Google OAuth 2.0 Strategy Configuration ---
passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${backendUrl}/auth/google/callback`
    },
    async(accessToken, refreshToken, profile, done) => {
        try {
            const existingStaff = await Staff.findOne({ googleId: profile.id });
            if (existingStaff) {
                return done(null, existingStaff);
            }

            const emailProfile = profile.emails?.find((item) => item.verified === true)
                || profile.emails?.find((item) => item.verified === undefined);
            const email = emailProfile?.value;
            if (!email) return done(null, false);

            const normalizedEmail = email.trim().toLowerCase();
            const accountWithEmail = await Staff.findOne({ email: normalizedEmail });
            if (accountWithEmail) {
                if (accountWithEmail.googleId && accountWithEmail.googleId !== profile.id) {
                    return done(null, false);
                }

                accountWithEmail.googleId = profile.id;
                accountWithEmail.isVerified = true;
                await accountWithEmail.save();
                return done(null, accountWithEmail);
            }

            const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
            const newStaff = await new Staff({
                googleId: profile.id,
                email: normalizedEmail,
                name: profile.displayName || normalizedEmail.split('@')[0],
                password,
                isVerified: true
            }).save();

            return done(null, newStaff);
        } catch (error) {
            console.error("Error during Google Authentication:", error);
            return done(error, null);
        }
    }
));

// --- Facebook OAuth Strategy Configuration ---
passport.use(new FacebookStrategy({
        clientID: process.env.FACEBOOK_APP_ID,
        clientSecret: process.env.FACEBOOK_APP_SECRET,
        callbackURL: facebookCallbackUrl,
        profileFields: ['id', 'displayName', 'emails']
    },
    async(accessToken, refreshToken, profile, done) => {
        try {
            const existingStaff = await Staff.findOne({ facebookId: profile.id });
            if (existingStaff) {
                return done(null, existingStaff);
            }

            const email = profile.emails?.[0]?.value?.trim().toLowerCase();
            if (!email) return done(null, false);

            const accountWithEmail = await Staff.findOne({ email });
            if (accountWithEmail) {
                if (accountWithEmail.facebookId && accountWithEmail.facebookId !== profile.id) {
                    return done(null, false);
                }

                accountWithEmail.facebookId = profile.id;
                accountWithEmail.isVerified = true;
                await accountWithEmail.save();
                return done(null, accountWithEmail);
            }

            const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
            const newStaff = await new Staff({
                facebookId: profile.id,
                email,
                name: profile.displayName || email.split('@')[0],
                password,
                isVerified: true
            }).save();

            return done(null, newStaff);
        } catch (error) {
            console.error("Error during Facebook Authentication:", error);
            return done(error, null);
        }
    }
));

// Serialize user ID into the session
passport.serializeUser((user, done) => done(null, user.id));

// Deserialize user from the database using the ID in the session
passport.deserializeUser(async(id, done) => {
    try {
        const user = await Staff.findById(id);
        done(null, user);
    } catch (error) {
        done(error, null);
    }
});

function getDashboardAuthRedirect(user) {
    const userData = {
        id: String(user._id),
        email: user.email,
        name: user.name,
        role: user.role
    };
    const token = jwt.sign(
        { id: userData.id, role: userData.role },
        getJwtSecret(),
        { expiresIn: '1d' }
    );
    const authState = new URLSearchParams({ token, user: JSON.stringify(userData) });
    return `${frontendUrl}/dashboard#${authState.toString()}`;
}

// --- Database Connection ---
const connectDB = async() => {
    const mongoUri = process.env.MONGO_URI_ATLAS || process.env.MONGO_URI;
    if (!mongoUri) {
        throw new Error('MONGO_URI or MONGO_URI_ATLAS environment variable is required.');
    }
    const conn = await mongoose.connect(mongoUri);
    console.log(`[Database] MongoDB Connected successfully on host: ${conn.connection.host}`);
};

// --- Double Layer Security Middleware ---
// This middleware intercepts requests and checks for BOTH the Session Cookie and the JWT.
const requireDoubleLayerAuth = (req, res, next) => {
    // 1. Check Layer 1: Is there a valid active server session (cookie)?
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ error: 'Unauthorized: Session missing or expired' });
    }

    // 2. Check Layer 2: Is there a valid JWT in the Authorization header?
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: JWT missing' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, getJwtSecret());

        // 3. Ensure the Session User and the JWT User are the same entity
        if (decoded.id !== req.session.userId) {
            return res.status(403).json({ error: 'Forbidden: Token mismatch' });
        }

        // Attach the verified user payload to the request for the route to use
        req.user = decoded;
        next(); // Both layers passed, proceed to the requested route
    } catch (error) {
        return res.status(401).json({ error: 'Unauthorized: Invalid JWT' });
    }
};

// --- API Routes ---
// app.use('/api/staff', staffRoutes);
app.use('/api/auth', authRoutes);

// Endpoint for Dashboard Analytics
// Protected this route with the double layer security middleware
app.get('/api/users', requireDoubleLayerAuth, async(req, res) => {
    try {
        // Fetch users from the Staff model, selecting only name and email for the frontend chart
        const users = await Staff.find({}, 'name email');
        res.status(200).json(users);
    } catch (error) {
        console.error("Database error:", error);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// --- Google OAuth Routes ---
app.get('/auth/google', passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account'
}));

app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: `${frontendUrl}/login` }),
    (req, res) => {
        res.redirect(getDashboardAuthRedirect(req.user));
    }
);

// --- Facebook OAuth Routes ---
app.get('/auth/facebook', passport.authenticate('facebook', { scope: ['email'] }));

app.get('/auth/facebook/callback',
    passport.authenticate('facebook', { failureRedirect: `${frontendUrl}/login` }),
    (req, res) => {
        res.redirect(getDashboardAuthRedirect(req.user));
    }
);

// --- TikTok OAuth Routes (Manual Implementation via Session) ---
app.get('/auth/tiktok', (req, res) => {
    const csrfState = Math.random().toString(36).substring(7);
    res.cookie('csrfState', csrfState, { maxAge: 60000 });

    const url = `https://www.tiktok.com/v2/auth/authorize/?client_key=${process.env.TIKTOK_CLIENT_KEY}&scope=user.info.basic&response_type=code&redirect_uri=${backendUrl}/auth/tiktok/callback&state=${csrfState}`;
    res.redirect(url);
});

app.get('/auth/tiktok/callback', async(req, res) => {
    const { code } = req.query;

    try {
        // Exchange authorization code for token
        const tokenResponse = await axios.post('https://open.tiktokapis.com/v2/oauth/token/', {
            client_key: process.env.TIKTOK_CLIENT_KEY,
            client_secret: process.env.TIKTOK_CLIENT_SECRET,
            code: code,
            grant_type: 'authorization_code',
            redirect_uri: `${backendUrl}/auth/tiktok/callback`
        }, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });

        const accessToken = tokenResponse.data.access_token;

        // Fetch User Profile Data
        const userResponse = await axios.get('https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name', {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        const tiktokUser = userResponse.data.data.user;

        // Check if user exists or save to MongoDB
        let existingStaff = await Staff.findOne({ tiktokId: tiktokUser.open_id });

        if (!existingStaff) {
            existingStaff = await new Staff({
                tiktokId: tiktokUser.open_id,
                name: tiktokUser.display_name,
                isVerified: true
            }).save();
        }

        // Establish passport session login manually for TikTok
        req.login(existingStaff, (err) => {
            if (err) throw err;
            res.redirect(`${frontendUrl}/dashboard`);
        });

    } catch (error) {
        console.error("TikTok Auth Error:", error);
        res.redirect(`${frontendUrl}/login`);
    }
});

// Basic health check route
app.get('/', (req, res) => {
    res.status(200).json({ message: 'Arel Software System API is running...' });
});

// Catch-all route
app.use((req, res, next) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            error: 'Invalid JSON',
            message: 'Request body contains invalid JSON.'
        });
    }

    console.error(err.stack);
    res.status(500).json({
        error: 'Server Error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

// --- Server Initialization ---
const PORT = process.env.PORT || 5000;

const startServer = async() => {
    try {
        await connectDB();
        const fixedColgateProducts = await fixColgateProduct();
        if (fixedColgateProducts > 0) {
            console.log(`[Products] Corrected ${fixedColgateProducts} Colgate listing(s) and refreshed their photos.`);
        }
        app.listen(PORT, () => {
            console.log(`[Server] Running in ${process.env.NODE_ENV} mode on port ${PORT}`);
        });
    } catch (error) {
        console.error(`[Database] Connection Error: ${error.message}`);
        process.exit(1);
    }
};

startServer();