import { User, ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";

type Language = 'it' | 'en';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import fagriLogoPath from "/fagri-logo-green.png";
import suoloESaluteLogo from "@/assets/suolo_e_salute_logo.png";
import { useLocation } from "wouter";

const CERTIFICATION_ROLES = ['certification_director', 'certification_manager', 'certification_inspector'];

export function Header() {
  const { user } = useAuth();
  const { currentLanguage, switchLanguage, t } = useLanguage();
  const [, setLocation] = useLocation();

  // Helper functions for user display
  const getRoleDisplayName = (role: string, email: string): string => {
    // Professionelle Namen anzeigen ohne Employee Fallback
    if ((user as any)?.firstName && (user as any)?.lastName) {
      return `${(user as any).firstName} ${(user as any).lastName}`;
    }
    // Email zu professionellem Namen konvertieren (stella.laporta -> Stella La Porta)
    if (email) {
      const emailPart = email.split('@')[0];
      if (emailPart.includes('.')) {
        const [first, last] = emailPart.split('.');
        // Spezielle Behandlung für "laporta" -> "La Porta"
        const formattedLast = last === 'laporta' ? 'La Porta' : last.charAt(0).toUpperCase() + last.slice(1);
        return `${first.charAt(0).toUpperCase() + first.slice(1)} ${formattedLast}`;
      }
      return emailPart.charAt(0).toUpperCase() + emailPart.slice(1);
    }
    return 'User';
  };

  const getRoleDescription = (role: string, language: Language): string => {
    // For company_owner, show company name if available
    if (role === 'company_owner') {
      // Use company name from user context if available
      const companyName = (user as any)?.companyName;
      if (companyName) {
        return companyName;
      }
      // Fallback to role description
      return language === 'it' ? 'Rappresentante Legale' : 'Legal Representative';
    }
    
    const roleDescriptions: Record<string, Record<Language, string>> = {
      'admin': {
        'it': 'Amministratore',
        'en': 'Administrator'
      },
      'certification_director': {
        'it': 'Direttore Certificazione',
        'en': 'Certification Director'
      },
      'certification_team': {
        'it': 'Team Certificazione',
        'en': 'Certification Team'
      },
      'team': {
        'it': 'Membro del Team',
        'en': 'Team Member'
      },
      'team_manager': {
        'it': 'Account Direttore',
        'en': 'Directors Account'
      },
      'project_manager': {
        'it': 'Project Manager',
        'en': 'Project Manager'
      },
      'certification': {
        'it': 'Specialista Certificazione',
        'en': 'Certification Specialist'
      },
      'certification_manager': {
        'it': 'Manager Regionale',
        'en': 'Regional Manager'
      },
      'certification_inspector': {
        'it': 'Ispettore Certificazione',
        'en': 'Certification Inspector'
      },
      'project': {
        'it': 'Team Manager',
        'en': 'Team Manager'
      }
    };
    
    return roleDescriptions[role]?.[language] || role;
  };

  return (
    <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-2">
            <div className="flex items-center space-x-8">
            {/* Fagri Logo - Clickable to Dashboard */}
            <div className="flex items-center gap-4">
              <img 
                src={fagriLogoPath} 
                alt="Fagri" 
                className="h-24 w-auto object-contain cursor-pointer hover:opacity-80 transition-opacity duration-200" 
                onClick={() => setLocation('/')}
              />
              {/* Suolo e Salute Logo - Only visible for certification roles */}
              {user && CERTIFICATION_ROLES.includes((user as any).role) && (
                <div className="flex items-center border-l border-slate-200 pl-4">
                  <img 
                    src={suoloESaluteLogo} 
                    alt="Suolo e Salute" 
                    className="h-12 w-auto object-contain"
                    data-testid="logo-suolo-salute-header"
                  />
                </div>
              )}
            </div>
            
            </div>
          
            <div className="flex items-center space-x-4">
            {/* Language Toggle */}
            <div className="flex items-center space-x-2 bg-slate-50 rounded-lg p-1 shadow-sm border border-slate-200">
              <Button
                variant={currentLanguage === 'it' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => switchLanguage('it')}
                className="px-3 py-1 text-sm font-medium"
              >
                IT
              </Button>
              <Button
                variant={currentLanguage === 'en' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => switchLanguage('en')}
                className="px-3 py-1 text-sm font-medium"
              >
                EN
              </Button>
            </div>
            
            {/* User Profile Dropdown */}
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center space-x-3 hover:bg-gray-50">
                    <div className="w-8 h-8 bg-fagri-500 rounded-full flex items-center justify-center">
                      {(user as any).profileImageUrl ? (
                        <img 
                          src={(user as any).profileImageUrl} 
                          alt="Profile" 
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-white" />
                      )}
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-medium text-banking-text">
                        {getRoleDisplayName((user as any).role, (user as any).email)}
                      </div>
                      <div className="text-xs text-fagri-600">
                        {getRoleDescription((user as any).role, currentLanguage)}
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-banking-secondary" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">
                        {getRoleDisplayName((user as any).role, (user as any).email)}
                      </p>
                      <p className="text-xs leading-none text-muted-foreground">
                        {(user as any).email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={() => setLocation('/my-profile')}
                    className="cursor-pointer"
                  >
                    <User className="w-4 h-4 mr-2" />
                    {t('myProfile')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    onClick={async () => {
                      try {
                        // Set flag in sessionStorage so animation persists across page reload
                        sessionStorage.setItem('logout-in-progress', JSON.stringify({
                          language: currentLanguage,
                          timestamp: Date.now()
                        }));
                        
                        // Show loading overlay immediately
                        const overlay = document.createElement('div');
                        overlay.id = 'logout-overlay';
                        overlay.style.cssText = 'position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5); backdrop-filter: blur(4px); z-index: 9999; display: flex; align-items: center; justify-content: center;';
                        
                        const card = document.createElement('div');
                        card.style.cssText = 'background: white; border-radius: 8px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); padding: 2.5rem; max-width: 32rem; margin: 1rem; text-align: center;';
                        
                        const spinner = document.createElement('div');
                        spinner.style.cssText = 'width: 5rem; height: 5rem; border: 4px solid #e5e7eb; border-top-color: #10b981; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 1.5rem;';
                        
                        const style = document.createElement('style');
                        style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
                        document.head.appendChild(style);
                        
                        const title = document.createElement('h3');
                        title.style.cssText = 'font-size: 1.5rem; font-weight: 600; color: #1f2937; margin-bottom: 1rem;';
                        title.textContent = currentLanguage === 'it' ? 'Logout in corso...' : 'Logging out...';
                        
                        const message = document.createElement('p');
                        message.style.cssText = 'color: #4b5563; font-size: 1rem; line-height: 1.6;';
                        message.innerHTML = currentLanguage === 'it' 
                          ? 'Stiamo garantendo un logout sicuro e pulito.<br>Vi preghiamo di attendere un momento.'
                          : 'We are ensuring a safe and clean logout process.<br>Please wait a moment.';
                        
                        card.appendChild(spinner);
                        card.appendChild(title);
                        card.appendChild(message);
                        overlay.appendChild(card);
                        document.body.appendChild(overlay);
                        
                        // Perform logout in background
                        const { queryClient } = await import('@/lib/queryClient');
                        await queryClient.cancelQueries();
                        queryClient.clear();
                        await fetch('/api/auth/logout', { method: 'POST' });
                        
                        // Navigate - sessionStorage flag will trigger animation on login page
                        window.location.href = '/';
                      } catch (error) {
                        console.error('Logout failed:', error);
                        sessionStorage.removeItem('logout-in-progress');
                        window.location.href = '/';
                      }
                    }}
                    className="cursor-pointer text-red-600"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    {t('signOut')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            </div>
          </div>
        </div>
      </header>
  );
}
