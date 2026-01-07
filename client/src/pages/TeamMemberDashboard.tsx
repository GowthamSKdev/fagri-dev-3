import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Building, Building2, BarChart3, Sprout, Zap, MapPin, FileText, Clock, Award, Users, FolderOpen } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CompanyRegistrationModal } from "@/components/CompanyRegistrationModal";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
const landscapeImage = "/mountain-lake-hero.jpg";





export default function TeamMemberDashboard() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [showCompanyModal, setShowCompanyModal] = useState(false);

  // Professionelle Namen anzeigen
  const getDisplayName = (): string => {
    if ((user as any)?.firstName && (user as any)?.lastName) {
      return `${(user as any).firstName} ${(user as any).lastName}`;
    }
    // Email zu professionellem Namen konvertieren (stella.laporta -> Stella La Porta)
    if ((user as any)?.email) {
      const emailPart = (user as any).email.split('@')[0];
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

  return (
    <Layout>
      <div className="space-y-0">
        {/* Hero Header with Background Image - EXACTLY like Screenshot 2 */}
        <div className="relative h-96 overflow-hidden rounded-lg mb-8">
          <img 
            src={landscapeImage} 
            alt="Beautiful landscape" 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/20 to-black/40"></div>
          
          {/* Hero Content */}
          <div className="absolute inset-0 flex flex-col justify-between px-8 py-6">
            {/* Top Header like Screenshot 2 */}
            <div className="flex items-center justify-between text-white">
              <div className="flex items-center">
                <button className="mr-4 p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div>
                  <h1 className="text-2xl font-bold">{t('welcomeBack')}, {getDisplayName()}</h1>
                  <p className="text-white/80 text-sm">{t('manageProjects')}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Badge className="bg-white/20 text-white border-white/30">
                  {t('completion')}: 0/5
                </Badge>
                <Badge className="bg-green-500/80 text-white">
                  {t('approved')}
                </Badge>
              </div>
            </div>

            {/* Bottom Quick Actions like Screenshot 2 */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-6">
              <div className="flex items-center mb-6">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center mr-3">
                  <Zap className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-xl font-semibold text-white">{t('quickActions')}</h2>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-1 gap-4">
                {/* EXACT Register Company Card from Original */}
                <Card className="bg-white/10 backdrop-blur-sm border-white/20 hover:bg-white/15 transition-all duration-300 cursor-pointer group" onClick={() => setShowCompanyModal(true)}>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <div className="w-12 h-12 bg-green-500/80 rounded-lg flex items-center justify-center mr-4">
                        <Building className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-white text-lg group-hover:text-green-200 transition-colors">
                          {t('registerNewCompany')}
                        </h3>
                        <p className="text-white/80 text-sm">
                          {t('registerCompanyCreateProject')}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Company Registration Modal */}
      <CompanyRegistrationModal 
        open={showCompanyModal}
        onOpenChange={setShowCompanyModal}
      />
    </Layout>
  );
}