import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, Mail, Lock, User, AlertCircle, Check, Eye, EyeOff, Sparkles } from 'lucide-react';
import { Link } from 'wouter';

const translations = {
  en: {
    title: 'Company Owner Registration',
    subtitle: 'Register as a company owner to access your certified company data',
    pecEmailLabel: 'PEC Email Address',
    pecEmailPlaceholder: 'company@pec.example.com',
    firstNameLabel: 'First Name',
    firstNamePlaceholder: 'Enter your first name',
    lastNameLabel: 'Last Name', 
    lastNamePlaceholder: 'Enter your last name',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Create a strong password',
    confirmPasswordLabel: 'Confirm Password',
    confirmPasswordPlaceholder: 'Confirm your password',
    registerButton: 'Register Account',
    registering: 'Creating Account...',
    successTitle: 'Account Created Successfully!',
    successMessage: 'Your company owner account is ready. You can now log in with your PEC email and password.',
    requirementsPecCertified: 'Your company must have blockchain certification',
    requirementsPasswordStrong: 'Password must contain uppercase, lowercase, numbers, and special characters',
    requirementsNoOwner: 'Only one owner account per company is allowed',
    backToLogin: 'Back to Login',
    alreadyHaveAccount: 'Already have an account?'
  },
  it: {
    title: 'Registrazione Proprietario Azienda',
    subtitle: 'Registrati come proprietario per accedere ai dati certificati della tua azienda',
    pecEmailLabel: 'Indirizzo Email PEC',
    pecEmailPlaceholder: 'azienda@pec.esempio.com',
    firstNameLabel: 'Nome',
    firstNamePlaceholder: 'Inserisci il tuo nome',
    lastNameLabel: 'Cognome',
    lastNamePlaceholder: 'Inserisci il tuo cognome',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Crea una password sicura',
    confirmPasswordLabel: 'Conferma Password',
    confirmPasswordPlaceholder: 'Conferma la tua password',
    registerButton: 'Registra Account',
    registering: 'Creazione Account...',
    successTitle: 'Account Creato con Successo!',
    successMessage: 'Il tuo account proprietario aziendale è pronto. Puoi ora accedere con la tua email PEC e password.',
    requirementsPecCertified: 'La tua azienda deve avere la certificazione blockchain',
    requirementsPasswordStrong: 'La password deve contenere maiuscole, minuscole, numeri e caratteri speciali',
    requirementsNoOwner: 'È consentito solo un account proprietario per azienda',
    backToLogin: 'Torna al Login',
    alreadyHaveAccount: 'Hai già un account?'
  }
};

