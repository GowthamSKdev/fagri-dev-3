import { useState, useRef, memo, useMemo, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { Layout } from '@/components/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useQuery, useMutation } from '@tanstack/react-query';
import QRCodeLib from 'qrcode';
import { 
  User, 
  Mail, 
  Shield, 
  Upload,
  Key,
  Settings,
  CheckCircle,
  Clock,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  Check,
  Smartphone,
  QrCode,
  Copy,
  ShieldCheck,
  ShieldOff,
  Lock
} from 'lucide-react';

// Certification roles use isolated 2FA system
const CERTIFICATION_ROLES = ['certification_director', 'certification_manager', 'certification_inspector'];

function MyProfile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t, currentLanguage } = useLanguage();
  
  // Determine which 2FA API path to use based on user role
  const isCertificationAccount = user?.role && CERTIFICATION_ROLES.includes(user.role);
  const twoFABasePath = isCertificationAccount ? '/api/cert/2fa' : '/api/2fa';
  const [isUploading, setIsUploading] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [passwordStrength, setPasswordStrength] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // 2FA States
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [show2FADisable, setShow2FADisable] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verificationCode, setVerificationCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [secretKey, setSecretKey] = useState<string | null>(null);
  
  // Google Authenticator Download QR Code States
  const [showIOSQR, setShowIOSQR] = useState(false);
  const [showAndroidQR, setShowAndroidQR] = useState(false);
  const [iosQRCodeDataUrl, setIosQRCodeDataUrl] = useState<string>('');
  const [androidQRCodeDataUrl, setAndroidQRCodeDataUrl] = useState<string>('');
  
  // 2FA Status Query (uses role-based path with consistent fetch pattern)
  const { data: twoFAStatus, refetch: refetch2FAStatus } = useQuery({
    queryKey: [`${twoFABasePath}/status`],
    enabled: !!user
  });
  
  // Generate QR Codes for App Store Links
  useEffect(() => {
    const generateQRCodes = async () => {
      try {
        const iosUrl = 'https://apps.apple.com/app/google-authenticator/id388497605';
        const androidUrl = 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2';
        
        const iosDataUrl = await QRCodeLib.toDataURL(iosUrl, { width: 200, margin: 2 });
        const androidDataUrl = await QRCodeLib.toDataURL(androidUrl, { width: 200, margin: 2 });
        
        setIosQRCodeDataUrl(iosDataUrl);
        setAndroidQRCodeDataUrl(androidDataUrl);
      } catch (error) {
        console.error('Failed to generate QR codes:', error);
      }
    };
    
    generateQRCodes();
  }, []);

  // Work Statistics Query - Dynamic real data from database
  const { data: workStats, isLoading: workStatsLoading } = useQuery({
    queryKey: ['/api/user-work-statistics'],
    enabled: !!user
  });

  // Profile Completion Calculation: 50% Basic + 50% User Actions
  const profileCompletion = useMemo(() => {
    if (!user) return { percentage: 0, basic: 0, actions: 0 };

    // Basic Profile (50%): firstName, lastName, email
    let basicScore = 0;
    if ((user as any)?.firstName) basicScore += 16.67; // 50% / 3 fields = 16.67% each
    if ((user as any)?.lastName) basicScore += 16.67;
    if (user?.email) basicScore += 16.67;

    // User Actions (50%): Profile Image (16.67%), Password Change (16.67%), 2FA (16.67%)
    let actionsScore = 0;
    if (profileImageUrl || (user as any)?.profileImageUrl) actionsScore += 16.67;
    
    // Password change: we can't track if they changed it, so we assume they have one
    // Since they're logged in, they have a password - give them the points
    actionsScore += 16.67;
    
    // 2FA Setup
    if ((twoFAStatus as any)?.enabled) actionsScore += 16.67;

    const totalPercentage = Math.round(basicScore + actionsScore);
    
    return {
      percentage: totalPercentage,
      basic: Math.round(basicScore),
      actions: Math.round(actionsScore)
    };
  }, [user, profileImageUrl, twoFAStatus]);

  // Initialize profile image from user data
  useEffect(() => {
    if ((user as any)?.profileImageUrl) {
      setProfileImageUrl((user as any).profileImageUrl);
    }
  }, [user]);

  // Query company data for company_owner role
  const { data: ownerCompany } = useQuery({
    queryKey: [`/api/companies/by-owner/${(user as any)?.id}`],
    enabled: !!(user as any)?.id && (user as any)?.role === 'company_owner',
  });

  // Query regional context for certification accounts (manager/inspector)
  const { data: certificationContext } = useQuery<{
    userRole: string;
    regions: string[];
    teamManager: any;
    teamInspectors: any[];
  }>({
    queryKey: ['/api/certification/my-regional-context'],
    enabled: !!user && isCertificationAccount,
  });

  // Query recent login history
  const { data: recentLogins, isLoading: loginsLoading } = useQuery<Array<{
    date: string;
    device: string;
    location: string;
  }>>({
    queryKey: ['/api/auth/recent-logins'],
    enabled: !!(user as any)?.id,
  });

  // Optimized profile data
  const profileData = useMemo(() => {
    // For company owners, use representative data from company
    if ((user as any)?.role === 'company_owner' && ownerCompany) {
      return {
        id: (user as any)?.id || 'owner-001',
        email: user?.email || 'demo@fagri.digital',
        firstName: (ownerCompany as any)?.representativeFirstName || (user as any)?.firstName || 'Marco',
        lastName: (ownerCompany as any)?.representativeLastName || (user as any)?.lastName || 'Rossi',
        gender: (ownerCompany as any)?.representativeGender || 'male',
        role: user?.role || 'company_owner',
        digitalFingerprintId: (user as any)?.digitalFingerprintId || 'FAGRI-DF-2025-08-A7B9C2F1',
        region: (ownerCompany as any)?.representativeRegion || (user as any)?.assignedRegion || '',
        codiceFiscale: (ownerCompany as any)?.representativeCodiceFiscale || 'RSSMRC85M01F205X',
        phoneNumber: (ownerCompany as any)?.representativePhoneNumber || '+39 055 123 4567',
        accountStatus: 'active'
      };
    }
    
    // For certification accounts, use certification_accounts data with regions from manager_region_assignments
    if (isCertificationAccount && certificationContext) {
      const regionsDisplay = certificationContext.regions?.length > 0 
        ? certificationContext.regions.join(', ') 
        : t('noRegionsAssigned');
      return {
        id: (user as any)?.id || 'cert-001',
        email: user?.email || 'demo@fagri.digital',
        firstName: (user as any)?.firstName || '',
        lastName: (user as any)?.lastName || '',
        gender: 'male',
        role: user?.role || 'certification_manager',
        digitalFingerprintId: (user as any)?.digitalFingerprintId || '',
        region: regionsDisplay,
        codiceFiscale: (user as any)?.codiceFiscale || '',
        phoneNumber: (user as any)?.phoneNumber || '',
        accountStatus: 'active'
      };
    }
    
    // For team members, use user data
    return {
      id: (user as any)?.id || 'team-001',
      email: user?.email || 'demo@fagri.digital',
      firstName: (user as any)?.firstName || 'Marco',
      lastName: (user as any)?.lastName || 'Rossi',
      gender: 'male', // Default for team members (not used in display)
      role: user?.role || 'team',
      digitalFingerprintId: (user as any)?.digitalFingerprintId || 'FAGRI-DF-2025-08-A7B9C2F1',
      region: (user as any)?.assignedRegion || '',
      codiceFiscale: (user as any)?.codiceFiscale || 'RSSMRC85M01F205X',
      phoneNumber: (user as any)?.phoneNumber || '+39 055 123 4567',
      accountStatus: 'active'
    };
  }, [user, ownerCompany, isCertificationAccount, certificationContext, t]);

  // Role configuration
  const { roleInfo, RoleIcon } = useMemo(() => {
    const roles = {
      admin: { label: 'Administrator', color: 'bg-red-100 text-red-800', icon: Shield },
      team: { label: 'Team Member', color: 'bg-blue-100 text-blue-800', icon: User },
      certification: { label: 'Certification Specialist', color: 'bg-purple-100 text-purple-800', icon: CheckCircle },
      certification_director: { label: currentLanguage === 'it' ? 'Direttore Certificazione' : 'Certification Director', color: 'bg-indigo-100 text-indigo-800', icon: Shield },
      certification_manager: { label: currentLanguage === 'it' ? 'Manager Regionale' : 'Regional Manager', color: 'bg-emerald-100 text-emerald-800', icon: CheckCircle },
      certification_inspector: { label: currentLanguage === 'it' ? 'Ispettore Certificazione' : 'Certification Inspector', color: 'bg-amber-100 text-amber-800', icon: CheckCircle },
      project: { label: 'Project Manager', color: 'bg-green-100 text-green-800', icon: Settings }
    };
    const info = roles[profileData.role as keyof typeof roles] || roles.team;
    return { roleInfo: info, RoleIcon: info.icon };
  }, [profileData.role, currentLanguage]);

  // Password functions
  const calculatePasswordStrength = (password: string) => {
    let strength = 0;
    
    // ENTERPRISE SECURITY STANDARDS für CO2 Certification Platform
    
    // Länge Requirements (strenger)
    if (password.length >= 12) strength += 30;
    else if (password.length >= 10) strength += 20;
    else if (password.length >= 8) strength += 10;
    else return 0; // Unter 8 Zeichen = nicht akzeptabel
    
    // Character Diversity (obligatorisch)
    if (password.match(/[a-z]+/)) strength += 15;
    if (password.match(/[A-Z]+/)) strength += 15;
    if (password.match(/[0-9]+/)) strength += 15;
    if (password.match(/[!@#$%^&*(),.?":{}|<>]+/)) strength += 20;
    
    // Enterprise Security Checks
    const commonPatterns = [
      /^(?=.*fagri).*$/i,  // Kein "Fagri" im Passwort
      /^(?=.*alpha).*$/i,  // Kein "Alpha" im Passwort  
      /^(?=.*g8).*$/i,     // Kein "g8" im Passwort
      /1234|4321|0000|1111/,  // Keine sequenziellen Zahlen
      /abcd|qwer|asdf/i,   // Keine Keyboard Patterns
      /password|passwort/i // Kein "password" Wort
    ];
    
    // Abzug für unsichere Patterns
    for (const pattern of commonPatterns) {
      if (pattern.test(password)) {
        strength -= 30; // Große Abzüge für gefährliche Patterns
      }
    }
    
    // Bonus für komplexe Patterns
    if (password.length >= 14 && 
        password.match(/[a-z]/) && 
        password.match(/[A-Z]/) && 
        password.match(/[0-9]/) && 
        password.match(/[!@#$%^&*(),.?":{}|<>]/)) {
      strength += 5; // Bonus für vollständige Compliance
    }
    
    return Math.max(0, Math.min(strength, 100));
  };

  const generatePassword = () => {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const special = '!@#$%^&*';
    const allChars = lowercase + uppercase + numbers + special;
    
    // Garantiere mindestens 2 von jedem Typ für maximale Stärke
    let password = '';
    password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
    password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
    password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
    password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
    password += numbers.charAt(Math.floor(Math.random() * numbers.length));
    password += numbers.charAt(Math.floor(Math.random() * numbers.length));
    password += special.charAt(Math.floor(Math.random() * special.length));
    password += special.charAt(Math.floor(Math.random() * special.length));
    
    // Fülle auf 16 Zeichen auf
    for (let i = password.length; i < 16; i++) {
      password += allChars.charAt(Math.floor(Math.random() * allChars.length));
    }
    
    // Shuffle das Passwort für Zufälligkeit
    password = password.split('').sort(() => Math.random() - 0.5).join('');
    
    setPasswordForm(prev => ({ ...prev, newPassword: password, confirmPassword: password }));
    setPasswordStrength(calculatePasswordStrength(password));
  };

  const handlePasswordChange = async () => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please ensure both passwords match",
        variant: "destructive",
      });
      return;
    }

    if (passwordStrength < 85) {
      toast({
        title: "Enterprise Security Required",
        description: "Password must meet enterprise security standards (min. 85/100). Avoid company names and common patterns.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await fetch('/api/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Password change failed');
      }

      toast({
        title: "Password Changed",
        description: "Your password has been successfully updated",
      });
      setShowPasswordModal(false);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordStrength(0);
    } catch (error) {
      toast({
        title: "Update Failed",
        description: error instanceof Error ? error.message : "Failed to update password. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handlePhotoUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid File Type",
        description: "Please select an image file",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please select an image smaller than 5MB",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', 'profile-image');

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const result = await response.json();
      const imageUrl = result.url;
      setProfileImageUrl(imageUrl);
      
      // Invalidate user query to update navigation avatar
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      
      toast({
        title: "Photo Updated", 
        description: "Your profile photo has been successfully updated",
      });
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: "Failed to upload photo. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Profile Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Profile Completion Card */}
            <Card className="border-l-4 border-l-green-500 bg-gradient-to-r from-green-50 to-white">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{t('profileCompletion')}</h3>
                    <p className="text-sm text-gray-600">{t('completeYourProfileToUnlockAllFeatures')}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-green-600">{profileCompletion.percentage}%</div>
                    <div className="text-xs text-gray-500">Completo</div>
                  </div>
                </div>
                
                <Progress value={profileCompletion.percentage} className="h-3 mb-4" />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-blue-600" />
                      <span className="font-medium">{t('basicInfo')}: {profileCompletion.basic}%</span>
                    </div>
                    <div className="pl-6 space-y-1 text-gray-600">
                      <div className="flex items-center gap-1">
                        {user?.firstName ? <CheckCircle className="w-3 h-3 text-green-500" /> : <Clock className="w-3 h-3 text-gray-400" />}
                        <span>Nome</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {user?.lastName ? <CheckCircle className="w-3 h-3 text-green-500" /> : <Clock className="w-3 h-3 text-gray-400" />}
                        <span>Cognome</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {user?.email ? <CheckCircle className="w-3 h-3 text-green-500" /> : <Clock className="w-3 h-3 text-gray-400" />}
                        <span>Email</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-purple-600" />
                      <span className="font-medium">{t('userActions')}: {profileCompletion.actions}%</span>
                    </div>
                    <div className="pl-6 space-y-1 text-gray-600">
                      <div className="flex items-center gap-1">
                        {(profileImageUrl || user?.profileImageUrl) ? <CheckCircle className="w-3 h-3 text-green-500" /> : <Clock className="w-3 h-3 text-gray-400" />}
                        <span>{t('profilePhoto')}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-green-500" />
                        <span>Password</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {twoFAStatus?.enabled ? <CheckCircle className="w-3 h-3 text-green-500" /> : <Clock className="w-3 h-3 text-gray-400" />}
                        <span>{t('twoFactorAuth')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-gray-900 text-2xl">{t('myProfile')}</CardTitle>
                <p className="text-gray-600">{t('teamMemberAccountManagement')}</p>
              </CardHeader>
              <CardContent>
                {/* Profile Header */}
                <div className="flex items-center gap-6 mb-8">
                  <div className="relative">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                      {profileImageUrl ? (
                        <img 
                          src={profileImageUrl} 
                          alt="Profile" 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-12 h-12 text-white" />
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={handlePhotoUpload}
                      disabled={isUploading}
                      className="absolute bottom-0 right-0 rounded-full w-8 h-8 bg-blue-600 hover:bg-blue-700 border-2 border-white"
                    >
                      {isUploading ? (
                        <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white"></div>
                      ) : (
                        <Upload className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold text-gray-900">
                      {(() => {
                        // Show title (Herr/Frau) for company owners
                        if ((user as any)?.role === 'company_owner' && profileData.gender) {
                          const title = profileData.gender === 'female' 
                            ? (currentLanguage === 'it' ? 'Sig.ra' : 'Mrs./Ms.')
                            : (currentLanguage === 'it' ? 'Sig.' : 'Mr.');
                          return `${title} ${profileData.firstName} ${profileData.lastName}`;
                        }
                        // Team members: no title
                        return `${profileData.firstName} ${profileData.lastName}`;
                      })()}
                    </h3>
                    <p className="text-gray-600 flex items-center gap-2 mt-1">
                      <Mail className="w-4 h-4" />
                      {profileData.email}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <RoleIcon className="w-4 h-4" />
                      <Badge className={roleInfo.color}>{roleInfo.label}</Badge>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Contact & ID Information */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-3">{t('contactInformation')}</h4>
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm text-gray-500">{t('emailAccount')}</label>
                        <p className="font-medium text-gray-900">{profileData.email}</p>
                      </div>
                      <div>
                        <label className="text-sm text-gray-500">{t('phone')}</label>
                        <p className="font-medium text-gray-900">{profileData.phoneNumber}</p>
                      </div>
                      <div>
                        <label className="text-sm text-gray-500">{t('region')}</label>
                        <p className="font-medium text-gray-900">{profileData.region}</p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-medium text-gray-900 mb-3">{t('securityAndId')}</h4>
                    <div className="space-y-3">
                      <div>
                        <label className="text-sm text-gray-500">{t('codiceFiscale')}</label>
                        <p className="font-medium text-gray-900 font-mono text-sm">{profileData.codiceFiscale}</p>
                      </div>
                      <div>
                        <label className="text-sm text-gray-500 flex items-center gap-2">
                          <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
                          {t('digitalFingerprint')}
                        </label>
                        <div className="bg-gradient-to-r from-blue-50 to-purple-50 border-2 border-blue-200 rounded-lg p-3 mt-1">
                          <p className="font-bold text-blue-800 font-mono text-sm flex items-center gap-2">
                            <Lock className="w-4 h-4 text-blue-600" />
                            {profileData.digitalFingerprintId}
                          </p>
                          <p className="text-xs text-blue-600 mt-1 italic">
                            {currentLanguage === 'it' ? 'ID Sicuro per Blockchain & Audit' : 'Secure ID for Blockchain & Audit'}
                          </p>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm text-gray-500 flex items-center gap-2">
                          <Key className="w-4 h-4 text-orange-500" />
                          {t('password')}
                        </label>
                        <div className="bg-gradient-to-r from-orange-50 to-red-50 border-2 border-orange-200 rounded-lg p-3 mt-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <p className="font-mono text-gray-400 text-lg tracking-wider">••••••••</p>
                              <div className="text-xs text-orange-600">
                                <p className="font-medium">{currentLanguage === 'it' ? 'Password Protetta' : 'Protected Password'}</p>
                                <p className="italic">{currentLanguage === 'it' ? 'Clicca per modificare' : 'Click to change'}</p>
                              </div>
                            </div>
                            <Button 
                              size="sm" 
                              variant="default"
                              onClick={() => setShowPasswordModal(true)}
                              className="bg-orange-600 hover:bg-orange-700 text-white font-medium flex items-center gap-2"
                            >
                              <Settings className="w-4 h-4" />
                              {t('changePassword')}
                            </Button>
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm text-gray-500">{t('accountStatus')}</label>
                        <div className="flex items-center gap-2 mt-1">
                          <CheckCircle className="w-4 h-4 text-green-500" />
                          <span className="text-green-600 font-medium capitalize">{profileData.accountStatus}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Google Authenticator Download Card */}
            <Card className="border-0 shadow-lg mt-8 border-l-4 border-l-blue-500">
              <CardHeader>
                <CardTitle className="text-gray-900 flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-blue-600" />
                  {currentLanguage === 'it' 
                    ? 'Installa Google Authenticator' 
                    : 'Install Google Authenticator'}
                </CardTitle>
                <p className="text-gray-600">
                  {currentLanguage === 'it'
                    ? 'Scansiona il QR-Code con la fotocamera del tuo smartphone per installare l\'app'
                    : 'Scan the QR code with your smartphone camera to install the app'}
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* iOS / iPhone */}
                  <div className="p-6 rounded-lg border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-white">
                    <div className="text-center space-y-4">
                      <div className="flex items-center justify-center gap-2 mb-4">
                        <Smartphone className="w-5 h-5 text-blue-600" />
                        <h3 className="font-semibold text-lg text-gray-900">
                          {currentLanguage === 'it' ? 'Per iPhone (iOS)' : 'For iPhones (iOS)'}
                        </h3>
                      </div>
                      
                      <p className="text-sm text-gray-600">
                        {currentLanguage === 'it'
                          ? 'Punta la fotocamera del tuo iPhone sul QR code per aprire l\'app direttamente nell\'App Store.'
                          : 'Point your iPhone camera at the QR code to open the app directly in the App Store.'}
                      </p>
                      
                      <div className="flex justify-center my-6">
                        <img 
                          src="/attached_assets/image_1760048994124.png"
                          alt="Google Authenticator auf iPhone - Scan QR-Code zum Installieren"
                          className="w-full max-w-md rounded-lg shadow-xl border-2 border-blue-200 hover:scale-105 transition-transform"
                        />
                      </div>
                      
                      <div className="flex justify-center pt-4">
                        <Button 
                          onClick={() => setShowIOSQR(true)}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-6"
                        >
                          <QrCode className="w-4 h-4 mr-2" />
                          {currentLanguage === 'it' ? 'Mostra QR-Code' : 'Show QR Code'}
                        </Button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Android */}
                  <div className="p-6 rounded-lg border-2 border-green-200 bg-gradient-to-br from-green-50 to-white">
                    <div className="text-center space-y-4">
                      <div className="flex items-center justify-center gap-2 mb-4">
                        <Smartphone className="w-5 h-5 text-green-600" />
                        <h3 className="font-semibold text-lg text-gray-900">
                          {currentLanguage === 'it' ? 'Per Android' : 'For Android Phones'}
                        </h3>
                      </div>
                      
                      <p className="text-sm text-gray-600">
                        {currentLanguage === 'it'
                          ? 'Punta la fotocamera del tuo smartphone sul QR code per aprire l\'app direttamente nel Google Play Store.'
                          : 'Point your smartphone camera at the QR code to open the app directly in the Google Play Store.'}
                      </p>
                      
                      <div className="flex justify-center my-6">
                        <img 
                          src="/attached_assets/image_1760049009612.png"
                          alt="Google Authenticator auf Android - Scan QR-Code zum Installieren"
                          className="w-full max-w-md rounded-lg shadow-xl border-2 border-green-200 hover:scale-105 transition-transform"
                        />
                      </div>
                      
                      <div className="flex justify-center pt-4">
                        <Button 
                          onClick={() => setShowAndroidQR(true)}
                          className="bg-green-600 hover:bg-green-700 text-white px-6"
                        >
                          <QrCode className="w-4 h-4 mr-2" />
                          {currentLanguage === 'it' ? 'Mostra QR-Code' : 'Show QR Code'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>
                      {currentLanguage === 'it'
                        ? 'Dopo l\'installazione, torna qui per attivare l\'autenticazione a due fattori (2FA) nella sezione qui sotto.'
                        : 'After installation, return here to enable two-factor authentication (2FA) in the section below.'}
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>
            
            {/* 2FA Security Card */}
            <Card className="border-0 shadow-lg mt-8">
              <CardHeader>
                <CardTitle className="text-gray-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-green-600" />
                  {t('twoFactorAuthentication')}
                </CardTitle>
                <p className="text-gray-600">{t('secureYourAccountWithGoogleAuthenticator')}</p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* 2FA Status */}
                  <div className="p-4 rounded-lg border bg-white">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {twoFAStatus?.enabled ? (
                            <>
                              <ShieldCheck className="w-5 h-5 text-green-600" />
                              <span className="font-medium text-green-600">{t('2faEnabled')}</span>
                            </>
                          ) : (
                            <>
                              <ShieldOff className="w-5 h-5 text-orange-500" />
                              <span className="font-medium text-orange-600">{t('2faNotConfigured')}</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">
                          {twoFAStatus?.enabled 
                            ? t('yourAccountIsProtectedWith2fa') 
                            : t('enable2faForExtraSecurity')}
                        </p>
                      </div>
                      {twoFAStatus?.enabled ? (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setShow2FADisable(true)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          {t('disable2fa')}
                        </Button>
                      ) : (
                        <Button 
                          variant="default" 
                          size="sm"
                          onClick={() => setShow2FASetup(true)}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <Smartphone className="w-4 h-4 mr-2" />
                          {t('enable2fa')}
                        </Button>
                      )}
                    </div>
                  </div>
                  
                  {/* 2FA Information */}
                  <div className="space-y-3">
                    <h4 className="font-medium text-gray-900">{t('whatIs2fa')}</h4>
                    <div className="space-y-2 text-sm text-gray-600">
                      <p className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span>{t('addsExtraSecurityLayer')}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span>{t('requiredForSigningContracts')}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span>{t('worksWithGoogleAuthenticator')}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span>{t('protectsAgainstUnauthorizedAccess')}</span>
                      </p>
                    </div>
                  </div>
                  
                  {/* Warning for non-2FA users */}
                  {!twoFAStatus?.enabled && (
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-orange-600 mt-0.5 flex-shrink-0" />
                        <div className="text-sm">
                          <p className="font-medium text-orange-800">{t('limitedAccountFunctionality')}</p>
                          <p className="text-orange-700">{t('without2faYouCannot')}</p>
                          <ul className="mt-1 ml-4 list-disc text-orange-600">
                            <li>{t('signDigitalContracts')}</li>
                            <li>{t('actAsWitnessForDocuments')}</li>
                            <li>{t('approveCriticalTransactions')}</li>
                            <li>{t('accessSensitiveCompanyData')}</li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar - Account Overview */}
          <div>
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-gray-900">{t('accountOverview')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center p-4 bg-green-50 border border-green-200 rounded-lg">
                  <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                  <p className="font-medium text-green-800">{t('profileComplete')}</p>
                  <p className="text-sm text-green-600">{t('allRequiredInformationVerified')}</p>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">{t('profileCompletion')}</span>
                    <span className="text-sm font-medium text-green-600">{profileCompletion.percentage}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full transition-all duration-300" 
                      style={{ width: `${profileCompletion.percentage}%` }}
                    ></div>
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200">
                  <h4 className="font-medium text-gray-900 mb-3">
                    {currentLanguage === 'it' ? 'Ultimi Accessi' : 'Recent Logins'}
                  </h4>
                  <div className="space-y-3">
                    {loginsLoading ? (
                      <div className="text-center text-gray-500 text-sm py-4">
                        {currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}
                      </div>
                    ) : recentLogins && recentLogins.length > 0 ? (
                      recentLogins.map((login, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs border-b border-gray-100 pb-2 last:border-0">
                          <div>
                            <p className="font-medium text-gray-700">{login.device}</p>
                            <p className="text-gray-500">{login.location}</p>
                          </div>
                          <div className="text-right text-gray-500">
                            <p>{new Date(login.date).toLocaleDateString('it-IT')}</p>
                            <p>{new Date(login.date).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-gray-500 text-sm py-4">
                        {currentLanguage === 'it' 
                          ? 'Nessun accesso recente registrato' 
                          : 'No recent logins recorded'}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Password Change Modal - Premium Design */}
      <Dialog open={showPasswordModal} onOpenChange={setShowPasswordModal}>
        <DialogContent className="sm:max-w-[480px] p-0 overflow-hidden">
          {/* Blue Header Section */}
          <div className="bg-gradient-to-r from-blue-50 to-blue-100 px-6 py-5 border-b border-blue-200">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-blue-100 border-2 border-blue-200 flex items-center justify-center">
                <Key className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-blue-900">
                  {currentLanguage === 'it' ? 'Cambia Password' : 'Change Password'}
                </h2>
                <p className="text-sm text-blue-700">
                  {currentLanguage === 'it' ? 'Aggiorna le tue credenziali di sicurezza' : 'Update your security credentials'}
                </p>
              </div>
            </div>
          </div>
          
          <div className="p-6 space-y-5">
            {/* Current Password Box */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <Label htmlFor="currentPassword" className="text-sm font-medium text-gray-700 mb-2 block">
                {currentLanguage === 'it' ? 'Password Attuale' : 'Current Password'}
              </Label>
              <div className="relative">
                <Input
                  id="currentPassword"
                  type={showPasswords.current ? "text" : "password"}
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                  placeholder={currentLanguage === 'it' ? 'Inserisci la password attuale' : 'Enter your current password'}
                  className="pr-10 bg-white border-blue-200 focus:border-blue-400 focus:ring-blue-400"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                  onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                >
                  {showPasswords.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            {/* New Password Box */}
            <div className="bg-blue-50/50 rounded-lg p-4 border border-blue-100">
              <div className="flex justify-between items-center mb-2">
                <Label htmlFor="newPassword" className="text-sm font-medium text-gray-700">
                  {currentLanguage === 'it' ? 'Nuova Password' : 'New Password'}
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generatePassword}
                  className="h-7 px-3 text-xs border-blue-300 text-blue-700 hover:bg-blue-100"
                >
                  <RefreshCw className="w-3 h-3 mr-1" />
                  {currentLanguage === 'it' ? 'Genera' : 'Generate'}
                </Button>
              </div>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPasswords.new ? "text" : "password"}
                  value={passwordForm.newPassword}
                  onChange={(e) => {
                    const value = e.target.value;
                    setPasswordForm(prev => ({ ...prev, newPassword: value }));
                    setPasswordStrength(calculatePasswordStrength(value));
                  }}
                  placeholder={currentLanguage === 'it' ? 'Inserisci la nuova password' : 'Enter your new password'}
                  className="pr-10 bg-white border-blue-200 focus:border-blue-400 focus:ring-blue-400"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                  onClick={() => setShowPasswords(prev => ({ ...prev, new: !prev.new }))}
                >
                  {showPasswords.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>

              {/* Password Strength Indicator */}
              {passwordForm.newPassword && (
                <div className="mt-3 p-3 bg-white rounded-md border border-gray-200">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Sicurezza Password' : 'Password Strength'}</span>
                    <span className={`font-medium ${
                      passwordStrength < 50 ? 'text-red-600' : 
                      passwordStrength < 75 ? 'text-yellow-600' : 
                      'text-green-600'
                    }`}>
                      {passwordStrength < 50 ? (currentLanguage === 'it' ? 'Debole' : 'Weak') : 
                       passwordStrength < 75 ? (currentLanguage === 'it' ? 'Buona' : 'Good') : 
                       (currentLanguage === 'it' ? 'Forte' : 'Strong')}
                    </span>
                  </div>
                  <Progress 
                    value={passwordStrength} 
                    className={`h-2 ${
                      passwordStrength < 50 ? '[&>div]:bg-red-500' : 
                      passwordStrength < 75 ? '[&>div]:bg-yellow-500' : 
                      '[&>div]:bg-green-500'
                    }`}
                  />
                </div>
              )}
            </div>

            {/* Confirm Password Box */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <Label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700 mb-2 block">
                {currentLanguage === 'it' ? 'Conferma Nuova Password' : 'Confirm New Password'}
              </Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showPasswords.confirm ? "text" : "password"}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  placeholder={currentLanguage === 'it' ? 'Conferma la nuova password' : 'Confirm your new password'}
                  className="pr-10 bg-white border-blue-200 focus:border-blue-400 focus:ring-blue-400"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent text-gray-500"
                  onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                >
                  {showPasswords.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </Button>
              </div>
              
              {/* Password Match Indicator */}
              {passwordForm.confirmPassword && (
                <div className={`flex items-center gap-2 text-xs mt-2 ${
                  passwordForm.newPassword === passwordForm.confirmPassword ? 'text-green-600' : 'text-red-600'
                }`}>
                  {passwordForm.newPassword === passwordForm.confirmPassword ? 
                    <><Check className="w-3 h-3" /> {currentLanguage === 'it' ? 'Le password corrispondono' : 'Passwords match'}</> : 
                    <><AlertCircle className="w-3 h-3" /> {currentLanguage === 'it' ? 'Le password non corrispondono' : 'Passwords don\'t match'}</>
                  }
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-2 border-t border-gray-200">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setShowPasswordModal(false)}
                className="flex-1 border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
              </Button>
              <Button 
                onClick={handlePasswordChange}
                disabled={
                  !passwordForm.currentPassword || 
                  !passwordForm.newPassword || 
                  !passwordForm.confirmPassword ||
                  passwordForm.newPassword !== passwordForm.confirmPassword ||
                  passwordStrength < 75
                }
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Key className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Aggiorna Password' : 'Update Password'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 2FA Setup Dialog */}
      <Dialog open={show2FASetup} onOpenChange={setShow2FASetup}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-green-600" />
              {t('enableTwoFactorAuthentication')}
            </DialogTitle>
            <DialogDescription>
              {t('scanQrCodeWithGoogleAuthenticator')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {!qrCode ? (
              <div className="flex justify-center">
                <Button 
                  onClick={async () => {
                    try {
                      const data = await apiRequest('POST', `${twoFABasePath}/setup`);
                      setQrCode(data.qrCode);
                      setBackupCodes(data.backupCodes);
                      setSecretKey(data.manualEntryKey);
                    } catch (error) {
                      toast({
                        title: "Setup Failed",
                        description: "Failed to initialize 2FA setup",
                        variant: "destructive"
                      });
                    }
                  }}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <QrCode className="w-4 h-4 mr-2" />
                  {t('generateQrCode')}
                </Button>
              </div>
            ) : (
              <>
                {/* QR Code Display */}
                <div className="bg-white p-4 rounded-lg border">
                  <img src={qrCode} alt="2FA QR Code" className="mx-auto" />
                </div>
                
                {/* Manual Entry Key */}
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">{t('manualEntryKey')}</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs font-mono bg-white px-2 py-1 rounded border flex-1 break-all">
                      {secretKey}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(secretKey || '');
                        toast({ title: "Copied!", description: "Secret key copied to clipboard" });
                      }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
                
                {/* Backup Codes */}
                {backupCodes.length > 0 && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex justify-between items-center mb-2">
                      <p className="text-sm font-medium text-yellow-800">{t('backupCodes')}</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowBackupCodes(!showBackupCodes)}
                      >
                        {showBackupCodes ? t('hide') : t('show')}
                      </Button>
                    </div>
                    {showBackupCodes && (
                      <>
                        <p className="text-xs text-yellow-700 mb-2">
                          {t('saveTheseCodesWarning')}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {backupCodes.map((code, i) => (
                            <code key={i} className="text-xs font-mono bg-white px-2 py-1 rounded">
                              {code}
                            </code>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
                
                {/* Verification */}
                <div className="space-y-2">
                  <Label>{t('enterVerificationCodeFromApp')}</Label>
                  <Input
                    placeholder="000000"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="text-center text-lg font-mono"
                  />
                </div>
                
                {/* Actions */}
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setShow2FASetup(false);
                      setQrCode(null);
                      setBackupCodes([]);
                      setVerificationCode('');
                      setSecretKey(null);
                    }}
                    className="flex-1"
                  >
                    {t('cancel')}
                  </Button>
                  <Button 
                    onClick={async () => {
                      try {
                        await apiRequest('POST', `${twoFABasePath}/enable`, { token: verificationCode });
                        toast({
                          title: currentLanguage === 'it' ? "2FA Attivato!" : "2FA Enabled!",
                          description: currentLanguage === 'it' 
                            ? "Il tuo account è ora protetto con l'autenticazione a due fattori"
                            : "Your account is now protected with two-factor authentication"
                        });
                        setShow2FASetup(false);
                        setQrCode(null);
                        setBackupCodes([]);
                        setVerificationCode('');
                        refetch2FAStatus();
                      } catch (error) {
                        toast({
                          title: currentLanguage === 'it' ? "Verifica Fallita" : "Verification Failed",
                          description: currentLanguage === 'it' 
                            ? "Codice non valido. Riprova."
                            : "Invalid code. Please try again.",
                          variant: "destructive"
                        });
                      }
                    }}
                    disabled={verificationCode.length !== 6}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                  >
                    {t('verifyAndEnable')}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 2FA Disable Dialog */}
      <Dialog open={show2FADisable} onOpenChange={setShow2FADisable}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <ShieldOff className="w-5 h-5" />
              {t('disableTwoFactorAuthentication')}
            </DialogTitle>
            <DialogDescription>
              {t('removeExtraSecurityLayer')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">
                <strong>{t('warning')}:</strong> {t('disabling2faWillPrevent')}
              </p>
              <ul className="mt-1 ml-4 list-disc text-sm text-red-700">
                <li>{t('signingDigitalContracts')}</li>
                <li>{t('actingAsWitnessForDocuments')}</li>
                <li>{t('accessingCriticalFeatures')}</li>
              </ul>
            </div>
            
            <div className="space-y-2">
              <Label>{t('enterPasswordToConfirm')}</Label>
              <Input
                type="password"
                placeholder="Enter your password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
              />
            </div>
            
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => {
                  setShow2FADisable(false);
                  setDisablePassword('');
                }}
                className="flex-1"
              >
                {t('cancel')}
              </Button>
              <Button 
                variant="destructive"
                onClick={async () => {
                  try {
                    await apiRequest('POST', `${twoFABasePath}/disable`, { password: disablePassword });
                    toast({
                      title: "2FA Disabled",
                      description: "Two-factor authentication has been removed from your account",
                      variant: "destructive"
                    });
                    setShow2FADisable(false);
                    setDisablePassword('');
                    refetch2FAStatus();
                  } catch (error) {
                    toast({
                      title: "Failed to Disable",
                      description: "Invalid password. Please try again.",
                      variant: "destructive"
                    });
                  }
                }}
                disabled={!disablePassword}
                className="flex-1"
              >
                {t('disable2fa')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* iOS QR Code Dialog */}
      <Dialog open={showIOSQR} onOpenChange={setShowIOSQR}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-blue-600" />
              {currentLanguage === 'it' ? 'Installa Google Authenticator per iPhone' : 'Install Google Authenticator for iPhone'}
            </DialogTitle>
            <DialogDescription>
              {currentLanguage === 'it' 
                ? 'Scansiona il QR code con la fotocamera del tuo iPhone per aprire direttamente l\'App Store.'
                : 'Scan the QR code with your iPhone camera to open the App Store directly.'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Clear label for elderly users */}
            <div className="text-center">
              <h3 className="text-lg font-bold text-blue-600 mb-2">
                {currentLanguage === 'it' ? 'PER IPHONE (iOS)' : 'FOR iPHONE (iOS)'}
              </h3>
              <p className="text-sm text-gray-600">
                {currentLanguage === 'it' ? 'Apple App Store' : 'Apple App Store'}
              </p>
            </div>
            
            <div className="bg-white p-8 rounded-lg border-2 border-blue-200 flex flex-col items-center justify-center">
              {iosQRCodeDataUrl ? (
                <img 
                  src={iosQRCodeDataUrl}
                  alt={currentLanguage === 'it' ? 'QR code per Apple App Store' : 'QR code for Apple App Store'}
                  className="w-48 h-48"
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center text-gray-400">
                  <RefreshCw className="w-8 h-8 animate-spin" />
                </div>
              )}
            </div>
            
            <div className="space-y-3 text-sm text-gray-600">
              <p className="flex items-start gap-2">
                <span className="font-semibold text-blue-600">1.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Apri l\'app Fotocamera sul tuo iPhone'
                  : 'Open the Camera app on your iPhone'}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-semibold text-blue-600">2.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Punta la fotocamera sul QR code sopra'
                  : 'Point the camera at the QR code above'}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-semibold text-blue-600">3.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Tocca la notifica che appare'
                  : 'Tap the notification that appears'}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-semibold text-blue-600">4.</span>
                <span>{currentLanguage === 'it' 
                  ? 'L\'App Store si aprirà automaticamente - installa l\'app'
                  : 'The App Store will open automatically - install the app'}</span>
              </p>
            </div>
            
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-xs text-blue-800">
                <strong>{currentLanguage === 'it' ? 'Alternativa:' : 'Alternative:'}</strong>
                {' '}
                <a 
                  href="https://apps.apple.com/app/google-authenticator/id388497605"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-blue-900"
                >
                  {currentLanguage === 'it' ? 'Link diretto all\'App Store' : 'Direct link to App Store'}
                </a>
              </p>
            </div>
            
            <Button 
              onClick={() => setShowIOSQR(false)}
              className="w-full"
            >
              {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Android QR Code Dialog */}
      <Dialog open={showAndroidQR} onOpenChange={setShowAndroidQR}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-green-600" />
              {currentLanguage === 'it' ? 'Installa Google Authenticator per Android' : 'Install Google Authenticator for Android'}
            </DialogTitle>
            <DialogDescription>
              {currentLanguage === 'it' 
                ? 'Scansiona il QR code con la fotocamera del tuo smartphone per aprire direttamente il Google Play Store.'
                : 'Scan the QR code with your smartphone camera to open the Google Play Store directly.'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Clear label for elderly users */}
            <div className="text-center">
              <h3 className="text-lg font-bold text-green-600 mb-2">
                {currentLanguage === 'it' ? 'PER ANDROID' : 'FOR ANDROID'}
              </h3>
              <p className="text-sm text-gray-600">
                {currentLanguage === 'it' ? 'Google Play Store' : 'Google Play Store'}
              </p>
            </div>
            
            <div className="bg-white p-8 rounded-lg border-2 border-green-200 flex flex-col items-center justify-center">
              {androidQRCodeDataUrl ? (
                <img 
                  src={androidQRCodeDataUrl}
                  alt={currentLanguage === 'it' ? 'QR code per Google Play Store' : 'QR code for Google Play Store'}
                  className="w-48 h-48"
                />
              ) : (
                <div className="w-48 h-48 flex items-center justify-center text-gray-400">
                  <RefreshCw className="w-8 h-8 animate-spin" />
                </div>
              )}
            </div>
            
            <div className="space-y-3 text-sm text-gray-600">
              <p className="flex items-start gap-2">
                <span className="font-semibold text-green-600">1.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Apri l\'app Fotocamera sul tuo smartphone Android'
                  : 'Open the Camera app on your Android smartphone'}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-semibold text-green-600">2.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Punta la fotocamera sul QR code sopra'
                  : 'Point the camera at the QR code above'}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-semibold text-green-600">3.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Tocca il link che appare'
                  : 'Tap the link that appears'}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-semibold text-green-600">4.</span>
                <span>{currentLanguage === 'it' 
                  ? 'Il Google Play Store si aprirà automaticamente - installa l\'app'
                  : 'The Google Play Store will open automatically - install the app'}</span>
              </p>
            </div>
            
            <div className="p-3 bg-green-50 rounded-lg border border-green-200">
              <p className="text-xs text-green-800">
                <strong>{currentLanguage === 'it' ? 'Alternativa:' : 'Alternative:'}</strong>
                {' '}
                <a 
                  href="https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-green-900"
                >
                  {currentLanguage === 'it' ? 'Link diretto al Google Play Store' : 'Direct link to Google Play Store'}
                </a>
              </p>
            </div>
            
            <Button 
              onClick={() => setShowAndroidQR(false)}
              className="w-full"
            >
              {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        style={{ display: 'none' }}
      />
    </Layout>
  );
}

export default MyProfile;