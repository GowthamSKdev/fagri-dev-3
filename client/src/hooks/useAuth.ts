import { useQuery } from '@tanstack/react-query';
import { getQueryFn } from '@/lib/queryClient';

interface User {
  id?: string;
  email: string;
  name?: string;
  fullName?: string;
  role: 'admin' | 'team_manager' | 'team' | 'certification' | 'certification_officer' | 'certification_manager' | 'certification_director' | 'certification_team' | 'certification_inspector' | 'owner' | 'company_owner';
  companyId?: string;
  digitalFingerprint?: string;
}

export function useAuth() {
  const { data: user, isLoading, error } = useQuery<User>({
    queryKey: ['/api/auth/user'],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: (failureCount, error) => {
      // 🔧 SESSION WARMUP RETRY: Handle 503 during session store initialization
      if (error && 'status' in error && error.status === 503) {
        return failureCount < 5; // Retry up to 5 times for 503 errors (covers 5s warmup)
      }
      // Also retry network errors (status 0) during initialization
      if (error && 'status' in error && error.status === 0 && failureCount < 3) {
        return true;
      }
      return false; // Don't retry 401 errors (legitimate auth failures)
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000), // Exponential backoff, max 5s
    staleTime: 5 * 60 * 1000, // 5 minutes - 🛠️ FIX AUTH FLASH: Longer cache prevents refetch during navigation
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
  };
}