export default function CompanyOwnerRegister() {
  const { toast } = useToast();
  const { currentLanguage } = useLanguage();
  const t = translations[currentLanguage];

  const [formData, setFormData] = useState({
    pecEmail: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: ''
  });
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const registerMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await fetch('/api/company-owner/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Registration failed');
      }

      return response.json();
    },
    onSuccess: () => {
      setRegistrationSuccess(true);
      toast({
        title: t.successTitle,
        description: t.successMessage,
      });
    },
    onError: (error) => {
      toast({
        title: "Registration Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Basic validation
    if (!formData.pecEmail || !formData.password || !formData.confirmPassword || 
        !formData.firstName || !formData.lastName) {
      toast({
        title: "Validation Error",
        description: "All fields are required",
        variant: "destructive",
      });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast({
        title: "Validation Error", 
        description: "Passwords do not match",
        variant: "destructive",
      });
      return;
    }

    registerMutation.mutate(formData);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Password strength calculator
  const calculatePasswordStrength = (password: string): { score: number; label: string; color: string } => {
    if (!password) return { score: 0, label: '', color: '' };
    
    let score = 0;
    if (password.length >= 8) score += 20;
    if (password.length >= 12) score += 10;
    if (/[a-z]/.test(password)) score += 20;
    if (/[A-Z]/.test(password)) score += 20;
    if (/[0-9]/.test(password)) score += 15;
    if (/[^a-zA-Z0-9]/.test(password)) score += 15;
    
    if (score < 40) return { score, label: currentLanguage === 'it' ? 'Debole' : 'Weak', color: 'bg-red-500' };
    if (score < 70) return { score, label: currentLanguage === 'it' ? 'Medio' : 'Medium', color: 'bg-amber-500' };
    return { score, label: currentLanguage === 'it' ? 'Forte' : 'Strong', color: 'bg-emerald-500' };
  };

  // Secure password generator using crypto.getRandomValues
  const generateSecurePassword = () => {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const special = '!@#$%^&*()_+-=[]{}|;:,.<>?';
    const all = lowercase + uppercase + numbers + special;
    
    // Helper to get cryptographically secure random index
    const getSecureRandomIndex = (max: number) => {
      const array = new Uint32Array(1);
      window.crypto.getRandomValues(array);
      return array[0] % max;
    };
    
    let password = '';
    // Ensure at least one of each type
    password += lowercase[getSecureRandomIndex(lowercase.length)];
    password += uppercase[getSecureRandomIndex(uppercase.length)];
    password += numbers[getSecureRandomIndex(numbers.length)];
    password += special[getSecureRandomIndex(special.length)];
    
    // Fill remaining characters
    for (let i = password.length; i < 16; i++) {
      password += all[getSecureRandomIndex(all.length)];
    }
    
    // Fisher-Yates shuffle for secure randomization
    const chars = password.split('');
    for (let i = chars.length - 1; i > 0; i--) {
      const j = getSecureRandomIndex(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    password = chars.join('');
    
    setFormData(prev => ({
      ...prev,
      password,
      confirmPassword: password
    }));
    
    toast({
      title: currentLanguage === 'it' ? 'Password Generata!' : 'Password Generated!',
      description: currentLanguage === 'it' ? 'Password sicura di 16 caratteri generata' : 'Secure 16-character password generated',
    });
  };

  const passwordStrength = calculatePasswordStrength(formData.password);

  if (registrationSuccess) {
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
            <Link href="/login">
              <Button 
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12"
                data-testid="button-back-to-login"
              >
                {t.backToLogin}
              </Button>
            </Link>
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
            <Building2 className="w-8 h-8 text-emerald-600" />
          </div>
          <CardTitle className="text-2xl text-emerald-700">{t.title}</CardTitle>
          <CardDescription className="text-gray-600">
            {t.subtitle}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Requirements Info */}
          <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded-r-lg">
            <div className="flex items-start space-x-2">
              <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="space-y-2 text-sm">
                <p className="font-medium text-blue-800">Requirements:</p>
                <ul className="space-y-1 text-blue-700">
                  <li>• {t.requirementsPecCertified}</li>
                  <li>• {t.requirementsPasswordStrong}</li>
                  <li>• {t.requirementsNoOwner}</li>
                </ul>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* PEC Email */}
            <div className="space-y-2">
              <Label htmlFor="pecEmail" className="text-gray-700 font-medium flex items-center">
                <Mail className="w-4 h-4 mr-2" />
                {t.pecEmailLabel} *
              </Label>
              <Input
                id="pecEmail"
                name="pecEmail"
                type="email"
                value={formData.pecEmail}
                onChange={handleInputChange}
                placeholder={t.pecEmailPlaceholder}
                className="h-12 border-emerald-200 focus:border-emerald-400"
                autoComplete="off"
                data-testid="input-pec-email"
                required
              />
            </div>

            {/* First Name */}
            <div className="space-y-2">
              <Label htmlFor="firstName" className="text-gray-700 font-medium flex items-center">
                <User className="w-4 h-4 mr-2" />
                {t.firstNameLabel} *
              </Label>
              <Input
                id="firstName"
                name="firstName"
                type="text"
                value={formData.firstName}
                onChange={handleInputChange}
                placeholder={t.firstNamePlaceholder}
                className="h-12 border-emerald-200 focus:border-emerald-400"
                autoComplete="off"
                data-testid="input-first-name"
                required
              />
            </div>

            {/* Last Name */}
            <div className="space-y-2">
              <Label htmlFor="lastName" className="text-gray-700 font-medium flex items-center">
                <User className="w-4 h-4 mr-2" />
                {t.lastNameLabel} *
              </Label>
              <Input
                id="lastName"
                name="lastName"
                type="text"
                value={formData.lastName}
                onChange={handleInputChange}
                placeholder={t.lastNamePlaceholder}
                className="h-12 border-emerald-200 focus:border-emerald-400"
                autoComplete="off"
                data-testid="input-last-name"
                required
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-gray-700 font-medium flex items-center">
                  <Lock className="w-4 h-4 mr-2" />
                  {t.passwordLabel} *
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={generateSecurePassword}
                  className="h-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                  data-testid="button-generate-password"
                >
                  <Sparkles className="w-4 h-4 mr-1" />
                  {currentLanguage === 'it' ? 'Genera' : 'Generate'}
                </Button>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder={t.passwordPlaceholder}
                  className="h-12 border-emerald-200 focus:border-emerald-400 pr-10"
                  autoComplete="new-password"
                  data-testid="input-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  data-testid="button-toggle-password-visibility"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {/* Password Requirements Checklist */}
              <div className="space-y-2 pt-1">
                <p className="text-xs font-medium text-gray-600">
                  {currentLanguage === 'it' ? 'Requisiti password:' : 'Password requirements:'}
                </p>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <div className={`flex items-center gap-1.5 ${formData.password.length >= 12 ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {formData.password.length >= 12 ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 rounded-full border border-gray-300" />}
                    {currentLanguage === 'it' ? 'Min. 12 caratteri' : 'Min. 12 characters'}
                  </div>
                  <div className={`flex items-center gap-1.5 ${/[A-Z]/.test(formData.password) ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {/[A-Z]/.test(formData.password) ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 rounded-full border border-gray-300" />}
                    {currentLanguage === 'it' ? 'Maiuscola (A-Z)' : 'Uppercase (A-Z)'}
                  </div>
                  <div className={`flex items-center gap-1.5 ${/[a-z]/.test(formData.password) ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {/[a-z]/.test(formData.password) ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 rounded-full border border-gray-300" />}
                    {currentLanguage === 'it' ? 'Minuscola (a-z)' : 'Lowercase (a-z)'}
                  </div>
                  <div className={`flex items-center gap-1.5 ${/[0-9]/.test(formData.password) ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {/[0-9]/.test(formData.password) ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 rounded-full border border-gray-300" />}
                    {currentLanguage === 'it' ? 'Numero (0-9)' : 'Number (0-9)'}
                  </div>
                  <div className={`flex items-center gap-1.5 col-span-2 ${/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {/[!@#$%^&*(),.?":{}|<>]/.test(formData.password) ? <Check className="w-3 h-3" /> : <span className="w-3 h-3 rounded-full border border-gray-300" />}
                    {currentLanguage === 'it' ? 'Carattere speciale (!@#$%...)' : 'Special character (!@#$%...)'}
                  </div>
                </div>
                {/* Password Strength Bar */}
                {formData.password && (
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-600">
                        {currentLanguage === 'it' ? 'Forza:' : 'Strength:'}
                      </span>
                      <span className={`font-medium ${passwordStrength.score < 40 ? 'text-red-600' : passwordStrength.score < 70 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden mt-1">
                      <div
                        className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                        style={{ width: `${passwordStrength.score}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-gray-700 font-medium flex items-center">
                <Lock className="w-4 h-4 mr-2" />
                {t.confirmPasswordLabel} *
              </Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  placeholder={t.confirmPasswordPlaceholder}
                  className="h-12 border-emerald-200 focus:border-emerald-400 pr-10"
                  autoComplete="new-password"
                  data-testid="input-confirm-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  data-testid="button-toggle-confirm-password-visibility"
                >
                  {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={registerMutation.isPending}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12 font-medium"
              data-testid="button-register"
            >
              {registerMutation.isPending ? t.registering : t.registerButton}
            </Button>
          </form>

          <div className="text-center text-sm text-gray-600">
            {t.alreadyHaveAccount}{' '}
            <Link href="/login">
              <span className="text-emerald-600 hover:text-emerald-700 font-medium cursor-pointer">
                {t.backToLogin}
              </span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}