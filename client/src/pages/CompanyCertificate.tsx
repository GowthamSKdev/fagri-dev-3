import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '@/components/Layout';
import CleanCertificateView from '@/components/CleanCertificateView';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield, Download, Printer } from 'lucide-react';
import { Link } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Company } from '@shared/schema';

export default function CompanyCertificate() {
  const { id } = useParams();
  const { t, currentLanguage } = useLanguage();
  
  // Check for preview mode from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const isPreviewMode = urlParams.get('mode') === 'preview';
  
  // Fetch company data
  const { data: company, isLoading, error } = useQuery<Company>({
    queryKey: [`/api/companies/${id}`],
    enabled: !!id,
  });

  // Fetch real asset data from database (already grouped by API)
  const { data: assetsData } = useQuery<{terreni: any[], fabbricati: any[], veicoli: any[]}>({
    queryKey: [`/api/companies/${id}/assets`],
    enabled: !!id
  });
  
  // Fetch preview certificate data if in preview mode
  const { data: previewCertificate, isLoading: isPreviewLoading } = useQuery({
    queryKey: [`/api/companies/${id}/certificate/preview`],
    enabled: !!id && isPreviewMode,
  });
  
  // API returns grouped assets directly
  const terreni = assetsData?.terreni || [];
  const fabbricati = assetsData?.fabbricati || [];
  const veicoli = assetsData?.veicoli || [];

  if (isLoading || (isPreviewMode && isPreviewLoading)) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">
              {isPreviewMode 
                ? (currentLanguage === 'it' ? 'Caricamento anteprima certificato...' : 'Loading certificate preview...') 
                : (currentLanguage === 'it' ? 'Caricamento certificato...' : 'Loading certificate...')}
            </p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !company) {
    return (
      <Layout>
        <div className="text-center py-16">
          <Shield className="w-16 h-16 text-gray-300 mx-auto mb-6" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {currentLanguage === 'it' ? 'Certificato Non Trovato' : 'Certificate Not Found'}
          </h3>
          <p className="text-gray-600 mb-6">
            {currentLanguage === 'it' ? 
              "Il certificato richiesto non esiste o non hai accesso." : 
              "The certificate you're looking for doesn't exist or you don't have access to it."}
          </p>
          <Link href={`/companies/${id}`}>
            <Button>
              <ArrowLeft className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Torna ai Dettagli' : 'Back to Details'}
            </Button>
          </Link>
        </div>
      </Layout>
    );
  }

  // Only show certificate for blockchain certified companies (except in preview mode)
  if (company.status !== 'blockchain_certified' && !isPreviewMode) {
    return (
      <Layout>
        <div className="container mx-auto py-8 px-4">
          <Card className="border-yellow-200 bg-yellow-50">
            <CardHeader>
              <CardTitle className="text-yellow-800">
                {currentLanguage === 'it' ? 'Certificazione Non Disponibile' : 'Certification Not Available'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-yellow-700">
                {currentLanguage === 'it' ? 
                  'Questa azienda non ha ancora completato la certificazione blockchain.' :
                  'This company has not yet completed blockchain certification.'}
              </p>
              <Link href={`/companies/${id}`}>
                <Button className="mt-4" variant="outline">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'Torna ai Dettagli' : 'Back to Details'}
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    // Create a temporary link to trigger download
    const element = document.createElement('a');
    element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent('Certificate Data'));
    element.setAttribute('download', `certificate-${company.companyName}-${new Date().toISOString().split('T')[0]}.pdf`);
    element.style.display = 'none';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <Layout>
      <div className="container mx-auto py-8 px-4">
        {/* Header */}
        <div className="mb-6 flex justify-between items-center">
          <Link href={`/companies/${id}`}>
            <Button variant="ghost">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Torna ai Dettagli' : 'Back to Details'}
            </Button>
          </Link>
          
          <div className="flex gap-2">
            <Button onClick={handlePrint} variant="outline">
              <Printer className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Stampa' : 'Print'}
            </Button>
            <Button onClick={handleDownload} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Scarica PDF' : 'Download PDF'}
            </Button>
          </div>
        </div>

        {/* Certificate View */}
        {(isPreviewMode && previewCertificate) || (!isPreviewMode) ? (
          <CleanCertificateView 
            currentLanguage={currentLanguage}
            certificate={
              isPreviewMode && previewCertificate 
                ? previewCertificate 
                : {
                  id: company.id,
                  type: 'blockchain',
                  title: 'EUFD2025-001 Compliance Certificate',
                  status: 'verified',
                  issuedAt: new Date().toISOString(),
                  validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
                  data: {
                    kyc: {
                      certificateId: `EUFD-${company.id.substring(0, 8).toUpperCase()}`,
                      companyName: company.companyName,
                      legalRepresentative: `${company.representativeFirstName} ${company.representativeLastName}`,
                      taxId: company.partitaIva,
                      address: `${company.street} ${company.streetNumber}, ${company.postalCode} ${company.city}, ${company.province}`,
                      validFrom: new Date().toISOString(),
                      validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
                      signatures: {
                        marcoLoi: {
                          name: 'Dr. Marco Loi',
                          role: 'Chief Operating Officer (COO)',
                          timestamp: new Date().toISOString(),
                          signatureId: 'SIGN-' + Math.random().toString(36).substring(7).toUpperCase()
                        },
                        stellaLaPorta: {
                          name: 'Stella La Porta',
                          role: 'Head of Administration',
                          timestamp: new Date().toISOString(),
                          signatureId: 'SIGN-' + Math.random().toString(36).substring(7).toUpperCase()
                        }
                      }
                    },
                    assets: {
                      summary: {
                        terreni: { 
                          count: terreni.length, 
                          totalSurface: terreni.reduce((sum, t) => sum + (t.superficie || 0), 0) 
                        },
                        veicoli: { count: veicoli.length },
                        fabbricati: { count: fabbricati.length }
                      }
                    }
                  }
                }
          }
        />
        ) : (
          <div className="text-center py-16">
            <p className="text-gray-600">
              {currentLanguage === 'it' ? 'Caricamento dati certificato...' : 'Loading certificate data...'}
            </p>
          </div>
        )}
      </div>
    </Layout>
  );
}