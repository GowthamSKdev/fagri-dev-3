import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useLocation, useRoute } from 'wouter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { 
  FileDown, 
  Loader2, 
  AlertTriangle, 
  CheckCircle,
  Building,
  CreditCard,
  ArrowLeft,
  Printer,
  FileText,
  Upload
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ReceiptUpload } from '@/components/ReceiptUpload';
import { ReceiptList } from '@/components/ReceiptList';
import { useLanguage } from '@/contexts/LanguageContext';

export default function CompanyPayments() {
  const params = useParams();
  const [location, setLocation] = useLocation();
  const { currentLanguage } = useLanguage();
  
  // Navigation function
  const navigate = (path: string) => setLocation(path);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // ✨ DIREKTE URL-PARSING (BYPASS WOUTER PROBLEMS)
  const currentPath = window.location.pathname;
  const urlCompanyId = params.companyId; // Dies funktioniert meist
  
  // DIREKTE EXTRAKTION der projectId aus der aktuellen URL
  const urlProjectId = (() => {
    // Pattern: /companies/{companyId}/payment/{projectId}
    const paymentMatch = currentPath.match(/\/companies\/[^/]+\/payment\/([^/]+)/);
    return paymentMatch ? paymentMatch[1] : null;
  })();
  
  // DEBUG: Log parameters for verification
  console.log('🔍 DIREKTE URL PARSING:', { 
    currentPath, 
    extractedCompanyId: urlCompanyId, 
    extractedProjectId: urlProjectId, 
    originalParams: params 
  });

  // Fetch company data
  const { data: company, isLoading: isLoadingCompany, error: companyError } = useQuery({
    queryKey: [`/api/companies/${urlCompanyId}`],
    enabled: !!urlCompanyId,
    retry: 2,
    staleTime: 0,
  });

  // Fetch renewable energy projects
  const { data: renewableEnergyProjects = [], isLoading: isLoadingRenewableProjects } = useQuery({
    queryKey: [`/api/companies/${urlCompanyId}/renewable-energy-projects`],
    enabled: !!urlCompanyId,
  });

  // Fetch carbon farming projects
  const { data: carbonFarmingProjects = [], isLoading: isLoadingCarbonFarmingProjects } = useQuery({
    queryKey: [`/api/companies/${urlCompanyId}/carbon-farming-projects`],
    enabled: !!urlCompanyId,
  });

  // 🎯 NEUE PROJEKT-FILTER-LOGIK (SMART & SICHER)
  // Falls projectId vorhanden: Nur dieses Projekt
  // Falls keine projectId: ALLE Projekte (wie bisher)
  const getFilteredProjects = () => {
    if (!urlProjectId) {
      // FALLBACK: Bisherige Logik - alle Projekte anzeigen
      return {
        renewableProjects: renewableEnergyProjects,
        carbonProjects: carbonFarmingProjects,
        mode: 'all_projects'
      };
    }

    // 🔍 PROJEKT-SPEZIFISCH: Nur das gewünschte Projekt finden
    const specificRenewable = (renewableEnergyProjects as any[]).find(
      p => p.id === urlProjectId
    );
    const specificCarbon = (carbonFarmingProjects as any[]).find(
      p => p.id === urlProjectId
    );

    if (specificRenewable) {
      return {
        renewableProjects: [specificRenewable],
        carbonProjects: [],
        mode: 'renewable_energy',
        projectType: 'RE',
        projectData: specificRenewable
      };
    }

    if (specificCarbon) {
      return {
        renewableProjects: [],
        carbonProjects: [specificCarbon],
        mode: 'carbon_farming',
        projectType: 'CF',
        projectData: specificCarbon
      };
    }

    // 🚨 PROJEKT NICHT GEFUNDEN - Fallback zu allen
    console.warn('⚠️ Project not found, falling back to all projects:', urlProjectId);
    return {
      renewableProjects: renewableEnergyProjects,
      carbonProjects: carbonFarmingProjects,
      mode: 'project_not_found'
    };
  };

  const filteredProjectData = getFilteredProjects();

  // Calculate total costs - OFFICIAL FAGRI DIGITAL TARIFFS
  const calculateTotalCosts = () => {
    // Original Blockchain costs (will be shown and then discounted)
    const blockchainSetup = 12.00;
    const blockchainUsage = 30.00; // €2.50 x 12 months
    const blockchainTotal = blockchainSetup + blockchainUsage;
    const blockchainDiscount = -blockchainTotal; // Welcome gift discount
    
    // 🎯 USE FILTERED PROJECTS (not all projects)
    const { renewableProjects, carbonProjects } = filteredProjectData;
    
    // Renewable energy - OFFICIAL TARIFFS from PDF
    const renewableCosts = (renewableProjects as any[]).reduce((sum: number, project: any) => {
      const powerKw = project.plantPowerKw || 0;
      let ratePerKw = 0;
      if (powerKw <= 1000) ratePerKw = 10.00;
      else if (powerKw <= 10000) ratePerKw = 5.00;
      else if (powerKw <= 100000) ratePerKw = 2.50;
      else ratePerKw = 0.50;
      return sum + (powerKw * ratePerKw);
    }, 0);
    
    // Carbon farming - OFFICIAL TARIFFS from PDF - Using REAL project data
    const carbonFarmingCosts = (carbonProjects as any[]).reduce((sum: number, project: any) => {
      // Get REAL hectares - totalSurfaceHa is a STRING so we MUST parse it!
      const totalHectares = 
        parseFloat(project.totalSurfaceHa) || 
        project.totalHectares || 
        project.total_hectares ||
        (project.parcels && Array.isArray(project.parcels) ? 
          project.parcels.reduce((ha: number, parcel: any) => 
            ha + (parcel.usableSurface || parcel.usable_surface || 0), 0) : 0) || 
        0;
      
      let tariffPerHa = 0;
      if (totalHectares <= 1000) tariffPerHa = 10.00;
      else if (totalHectares <= 10000) tariffPerHa = 5.00;
      else if (totalHectares <= 100000) tariffPerHa = 2.50;
      else if (totalHectares <= 1000000) tariffPerHa = 0.50;
      else tariffPerHa = 0.25;
      return sum + (totalHectares * tariffPerHa);
    }, 0);
    
    const subtotal = blockchainTotal + renewableCosts + carbonFarmingCosts + blockchainDiscount;
    const vatAmount = subtotal * 0.22;
    const grandTotal = subtotal + vatAmount;
    
    return {
      blockchainSetup,
      blockchainUsage,
      blockchainTotal,
      blockchainDiscount,
      projectRegistrationFee: 0,
      conformityCertificationFee: 0,
      technicalReviewFee: 0,
      totalRegistrationCosts: 0,
      renewableCosts,
      carbonFarmingCosts,
      subtotal,
      vatAmount,
      grandTotal
    };
  };

  const generateInvoicePDF = () => {
    window.print();
  };

  // Debug company data (nur in Development)
  if (process.env.NODE_ENV === 'development') {
    console.log('🔍 Debug CompanyPayments:', {
      params,
      urlCompanyId,
      urlProjectId,
      company,
      isLoadingCompany,
      companyError
    });
  }

  // Show company data or loading/error states
  if (isLoadingCompany) {
    return (
      <div className="min-h-screen bg-gray-50 flex justify-center items-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">
            {currentLanguage === 'it' ? 'Caricamento dati azienda...' : 'Loading company data...'}
          </p>
        </div>
      </div>
    );
  }

  // Error handling für ungültige Company ID
  if (!urlCompanyId) {
    return (
      <div className="min-h-screen bg-gray-50 flex justify-center items-center">
        <div className="text-center space-y-4">
          <Alert variant="destructive" className="max-w-md">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{currentLanguage === 'it' ? 'Errore' : 'Error'}</AlertTitle>
            <AlertDescription>
              {currentLanguage === 'it' ? 
                'ID azienda non valido o mancante nella URL' : 
                'Invalid or missing company ID in URL'}
            </AlertDescription>
          </Alert>
          <p className="text-sm text-gray-500">
            {currentLanguage === 'it' ? 'URL attuale:' : 'Current URL:'} {window.location.pathname}
          </p>
          <Button 
            onClick={() => window.history.back()}
            className="mt-4"
          >
            {currentLanguage === 'it' ? '← Torna indietro' : '← Go back'}
          </Button>
        </div>
      </div>
    );
  }

  if (!company && !isLoadingCompany) {
    return (
      <div className="min-h-screen bg-gray-50 flex justify-center items-center">
        <div className="text-center space-y-4">
          <Alert variant="destructive" className="max-w-md">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{currentLanguage === 'it' ? 'Errore' : 'Error'}</AlertTitle>
            <AlertDescription>
              {currentLanguage === 'it' ? 'Azienda non trovata' : 'Company not found'}
            </AlertDescription>
          </Alert>
          <p className="text-sm text-gray-500">
            Company ID: {urlCompanyId}
            {companyError && (
              <span className="block mt-2 text-red-600">
                {currentLanguage === 'it' ? 'Errore API:' : 'API Error:'} {String(companyError)}
              </span>
            )}
          </p>
          <Button 
            onClick={() => window.history.back()}
            className="mt-4"
          >
            {currentLanguage === 'it' ? '← Torna indietro' : '← Go back'}
          </Button>
        </div>
      </div>
    );
  }

  const costs = calculateTotalCosts();
  
  // If projects are still loading, show basic invoice
  const showLoadingProjects = isLoadingRenewableProjects || isLoadingCarbonFarmingProjects;

  return (
    <div className="min-h-screen bg-white">
      {/* Print Styles */}
      <style>{`
        @media print {
          body { background: white !important; }
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          @page { margin: 15mm; }
        }
        .print-only { display: none; }
      `}</style>

      <div className="max-w-4xl mx-auto p-8">
        {/* Header - No Print */}
        <div className="mb-8 no-print">
          <Button 
            onClick={() => {
              // INTELLIGENTE NAVIGATION: Zurück zur Company-Übersicht
              if (urlCompanyId) {
                navigate(`/companies/${urlCompanyId}`);
              } else {
                // Fallback: Browser-History
                window.history.back();
              }
            }}
            variant="outline"
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {currentLanguage === 'it' ? 'Torna ai Progetti' : 'Back to Projects'}
          </Button>
          <Button 
            onClick={generateInvoicePDF}
            className="mb-4 ml-4 bg-blue-600 hover:bg-blue-700 font-bold"
            size="lg"
          >
            <FileDown className="w-5 h-5 mr-2" />
            {currentLanguage === 'it' ? 'STAMPA FATTURA PDF' : 'PRINT INVOICE PDF'}
          </Button>
          
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="mb-4 border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-800">Success</AlertTitle>
              <AlertDescription className="text-green-700">{success}</AlertDescription>
            </Alert>
          )}
        </div>

        {/* Tabs for Invoice and Receipts - No Print */}
        <Tabs defaultValue="invoice" className="w-full no-print mb-8">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="invoice" className="flex items-center gap-2">
              <Printer className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Fattura' : 'Invoice'}
            </TabsTrigger>
            <TabsTrigger value="receipts" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Ricevute' : 'Receipts'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="receipts" className="mt-6">
            <div className="space-y-6">
              <ReceiptUpload 
                companyId={urlCompanyId!}
                invoiceNumber={`FAGRI-${new Date().getFullYear()}-${(company as any)?.id?.slice(0, 8).toUpperCase()}`}
                onUploadSuccess={() => {
                  // Refresh receipt list if needed
                }}
              />
              <ReceiptList 
                companyId={urlCompanyId!}
                invoiceNumber={`FAGRI-${new Date().getFullYear()}-${(company as any)?.id?.slice(0, 8).toUpperCase()}`}
              />
            </div>
          </TabsContent>

          <TabsContent value="invoice" className="mt-6">
            {/* Invoice content will be shown here */}
          </TabsContent>
        </Tabs>

        {/* Professional Invoice - SINGLE A4 PAGE */}
        <div className="bg-white border-2 border-gray-800 shadow-2xl max-w-[794px] mx-auto" style={{maxHeight: '1100px'}}>
          {/* Invoice Header - BALANCED */}
          <div className="bg-gradient-to-r from-gray-900 to-blue-900 text-white p-4">
            <div className="grid grid-cols-3 items-start">
              <div className="text-left">
                <h1 className="text-xl font-bold">
                  {currentLanguage === 'it' ? 'FATTURA' : 'INVOICE'}
                </h1>
                <p className="text-sm mt-1">
                  Nr: FAGRI-{new Date().getFullYear()}-{(company as any)?.id?.slice(0, 8).toUpperCase()}
                </p>
                <p className="text-sm">
                  {new Date().toLocaleDateString('it-IT')}
                </p>
              </div>
              <div className="flex justify-center">
                <img 
                  src="/attached_assets/53f7d65a-9fc0-4b2c-9629-eafd0a577bb5-1_1760110803824.png" 
                  alt="FAGRI DIGITAL Logo" 
                  className="h-32 w-auto"
                />
              </div>
              <div className="text-right">
                <h2 className="text-xl font-bold">FAGRI DIGITAL SRL</h2>
                <p className="text-sm mt-1">Via Isonzo n. 38 - 00198 Roma</p>
                <p className="text-sm">P.IVA: IT16781061007</p>
                <p className="text-sm">PEC: fagridigital@legalmail.it</p>
              </div>
            </div>
          </div>

          {/* Invoice Content - BALANCED */}
          <div className="p-4">
            {/* Customer Info - READABLE */}
            <div className="mb-3 p-3 bg-gray-50 rounded border">
              <h3 className="text-sm font-bold mb-2 flex items-center">
                <Building className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'FATTURAZIONE A:' : 'BILL TO:'}
              </h3>
              <div className="text-sm">
                <p className="font-bold">{(company as any)?.companyName}</p>
                <p>{(company as any)?.street} {(company as any)?.streetNumber}, {(company as any)?.postalCode} {(company as any)?.city}</p>
                <p>P.IVA: {(company as any)?.partitaIva}</p>
              </div>
            </div>

            {/* Invoice Items - READABLE */}
            <div className="mb-3">
              <table className="w-full border-collapse border border-gray-300">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border border-gray-300 p-2 text-left text-base font-bold">
                      {currentLanguage === 'it' ? 'Descrizione' : 'Description'}
                    </th>
                    <th className="border border-gray-300 p-2 text-center text-base font-bold w-16">Qty</th>
                    <th className="border border-gray-300 p-2 text-right text-base font-bold w-24">
                      {currentLanguage === 'it' ? 'Prezzo' : 'Price'}
                    </th>
                    <th className="border border-gray-300 p-2 text-right text-base font-bold w-24">
                      {currentLanguage === 'it' ? 'Totale' : 'Total'}
                    </th>
                  </tr>
                </thead>
                <tbody className="text-base">
                  {/* Blockchain costs - READABLE */}
                  <tr>
                    <td className="border border-gray-300 p-2">
                      <div className="font-semibold text-base">Blockchain Setup & Digital ID</div>
                    </td>
                    <td className="border border-gray-300 p-2 text-center font-mono text-base">1</td>
                    <td className="border border-gray-300 p-2 text-right font-mono text-base">€12.00</td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base">€{costs.blockchainSetup.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">
                      <div className="font-semibold text-base">Blockchain Usage (12 {currentLanguage === 'it' ? 'mesi' : 'months'})</div>
                    </td>
                    <td className="border border-gray-300 p-2 text-center font-mono text-base">12</td>
                    <td className="border border-gray-300 p-2 text-right font-mono text-base">€2.50</td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base">€{costs.blockchainUsage.toFixed(2)}</td>
                  </tr>

                  {/* Renewable Energy Projects - FILTERED */}
                  {(filteredProjectData.renewableProjects as any[]).map((project: any, index: number) => {
                    const powerKw = project.plantPowerKw || 0;
                    let ratePerKw = 0;
                    if (powerKw <= 1000) ratePerKw = 10.00;
                    else if (powerKw <= 10000) ratePerKw = 5.00;
                    else if (powerKw <= 100000) ratePerKw = 2.50;
                    else ratePerKw = 0.50;
                    const subtotal = powerKw * ratePerKw;

                    return (
                      <tr key={project.id || `renewable-${index}`}>
                        <td className="border border-gray-300 p-2">
                          <div className="font-semibold text-base">ONERI ISTRUTTORI - {project.projectId}</div>
                          <div className="text-sm text-gray-600">{project.plantType?.replace('_', ' ')} - {powerKw} kW</div>
                        </td>
                        <td className="border border-gray-300 p-2 text-center font-mono text-base">{powerKw}</td>
                        <td className="border border-gray-300 p-2 text-right font-mono text-base">€{ratePerKw.toFixed(2)}/kW</td>
                        <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base">€{subtotal.toFixed(2)}</td>
                      </tr>
                    );
                  })}

                  {/* Carbon Farming Projects - ONERI ISTRUTTORI - FILTERED */}
                  {(filteredProjectData.carbonProjects as any[]).map((project: any, index: number) => {
                    // Parse totalSurfaceHa STRING to number!
                    const totalHectares = 
                      parseFloat(project.totalSurfaceHa) || 
                      project.parcels?.reduce((sum: number, parcel: any) => 
                        sum + (parcel.usableSurface || 0), 0) || 0;
                    let tariffPerHa = 0;
                    if (totalHectares <= 1000) tariffPerHa = 10.00;
                    else if (totalHectares <= 10000) tariffPerHa = 5.00;
                    else if (totalHectares <= 100000) tariffPerHa = 2.50;
                    else if (totalHectares <= 1000000) tariffPerHa = 0.50;
                    else tariffPerHa = 0.25;
                    const subtotal = totalHectares * tariffPerHa;

                    return (
                      <tr key={project.id || `carbon-${index}`}>
                        <td className="border border-gray-300 p-2">
                          <div className="font-semibold">ONERI ISTRUTTORI - {project.projectId}</div>
                          <div className="text-sm text-gray-600">{currentLanguage === 'it' ? 'Compensazione Ambientale' : 'Environmental Compensation'} - {totalHectares.toFixed(2)} ha</div>
                        </td>
                        <td className="border border-gray-300 p-2 text-center font-mono">{totalHectares.toFixed(2)}</td>
                        <td className="border border-gray-300 p-2 text-right font-mono">€{tariffPerHa.toFixed(2)}/ha</td>
                        <td className="border border-gray-300 p-2 text-right font-mono font-bold">€{subtotal.toFixed(2)}</td>
                      </tr>
                    );
                  })}

                  {/* Blockchain discount row */}
                  <tr className="bg-green-50">
                    <td className="border border-gray-300 p-2" colSpan={3}>
                      <div className="font-semibold text-green-800">
                        {currentLanguage === 'it' ? 'SCONTO BENVENUTO - Blockchain gratuito primo anno' : 'WELCOME DISCOUNT - Free blockchain first year'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-green-800">
                      -€{Math.abs(costs.blockchainDiscount).toFixed(2)}
                    </td>
                  </tr>

                  {/* Totals rows in main table */}
                  <tr className="border-t-2 border-gray-400">
                    <td className="border border-gray-300 p-2" colSpan={3}>
                      <div className="font-bold text-right">
                        {currentLanguage === 'it' ? 'Imponibile:' : 'Subtotal:'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold">
                      €{costs.subtotal.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="bg-yellow-50">
                    <td className="border border-gray-300 p-2" colSpan={3}>
                      <div className="font-bold text-right">
                        {currentLanguage === 'it' ? 'IVA (22%):' : 'VAT (22%):'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold">
                      €{costs.vatAmount.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="bg-blue-100">
                    <td className="border border-gray-300 p-2" colSpan={3}>
                      <div className="font-bold text-right text-base">
                        {currentLanguage === 'it' ? 'TOTALE GENERALE:' : 'GRAND TOTAL:'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base text-blue-900">
                      €{costs.grandTotal.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Payment Instructions - READABLE */}
            <div className="bg-blue-50 border border-blue-300 rounded p-3">
              <h4 className="font-bold text-blue-900 mb-2 flex items-center text-sm">
                <CreditCard className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'ISTRUZIONI DI PAGAMENTO' : 'PAYMENT INSTRUCTIONS'}
              </h4>
              <div className="text-sm text-blue-800 space-y-1">
                <p><strong>{currentLanguage === 'it' ? 'Beneficiario:' : 'Beneficiary:'}</strong> FAGRI DIGITAL SRL</p>
                <p><strong>IBAN:</strong> IT14 U031 2403 2730 0000 0230 152</p>
                <p><strong>SWIFT:</strong> BAFUITRR</p>
                <p><strong>{currentLanguage === 'it' ? 'Banca:' : 'Bank:'}</strong> BANCA DEL FUCINO - ROMA</p>
                <p className="mt-2 p-2 bg-blue-100 rounded border border-blue-200">
                  <strong>{currentLanguage === 'it' ? 'Causale:' : 'Reference:'}</strong>{' '}
                  <span className="font-mono text-sm">
                    {[
                      ...(filteredProjectData.renewableProjects as any[]).map(p => p.projectId),
                      ...(filteredProjectData.carbonProjects as any[]).map(p => p.projectId)
                    ].filter(Boolean).join(', ') || 
                    `FAGRI-${new Date().getFullYear()}-${(company as any)?.id?.slice(0, 8).toUpperCase()}`}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}