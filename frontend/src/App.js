import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

// Pages
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AuthCallback from "@/pages/AuthCallback";
import InfluencerDashboard from "@/pages/influencer/Dashboard";
import InfluencerProfile from "@/pages/influencer/Profile";
import InfluencerTasks from "@/pages/influencer/Tasks";
import InfluencerWallet from "@/pages/influencer/Wallet";
import BrandDashboard from "@/pages/brand/Dashboard";
import BrandCampaigns from "@/pages/brand/Campaigns";
import BrandCreateCampaign from "@/pages/brand/CreateCampaign";
import BrandProfile from "@/pages/brand/Profile";
import BrandWallet from "@/pages/brand/Wallet";
import AdminDashboard from "@/pages/admin/Dashboard";
import AdminVerification from "@/pages/admin/Verification";
import AdminFinance from "@/pages/admin/Finance";
import AdminPayouts from "@/pages/admin/Payouts";
import AdminUserManagement from "@/pages/admin/UserManagement";
import AdminBrandApproval from "@/pages/admin/BrandApproval";
import AdminNotificationComposer from "@/pages/admin/NotificationComposer";
import AdminTaskReview from "@/pages/admin/TaskReview";
import AdminPaymentSettings from "@/pages/admin/PaymentSettings";
import AdminSupportCenter from "@/pages/admin/SupportCenter";
import AdminCampaigns from "@/pages/admin/Campaigns";
import AdminTierManagement from "@/pages/admin/TierManagement";
import AdminReports from "@/pages/admin/Reports";
import SupportWidget from "@/components/SupportWidget";
import BrandPublicProfile from "@/pages/profiles/BrandProfile";
import InfluencerPublicProfile from "@/pages/profiles/InfluencerProfile";
import Feed from "@/pages/Feed";
import Notifications from "@/pages/Notifications";
import ForgotPassword from "@/pages/ForgotPassword";
import InfluencerDirectory from "@/pages/brand/InfluencerDirectory";
import CampaignAnalytics from "@/pages/brand/CampaignAnalytics";
import PublicPortfolio from "@/pages/PublicPortfolio";
import { registerPushSubscription } from "@/utils/pushManager";
import { initAudio } from "@/utils/notificationSound";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));

  const checkAuth = useCallback(async () => {
    // CRITICAL: If returning from OAuth callback, skip the /me check
    if (window.location.hash?.includes('session_id=')) {
      setLoading(false);
      return;
    }

    const storedToken = localStorage.getItem('token');
    if (!storedToken) {
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${storedToken}` },
        credentials: 'include'
      });
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
        registerPushSubscription(storedToken).catch(() => {});
      } else {
        localStorage.removeItem('token');
        setToken(null);
      }
    } catch (err) {
      console.error('Auth check failed:', err);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
    initAudio();
  }, [checkAuth]);

  const login = async (email, password) => {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Login failed');
    
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user);
    registerPushSubscription(data.token).catch(() => {});
    return data.user;
  };

  const register = async (email, password, name, role, referral_code = '', security_question = '', security_answer = '') => {
    const body = { email, password, name, role };
    if (referral_code) body.referral_code = referral_code;
    if (security_question) body.security_question = security_question;
    if (security_answer) body.security_answer = security_answer;
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Registration failed');
    
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const loginWithGoogle = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/auth/callback';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const setAuthUser = (userData, authToken) => {
    setUser(userData);
    if (authToken) {
      localStorage.setItem('token', authToken);
      setToken(authToken);
    }
  };

  const logout = async () => {
    try {
      await fetch(`${API}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include'
      });
    } catch (err) {
      console.error('Logout error:', err);
    }
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, loginWithGoogle, setAuthUser, logout, API }}>
      {children}
    </AuthContext.Provider>
  );
};

// Protected Route
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
          <p className="text-zinc-500">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const redirectPath = user.role === 'admin' ? '/admin' : user.role === 'brand' ? '/brand' : '/influencer';
    return <Navigate to={redirectPath} replace />;
  }

  return children;
};

// Role-based redirect
const RoleRedirect = () => {
  const { user } = useAuth();
  
  if (!user) return <Navigate to="/login" replace />;
  
  switch (user.role) {
    case 'admin':
      return <Navigate to="/admin" replace />;
    case 'brand':
      return <Navigate to="/brand" replace />;
    default:
      return <Navigate to="/influencer" replace />;
  }
};

