import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "wouter";
import fagriLogoPath from "/fagri-logo-green.png";
// Removed large nature image for performance

export default function Landing() {
  const { currentLanguage, switchLanguage, t } = useLanguage();
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen relative">
      {/* Nature Header Strip - Clean Design */}
      <div className="h-24 w-full bg-gradient-to-r from-emerald-600 to-blue-600"></div>

      <div className="flex items-center justify-center min-h-[calc(100vh-6rem)] bg-gradient-to-br from-fagri-50 to-white px-4">
        <Card className="w-full max-w-md relative">
          <CardContent className="pt-8 pb-6">
            {/* Language Toggle - Elegant Design */}
            <div className="flex justify-center mb-8">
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
            <div className="text-center mb-8">
              <div className="flex justify-center mb-6">
                <img 
                  src={fagriLogoPath} 
                  alt="Fagri Digital" 
                  className="w-64 h-64 object-contain"
                />
              </div>
              <h1 className="text-2xl font-bold text-banking-text mb-2">
                {t('platformTitle')}
              </h1>
              <p className="text-banking-secondary">
                {t('platformSubtitle')}
              </p>
            </div>

            <div className="space-y-4">
              <Button 
                onClick={() => navigate('/login')}
                className="w-full bg-fagri-500 hover:bg-fagri-600 text-white"
                size="lg"
              >
                {t('loginToPlatform')}
              </Button>
              
              <div className="text-center text-sm text-banking-secondary">
                <p>{t('enterpriseAuthSystem')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
