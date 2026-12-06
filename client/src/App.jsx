import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import AuthLandingPage from './pages/AuthLandingPage';
import DashboardPage from './pages/DashboardPage';
import { ShieldMark } from './components/TrustVaultLogo';
import { fetchCurrentUser, fetchCsrfToken } from './services/api';

export default function App() {
  const [user, setUser] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function initializeSession() {
      try {
        const [currentUser] = await Promise.all([
          fetchCurrentUser().catch(() => null),
          fetchCsrfToken().catch(() => null),
        ]);

        if (!isMounted) return;

        if (currentUser) {
          setUser(currentUser);
          if (window.location.pathname !== '/dashboard') {
            window.history.replaceState(null, '', '/dashboard');
          }
        } else {
          setUser(null);
          if (window.location.pathname !== '/') {
            window.history.replaceState(null, '', '/');
          }
        }
      } finally {
        if (isMounted) {
          setIsCheckingSession(false);
        }
      }
    }

    initializeSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser);
    if (window.location.pathname !== '/dashboard') {
      window.history.replaceState(null, '', '/dashboard');
    }
  };

  const handleLoggedOut = async () => {
    setUser(null);
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
    await fetchCsrfToken(true).catch(() => null);
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen trustvault-hero-bg flex flex-col items-center justify-center gap-4 px-4">
        <ShieldMark className="w-14 h-14" />
        <div className="flex items-center gap-2 text-sm font-medium text-[#0B2240]">
          <Loader2 className="w-4 h-4 animate-spin text-[#17968B]" />
          <span>Verifying secure session...</span>
        </div>
      </div>
    );
  }

  if (user) {
    return <DashboardPage user={user} onLoggedOut={handleLoggedOut} />;
  }

  return <AuthLandingPage onAuthSuccess={handleAuthSuccess} />;
}

