import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/App';
import { toast } from 'sonner';

const AuthCallback = () => {
  const navigate = useNavigate();
  const { setAuthUser, API } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      const hash = window.location.hash;
      const params = new URLSearchParams(hash.substring(1));
      const sessionId = params.get('session_id');

      if (!sessionId) {
        toast.error('Authentication failed');
        navigate('/login');
        return;
      }

      try {
        const res = await fetch(`${API}/auth/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ session_id: sessionId })
        });

        if (!res.ok) {
          throw new Error('Session validation failed');
        }

        const userData = await res.json();
        const jwtToken = userData.token;
        delete userData.token;
        setAuthUser(userData, jwtToken);
        toast.success('Welcome to SponsorMe!');
        
        // Redirect based on role
        const path = userData.role === 'admin' ? '/admin' : userData.role === 'brand' ? '/brand' : '/influencer';
        navigate(path, { replace: true, state: { user: userData } });
      } catch (err) {
        console.error('Auth callback error:', err);
        toast.error('Authentication failed. Please try again.');
        navigate('/login');
      }
    };

    processAuth();
  }, [navigate, setAuthUser, API]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-600">Completing sign in...</p>
      </div>
    </div>
  );
};

export default AuthCallback;
