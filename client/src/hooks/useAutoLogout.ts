import { useEffect, useRef, useCallback } from 'react';
import { useAuth } from './useAuth';
import { queryClient } from '@/lib/queryClient';

const INACTIVITY_TIMEOUT = 15 * 60 * 1000; // 15 minutes in milliseconds

export function useAutoLogout() {
  const { isAuthenticated } = useAuth();
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 🔒 Logout function - wrapped in useCallback to prevent re-creation
  const logout = useCallback(async () => {
    console.log('🔒 AUTO-LOGOUT: Logging out user due to inactivity...');
    try {
      await fetch('/api/auth/logout', { 
        method: 'POST',
        credentials: 'include'
      });
      
      // Clear React Query cache
      queryClient.clear();
      
      console.log('🔒 AUTO-LOGOUT: Logout successful, redirecting to login...');
      // Redirect to login
      window.location.href = '/';
    } catch (error) {
      console.error('🔒 AUTO-LOGOUT ERROR:', error);
      // Force redirect even if logout fails
      window.location.href = '/';
    }
  }, []);

  // 🔄 Reset timer function - wrapped in useCallback
  const resetTimer = useCallback(() => {
    // Clear existing timer
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new inactivity timer
    timeoutRef.current = setTimeout(() => {
      console.log('🔒 AUTO-LOGOUT: 15 minutes of inactivity detected');
      logout();
    }, INACTIVITY_TIMEOUT);
    
    console.log('⏰ AUTO-LOGOUT: Timer reset - will logout in 15 minutes if no activity');
  }, [logout]);

  useEffect(() => {
    // Only activate auto-logout for authenticated users
    if (!isAuthenticated) {
      console.log('🔓 AUTO-LOGOUT: Disabled (user not authenticated)');
      return;
    }

    console.log('🔒 AUTO-LOGOUT: Enabled - will logout after 15 minutes of inactivity');

    // Events that indicate user activity
    const events = [
      'mousedown',
      'mousemove',
      'keypress',
      'keydown',
      'scroll',
      'touchstart',
      'click',
    ] as const;

    // Reset timer on any user activity
    const handleActivity = () => {
      resetTimer();
    };

    // Initialize timer on mount
    resetTimer();

    // Add event listeners
    events.forEach(event => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    // Cleanup
    return () => {
      console.log('🔒 AUTO-LOGOUT: Cleaning up timers and event listeners');
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      events.forEach(event => {
        document.removeEventListener(event, handleActivity);
      });
    };
  }, [isAuthenticated, resetTimer]);
}
