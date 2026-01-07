import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Check, Mail, Shield, ArrowLeft } from 'lucide-react';
import { Link } from 'wouter';

const translations = {
  en: {
    title: 'Activate Your Account',
    subtitle: 'Enter the 6-digit code sent to your email address',
    emailLabel: 'Email Address',
    emailPlaceholder: 'Enter your email address',
    codeLabel: 'Activation Code',
    codePlaceholder: 'Enter 6-digit code',
    activateButton: 'Activate Account',
    activating: 'Activating...',
    successTitle: 'Account Activated!',
    successMessage: 'Your company owner account has been successfully activated.',
    loginNow: 'Login Now',
    backToRegister: 'Back to Registration',
    resendCode: 'Resend Code',
    codeResent: 'Activation code has been resent to your email',
    invalidCode: 'Invalid activation code. Please check and try again.',
    instructions: 'We sent a 6-digit activation code to your email address. Please enter it below to complete your registration.'
  },
  it: {
    title: 'Attiva il Tuo Account',
    subtitle: 'Inserisci il codice a 6 cifre inviato al tuo indirizzo email',
    emailLabel: 'Indirizzo Email',
    emailPlaceholder: 'Inserisci il tuo indirizzo email',
    codeLabel: 'Codice di Attivazione',
    codePlaceholder: 'Inserisci codice a 6 cifre',
    activateButton: 'Attiva Account',
    activating: 'Attivazione...',
    successTitle: 'Account Attivato!',
    successMessage: 'Il tuo account proprietario aziendale è stato attivato con successo.',
    loginNow: 'Accedi Ora',
    backToRegister: 'Torna alla Registrazione',
    resendCode: 'Invia di Nuovo',
    codeResent: 'Il codice di attivazione è stato inviato di nuovo alla tua email',
    invalidCode: 'Codice di attivazione non valido. Controlla e riprova.',
    instructions: 'Abbiamo inviato un codice di attivazione a 6 cifre al tuo indirizzo email. Inseriscilo qui sotto per completare la registrazione.'
  }
};

export default function CompanyOwnerActivate() {
  const { toast } = useToast();
  const { currentLanguage } = useLanguage();
  const t = translations[currentLanguage];
  const [, navigate] = useLocation();

  const [formData, setFormData] = useState({
    email: '',
    activationCode: ''
  });
  const [activationSuccess, setActivationSuccess] = useState(false);

  // Get email from URL params or localStorage if available
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const emailParam = urlParams.get('email');
    if (emailParam) {
      setFormData(prev => ({ ...prev, email: emailParam }));
    }
  }, []);

  const activateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await fetch('/api/company-owner/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Activation failed');
      }

      return response.json();
    },
    onSuccess: () => {
      setActivationSuccess(true);
      toast({
        title: t.successTitle,
        description: t.successMessage,
      });
    },
    onError: (error) => {
      toast({
        title: "Activation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resendCodeMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await fetch('/api/company-owner/resend-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to resend code');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Code Resent",
        description: t.codeResent,
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to Resend",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.email || !formData.activationCode) {
      toast({
        title: "Validation Error",
        description: "Email and activation code are required",
        variant: "destructive",
      });
      return;
    }

    if (formData.activationCode.length !== 6) {
      toast({
        title: "Validation Error",
        description: "Activation code must be 6 digits",
        variant: "destructive",
      });
      return;
    }

    activateMutation.mutate(formData);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleResendCode = () => {
    if (!formData.email) {
      toast({
        title: "Email Required",
        description: "Please enter your email address first",
        variant: "destructive",
      });
      return;
    }
    resendCodeMutation.mutate(formData.email);
  };

  if (activationSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-blue-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md mx-auto border-emerald-200 shadow-lg">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
              <Check className="w-8 h-8 text-emerald-600" />
            </div>
            <CardTitle className="text-2xl text-emerald-700">{t.successTitle}</CardTitle>
            <CardDescription className="text-gray-600">
              {t.successMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              onClick={() => navigate('/login')}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12"
              data-testid="button-login-now"
            >
              {t.loginNow}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-blue-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md mx-auto border-emerald-200 shadow-lg">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
            <Shield className="w-8 h-8 text-emerald-600" />
          </div>
          <CardTitle className="text-2xl text-emerald-700">{t.title}</CardTitle>
          <CardDescription className="text-gray-600">
            {t.subtitle}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Instructions */}
          <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
            <div className="flex items-start space-x-2">
              <Mail className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-blue-800">{t.instructions}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-gray-700 font-medium flex items-center">
                <Mail className="w-4 h-4 mr-2" />
                {t.emailLabel} *
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={t.emailPlaceholder}
                className="h-12 border-emerald-200 focus:border-emerald-400"
                data-testid="input-email"
                required
              />
            </div>

            {/* Activation Code */}
            <div className="space-y-2">
              <Label htmlFor="activationCode" className="text-gray-700 font-medium flex items-center">
                <Shield className="w-4 h-4 mr-2" />
                {t.codeLabel} *
              </Label>
              <Input
                id="activationCode"
                name="activationCode"
                type="text"
                value={formData.activationCode}
                onChange={handleInputChange}
                placeholder={t.codePlaceholder}
                maxLength={6}
                className="h-12 border-emerald-200 focus:border-emerald-400 text-center text-lg tracking-widest"
                data-testid="input-activation-code"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={activateMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12 font-medium"
              data-testid="button-activate"
            >
              {activateMutation.isPending ? t.activating : t.activateButton}
            </Button>
          </form>

          {/* Resend Code */}
          <div className="flex justify-center">
            <Button
              variant="ghost"
              onClick={handleResendCode}
              disabled={resendCodeMutation.isPending || !formData.email}
              className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
              data-testid="button-resend-code"
            >
              {resendCodeMutation.isPending ? "Sending..." : t.resendCode}
            </Button>
          </div>

          <div className="text-center text-sm text-gray-600">
            <Link href="/company-owner/register">
              <Button variant="ghost" className="text-gray-600 hover:text-gray-700 p-0 h-auto">
                <ArrowLeft className="w-4 h-4 mr-1" />
                {t.backToRegister}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}