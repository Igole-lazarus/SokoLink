import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Login from './Auth/Login';
import Register from './Auth/Register';
import ForgotPassword from './Auth/ForgetPassword';
import ResetPassword from './Auth/ResetPassword';
import OtpVerification from './Auth/OtpVerification';
import PaymentForm from './Pages/PaymentForm.jsx';
import LandingPage from './Pages/LandingPage.jsx';
import WhySokoLink from './Pages/WhySokoLink.jsx';
import BecomeSeller from './Pages/BecomeSeller.jsx';
import './App.css';

// Role-Specific Dashboards
import AdminDashboard from './Pages/AdminDashboard.jsx';
import BuyerDashboard from './Pages/buyer/BuyerDashboard.jsx';
import BuyerMarketplacePage from './Pages/buyer/BuyerMarketplacePage.jsx';
import SellerDashboard from './Pages/seller/SellerDashboard.jsx';
import SellerProductsPage from './Pages/seller/SellerProductsPage.jsx';
import SellerAddProductPage from './Pages/seller/SellerAddProductPage.jsx';
import ProfilePage from './Pages/ProfilePage.jsx';
import './DarkMode.css';

// Security Component
import ProtectedRoute from './components/ProtectedRoute.jsx';

const getDashboardPathByRole = (role) => {
  const normalizedRole = String(role || '').toLowerCase();

  if (normalizedRole === 'admin') return '/admin/dashboard';
  if (normalizedRole === 'seller') return '/seller/dashboard';
  if (normalizedRole === 'buyer') return '/buyer/dashboard';
  return '/login';
};

const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'sokolink_last_activity';

function IdleSessionLogout() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem('jwt_token')) return undefined;

    let timeoutId;
    let lastPointerActivityAt = 0;

    function checkForInactivity() {
      window.clearTimeout(timeoutId);
      const storedLastActivityAt = localStorage.getItem(LAST_ACTIVITY_KEY);
      const lastActivityAt = storedLastActivityAt === null ? NaN : Number(storedLastActivityAt);
      const elapsed = Date.now() - lastActivityAt;

      if (!Number.isFinite(lastActivityAt) || elapsed >= IDLE_TIMEOUT_MS) {
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_data');
        localStorage.removeItem(LAST_ACTIVITY_KEY);
        navigate('/login', { replace: true });
        return;
      }

      timeoutId = window.setTimeout(checkForInactivity, IDLE_TIMEOUT_MS - elapsed);
    }

    function recordActivity() {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
      checkForInactivity();
    }

    function handlePointerMove() {
      const now = Date.now();
      if (now - lastPointerActivityAt < 1000) return;
      lastPointerActivityAt = now;
      recordActivity();
    }

    function handleStorageChange(event) {
      if (event.key === LAST_ACTIVITY_KEY) {
        checkForInactivity();
      } else if (event.key === 'jwt_token' && !event.newValue) {
        localStorage.removeItem('user_data');
        localStorage.removeItem(LAST_ACTIVITY_KEY);
        navigate('/login', { replace: true });
      }
    }

    const storedLastActivityAt = localStorage.getItem(LAST_ACTIVITY_KEY);
    const lastActivityAt = storedLastActivityAt === null ? NaN : Number(storedLastActivityAt);
    if (!Number.isFinite(lastActivityAt)) {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    }

    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'focus'];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, recordActivity, { passive: true }));
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('storage', handleStorageChange);
    checkForInactivity();

    return () => {
      window.clearTimeout(timeoutId);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, recordActivity));
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('storage', handleStorageChange);
      if (!localStorage.getItem('jwt_token')) {
        localStorage.removeItem(LAST_ACTIVITY_KEY);
      }
    };
  }, [location.pathname, navigate]);

  return null;
}

function DashboardRedirect() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let user = null;
    try {
      const oauthState = new URLSearchParams(location.hash.slice(1));
      const token = oauthState.get('token');
      const serializedUser = oauthState.get('user');

      if (token && serializedUser) {
        user = JSON.parse(serializedUser);
        if (user?.role) {
          localStorage.setItem('jwt_token', token);
          localStorage.setItem('user_data', JSON.stringify(user));
        }
      }

      if (!user?.role) {
        user = JSON.parse(localStorage.getItem('user_data') || 'null');
      }
    } catch (error) {
      console.error('Could not read OAuth sign-in state:', error);
    }

    navigate(getDashboardPathByRole(user?.role), { replace: true });
  }, [location.hash, navigate]);

  return null;
}

function Unauthorized() {
  return (
    <div style={{ textAlign: 'center', marginTop: '100px', fontFamily: "'Inter', sans-serif" }}>
      <h1 style={{ color: '#ef4444', fontSize: '36px' }}>403 - Access Denied</h1>
      <p style={{ color: '#64748b' }}>Your assigned role does not have permission to view this page.</p>
      <button 
        onClick={() => window.history.back()} 
        style={{ marginTop: '20px', padding: '10px 20px', cursor: 'pointer', backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px' }}
      >
        Go Back
      </button>
    </div>
  );
}

function DarkModeToggle() {
  const [isDarkMode, setIsDarkMode] = useState(
    () => localStorage.getItem('sokolink-theme') === 'dark'
  );

  useEffect(() => {
    const theme = isDarkMode ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('sokolink-theme', theme);
  }, [isDarkMode]);

  return (
    <button
      className="dark-mode-toggle"
      type="button"
      onClick={() => setIsDarkMode((currentMode) => !currentMode)}
      aria-label={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
      aria-pressed={isDarkMode}
      title={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
    >
      {isDarkMode
        ? (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
          </svg>
        )
        : (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.5 8.5 0 1 0 20.2 15.4Z" />
          </svg>
        )}
      <span>{isDarkMode ? 'Light mode' : 'Dark mode'}</span>
    </button>
  );
}

function App() {
  return (
    <Router>
      <DarkModeToggle />
      <IdleSessionLogout />
      <Routes>
        {/* Public landing page */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/why-sokolink" element={<WhySokoLink />} />
        <Route path="/become-a-seller" element={<BecomeSeller />} />
        
        {/* Auth Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/otp-verification" element={<OtpVerification />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        
        {/* Admin Portal */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
        </Route>

        {/* Seller Portal */}
        <Route element={<ProtectedRoute allowedRoles={['seller']} />}>
          <Route path="/seller/dashboard" element={<SellerDashboard />} />
          <Route path="/seller/products" element={<SellerProductsPage />} />
          <Route path="/seller/add-product" element={<SellerAddProductPage />} />
        </Route>

        {/* Buyer Portal */}
        <Route element={<ProtectedRoute allowedRoles={['buyer']} />}>
          <Route path="/buyer/dashboard" element={<BuyerDashboard PaymentForm={PaymentForm} />} />
          <Route path="/buyer/marketplace" element={<BuyerMarketplacePage PaymentForm={PaymentForm} />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['admin', 'seller', 'buyer']} />}>
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        {/* Fallback for the old dashboard path */}
        <Route path="/dashboard" element={<DashboardRedirect />} />
        
        {/* 404 Route */}
        <Route path="*" element={<div style={{ textAlign: 'center', marginTop: '100px' }}><h1>404 - Page Not Found</h1></div>} />
      </Routes>
    </Router>
  );
}

export default App;