function AppRouter() {
  const location = useLocation();
  
  // Check for session_id in URL fragment (OAuth callback)
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/profile/brand/:userId" element={
        <ProtectedRoute allowedRoles={['influencer', 'brand', 'admin']}>
          <BrandPublicProfile />
        </ProtectedRoute>
      } />
      <Route path="/profile/influencer/:userId" element={
        <ProtectedRoute allowedRoles={['influencer', 'brand', 'admin']}>
          <InfluencerPublicProfile />
        </ProtectedRoute>
      } />
      <Route path="/feed" element={
        <ProtectedRoute allowedRoles={['influencer', 'brand', 'admin']}>
          <Feed />
        </ProtectedRoute>
      } />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/u/:username" element={<PublicPortfolio />} />
      <Route path="/:role/notifications" element={
        <ProtectedRoute allowedRoles={['influencer', 'brand', 'admin']}>
          <Notifications />
        </ProtectedRoute>
      } />
      
      {/* Role Redirect */}
      <Route path="/dashboard" element={<RoleRedirect />} />
      
      {/* Influencer Routes */}
      <Route path="/influencer" element={
        <ProtectedRoute allowedRoles={['influencer']}>
          <InfluencerDashboard />
        </ProtectedRoute>
      } />
      <Route path="/influencer/profile" element={
        <ProtectedRoute allowedRoles={['influencer']}>
          <InfluencerProfile />
        </ProtectedRoute>
      } />
      <Route path="/influencer/tasks" element={
        <ProtectedRoute allowedRoles={['influencer']}>
          <InfluencerTasks />
        </ProtectedRoute>
      } />
      <Route path="/influencer/wallet" element={
        <ProtectedRoute allowedRoles={['influencer']}>
          <InfluencerWallet />
        </ProtectedRoute>
      } />
      
      {/* Brand Routes */}
      <Route path="/brand" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <BrandDashboard />
        </ProtectedRoute>
      } />
      <Route path="/brand/campaigns" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <BrandCampaigns />
        </ProtectedRoute>
      } />
      <Route path="/brand/campaigns/new" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <BrandCreateCampaign />
        </ProtectedRoute>
      } />
      <Route path="/brand/profile" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <BrandProfile />
        </ProtectedRoute>
      } />
      <Route path="/brand/wallet" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <BrandWallet />
        </ProtectedRoute>
      } />
      <Route path="/brand/directory" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <InfluencerDirectory />
        </ProtectedRoute>
      } />
      <Route path="/brand/campaigns/:campaignId/analytics" element={
        <ProtectedRoute allowedRoles={['brand']}>
          <CampaignAnalytics />
        </ProtectedRoute>
      } />
      
      {/* Admin Routes */}
      <Route path="/admin" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDashboard />
        </ProtectedRoute>
      } />
      <Route path="/admin/verification" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminVerification />
        </ProtectedRoute>
      } />
      <Route path="/admin/brand-approval" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminBrandApproval />
        </ProtectedRoute>
      } />
      <Route path="/admin/users" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminUserManagement />
        </ProtectedRoute>
      } />
      <Route path="/admin/composer" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminNotificationComposer />
        </ProtectedRoute>
      } />
      <Route path="/admin/task-review" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminTaskReview />
        </ProtectedRoute>
      } />
      <Route path="/admin/finance" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminFinance />
        </ProtectedRoute>
      } />
      <Route path="/admin/payouts" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminPayouts />
        </ProtectedRoute>
      } />
      <Route path="/admin/payment-settings" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminPaymentSettings />
        </ProtectedRoute>
      } />
      <Route path="/admin/support" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminSupportCenter />
        </ProtectedRoute>
      } />
      <Route path="/admin/campaigns" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminCampaigns />
        </ProtectedRoute>
      } />
      <Route path="/admin/tiers" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminTierManagement />
        </ProtectedRoute>
      } />
      <Route path="/admin/reports" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminReports />
        </ProtectedRoute>
      } />
      
      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
        <SupportWidget />
        <Toaster position="top-right" richColors />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
