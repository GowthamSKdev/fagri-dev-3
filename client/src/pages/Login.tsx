import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLocation } from 'wouter';
import { queryClient } from '@/lib/queryClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { Eye, EyeOff, ArrowLeft, Loader2 } from 'lucide-react';
import fagriLogoPath from '/fagri-logo-green.png';
import { Link } from 'wouter';

export default function Login() {
  const { t, currentLanguage, switchLanguage } = useLanguage();
  const [, navigate] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [show2FAInput, setShow2FAInput] = useState(false);
  const [showLogoutAnimation, setShowLogoutAnimation] = useState(false);
  const [logoutLanguage, setLogoutLanguage] = useState<'it' | 'en'>('it');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    twoFactorCode: ''
  });

  // Check if logout is in progress when component mounts
  useEffect(() => {
    const logoutData = sessionStorage.getItem('logout-in-progress');
    if (logoutData) {
      try {
        const { language, timestamp } = JSON.parse(logoutData);
        const age = Date.now() - timestamp;
        
        // Show animation if logout was initiated less than 10 seconds ago
        if (age < 10000) {
          setLogoutLanguage(language);
          setShowLogoutAnimation(true);
          
          // Remove flag after animation completes (5 seconds)
          setTimeout(() => {
            sessionStorage.removeItem('logout-in-progress');
            setShowLogoutAnimation(false);
          }, 5000);
        } else {
          // Clean up old flag
          sessionStorage.removeItem('logout-in-progress');
        }
      } catch (e) {
        sessionStorage.removeItem('logout-in-progress');
      }
    }
  }, []);

  const loginMutation = useMutation({
    mutationFn: async (data: { email: string; password: string; twoFactorCode?: string }) => {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
        credentials: 'include', // 🔧 CRITICAL FIX: Accept session cookies from server
      });
      
      const result = await response.json();
      
      // Check if 2FA is required
      if (result.requires2FA) {
        return result;
      }
      
      if (!response.ok) {
        throw new Error(result.message || 'Login failed');
      }
      
      return result;
    },
    onSuccess: (result) => {
      // Check if 2FA is required
      if (result.requires2FA) {
        setShow2FAInput(true);
        toast({
          title: t('2faRequired') || 'Two-Factor Authentication Required',
          description: t('enterYour2faCode') || 'Please enter your 2FA code from Google Authenticator',
        });
        return;
      }
      
      // Store user session in localStorage
      localStorage.setItem('user-session', JSON.stringify({
        email: result.email,
        role: result.role
      }));
      
      // Force refresh auth cache after successful login
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      
      // IMMEDIATE navigation - no page reload!
      navigate('/');
    },
    onError: (error) => {
      toast({
        title: "Login Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate({
      email: formData.email,
      password: formData.password,
      twoFactorCode: formData.twoFactorCode || undefined
    });
  };

  return (
    <>
      {/* Logout Loading Overlay */}
      {showLogoutAnimation && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-2xl p-10 max-w-lg mx-4 text-center">
            <div className="flex justify-center mb-6">
              <Loader2 className="w-20 h-20 text-fagri-600 animate-spin" />
            </div>
            <h3 className="text-2xl font-semibold text-gray-800 mb-4">
              {logoutLanguage === 'it' ? 'Logout in corso...' : 'Logging out...'}
            </h3>
            <p className="text-base text-gray-600 leading-relaxed">
              {logoutLanguage === 'it' 
                ? <>Stiamo garantendo un logout sicuro e pulito.<br />Vi preghiamo di attendere un momento.</>
                : <>We are ensuring a safe and clean logout process.<br />Please wait a moment.</>}
            </p>
          </div>
        </div>
      )}
    
      <div 
        className="min-h-screen flex items-center justify-center"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23059669' fill-opacity='0.05'%3E%3Ccircle cx='30' cy='30' r='3'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          backgroundColor: '#f8fafc'
        }}
      >
      <div className="w-full max-w-lg p-8">
        <Card className="w-full max-w-md">
          <CardHeader>
            {/* Back to Website Button */}
            <div className="mb-4">
              <a 
                href="https://fagri.digital/" 
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-fagri-600 transition-colors"
                data-testid="link-back-to-website"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{currentLanguage === 'it' ? 'Torna al sito' : 'Back to website'}</span>
              </a>
            </div>

            {/* Language Toggle - Elegant Design */}
            <div className="flex justify-center mb-6">
              <div className="relative bg-white border border-slate-200 rounded-full p-1 shadow-sm">
                <div className="flex">
                  <button
                    onClick={() => switchLanguage('it')}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      currentLanguage === 'it'
                        ? 'bg-fagri-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-fagri-600'
                    }`}
                  >
                    Italiano
                  </button>
                  <button
                    onClick={() => switchLanguage('en')}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      currentLanguage === 'en'
                        ? 'bg-fagri-500 text-white shadow-sm'
                        : 'text-slate-600 hover:text-fagri-600'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>
            </div>

            {/* Large Centered Logo */}
            <div className="text-center">
              <div className="flex justify-center mb-6">
                <img 
                  src={fagriLogoPath} 
                  alt="Fagri Digital" 
                  className="w-56 h-56 object-contain"
                />
              </div>
              <CardTitle className="text-xl font-bold text-banking-text">
                Platform Entry
              </CardTitle>
              <p className="text-center text-slate-600 mt-2 mb-4">
                Fagri Digital CO2 Certification Management System
              </p>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t('email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('password')}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              
              {/* 2FA Input Field - Only show when required */}
              {show2FAInput && (
                <div className="space-y-2">
                  <Label htmlFor="twoFactorCode">
                    {t('2faCode') || '2FA Code'}
                  </Label>
                  <Input
                    id="twoFactorCode"
                    type="text"
                    placeholder="000000"
                    maxLength={6}
                    value={formData.twoFactorCode}
                    onChange={(e) => setFormData({ ...formData, twoFactorCode: e.target.value })}
                    className="text-center text-lg font-mono"
                    autoFocus
                  />
                  <p className="text-xs text-gray-600">
                    {t('enter6DigitCodeFromAuthApp') || 'Enter the 6-digit code from your authenticator app'}
                  </p>
                </div>
              )}
              
              <Button 
                type="submit" 
                className="w-full bg-fagri-500 hover:bg-fagri-600"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending ? t('loggingIn') : t('login')}
              </Button>

              {/* Company Owner Registration */}
              <div className="text-center py-4 border-t border-gray-200">
                <p className="text-sm text-gray-600 mb-3">
                  {currentLanguage === 'it' ? 'Proprietario di un\'azienda certificata?' : 'Own a certified company?'}
                </p>
                <Link href="/company-owner/register">
                  <Button 
                    variant="outline" 
                    className="w-full border-emerald-300 text-emerald-700 hover:bg-emerald-50 hover:border-emerald-400"
                    data-testid="button-company-owner-register"
                  >
                    {currentLanguage === 'it' ? 'Registra Account Proprietario' : 'Register Company Owner Account'}
                  </Button>
                </Link>
              </div>
              
            </form>
            
            <div className="text-center text-sm text-banking-secondary mt-4">
              <p>FAGRI DIGITAL CO2 ECOSYSTEM SECURITY ACCESS</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
    </>
  );
}