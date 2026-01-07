import { useState, useMemo, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Loader2, 
  FileDown, 
  Euro, 
  AlertTriangle, 
  CheckCircle,
  Building,
  CreditCard,
  ArrowLeft,
  FileText,
  Upload
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';

/**
 * 🎯 OFFICIAL PRO FORMA INVOICE SYSTEM (EUFD2025-001 COMPLIANT)
 * 
 * ✅ THE REAL INVOICE SYSTEM - NOT OBSOLETE!
 * 
 * Features:
 * - Automatic cost calculation for Carbon Farming & Renewable Energy projects
 * - EUFD2025-001 compliant pricing tiers 
 * - PDF generation with professional Fagri Digital branding
 * - Role-based access (Admin, Team Member, Company Owner)
 * - Receipt upload functionality
 * 
 * Route: /project-invoice/:projectId
 * Used by: All project types after creation1
 */

export default function ProjectInvoice() {
  const params = useParams<{ projectId: string }>();
  const [location, setLocation] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  
  // DEBUG: Check if language is working
  console.log("🔍 ProjectInvoice currentLanguage:", currentLanguage);
  
  // Force re-render when language changes
  const [, forceUpdate] = useState({});
  
  useEffect(() => {
    forceUpdate({});
  }, [currentLanguage]);
  const navigate = (path: string) => setLocation(path);
  
  const projectId = params.projectId;
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [projectType, setProjectType] = useState<'renewable' | 'carbon' | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);

  // Try to fetch as renewable energy project first
  const { data: renewableProject, isLoading: isLoadingRenewable, error: renewableError } = useQuery({
    queryKey: [`/api/renewable-energy-projects/${projectId}`],
    retry: false
  }) as { data: any, isLoading: boolean, error: any };

  // Try to fetch as carbon farming project if renewable fails
  const { data: carbonProject, isLoading: isLoadingCarbon, error: carbonError } = useQuery({
    queryKey: [`/api/carbon-farming-projects/${projectId}`],
    enabled: !!renewableError && !renewableProject,
    retry: false
  }) as { data: any, isLoading: boolean, error: any };

  // Determine project type and data
  useEffect(() => {
    if (renewableProject) {
      setProjectType('renewable');
      setCompanyId(renewableProject.companyId);
    } else if (carbonProject) {
      setProjectType('carbon');
      setCompanyId(carbonProject.companyId);
    }
  }, [renewableProject, carbonProject]);

  // Fetch company data once we know the companyId
  const { data: company, isLoading: isLoadingCompany } = useQuery({
    queryKey: [`/api/companies/${companyId}`],
    enabled: !!companyId
  }) as { data: any, isLoading: boolean };

  // ✅ NEW: Load Import-Rows for Carbon Farming projects to get correct surface area
  const { data: importRowsData } = useQuery<{
    success: boolean;
    rows: Array<{
      id: string;
      surfaceHa: number;
      co2Absorption: number;
    }>;
  }>({
    queryKey: [`/api/carbon-farming/import-rows/${projectId}`],
    enabled: !!carbonProject && projectType === 'carbon'
  });

  const project = renewableProject || carbonProject;
  
  // Calculate total surface from import rows for carbon farming projects
  const actualSurfaceHa = useMemo(() => {
    if (projectType === 'carbon' && importRowsData?.rows && importRowsData.rows.length > 0) {
      return importRowsData.rows.reduce((sum, row) => sum + (row.surfaceHa || 0), 0);
    }
    return parseFloat(project?.totalSurfaceHa || '0');
  }, [projectType, importRowsData, project]);

  // Calculate costs for single project
  const costs = useMemo(() => {
    if (!project || !projectType) {
      return {
        blockchainSetup: 12.00,
        blockchainUsage: 30.00,
        projectCosts: 0,
        blockchainDiscount: -42.00,
        subtotal: 0,
        vatAmount: 0,
        grandTotal: 0
      };
    }

    let projectCost = 0;

    if (projectType === 'renewable') {
      const powerKw = project.plantPowerKw || 0;
      let ratePerKw = 0;
      if (powerKw <= 1000) ratePerKw = 10.00;
      else if (powerKw <= 10000) ratePerKw = 5.00;
      else if (powerKw <= 100000) ratePerKw = 2.50;
      else ratePerKw = 0.50;
      projectCost = powerKw * ratePerKw;
    } else if (projectType === 'carbon') {
      // ✅ FIX: Use actualSurfaceHa (from import rows) instead of project.totalSurfaceHa
      const totalHectares = actualSurfaceHa;
      let tariffPerHa = 0;
      if (totalHectares <= 1000) tariffPerHa = 10.00;
      else if (totalHectares <= 10000) tariffPerHa = 5.00;
      else if (totalHectares <= 100000) tariffPerHa = 2.50;
      else if (totalHectares <= 1000000) tariffPerHa = 0.50;
      else tariffPerHa = 0.25;
      projectCost = totalHectares * tariffPerHa;
    }

    const blockchainSetup = 12.00;
    const blockchainUsage = 30.00;
    const blockchainDiscount = -42.00;
    const subtotal = blockchainSetup + blockchainUsage + projectCost + blockchainDiscount;
    const vatAmount = subtotal * 0.22;
    const grandTotal = subtotal + vatAmount;

    return {
      blockchainSetup,
      blockchainUsage,
      projectCosts: projectCost,
      blockchainDiscount,
      subtotal,
      vatAmount,
      grandTotal
    };
  }, [project, projectType, actualSurfaceHa]);

  // Generate PDF Invoice for single project
  const generateInvoicePDF = () => {
    if (!project) {
      setError(currentLanguage === 'it' ? 'Progetto non trovato' : 'Project not found');
      return;
    }
    window.print();
    setSuccess(currentLanguage === 'it' ? 'PDF generato con successo!' : 'PDF generated successfully!');
  };

  const isLoading = isLoadingRenewable || isLoadingCarbon || isLoadingCompany;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!project || !company) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{currentLanguage === 'it' ? 'Progetto non trovato' : 'Project not found'}</AlertTitle>
          <AlertDescription>
            {currentLanguage === 'it' ? `Il progetto con ID ${projectId} non è stato trovato.` : `Project with ID ${projectId} was not found.`}
          </AlertDescription>
        </Alert>
        <Button 
          onClick={() => navigate('/team-dashboard')}
          className="mt-4"
          variant="outline"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {currentLanguage === 'it' ? 'Torna alla Dashboard' : 'Back to Dashboard'}
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .invoice-content, .invoice-content * { visibility: visible; }
          .invoice-content { 
            position: absolute; 
            left: 0; 
            top: 0;
            width: 210mm;
            margin: 0;
            padding: 5mm;
          }
          .no-print { display: none !important; }
          @page { 
            size: A4; 
            margin: 5mm;
          }
        }
      `}</style>

      <div className="max-w-4xl mx-auto">
        {/* Navigation and Actions - No Print */}
        <div className="mb-8 no-print">
          <div className="flex justify-between items-start">
            <Button 
              onClick={() => {
                // Get the return tab from URL parameters
                const urlParams = new URLSearchParams(window.location.search);
                const returnTab = urlParams.get('returnTab') || 'overview';
                
                // Navigate back to the EXACT project page and tab they came from
                if (projectType === 'renewable') {
                  navigate(`/companies/${companyId}/renewable-energy/${projectId}?tab=${returnTab}`);
                } else if (projectType === 'carbon') {
                  navigate(`/companies/${companyId}/carbon-farming-projects/${projectId}?tab=${returnTab}`);
                } else {
                  // Fallback to company page
                  navigate(`/companies/${companyId}`);
                }
              }}
              variant="outline"
              className="mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Torna al Progetto' : 'Back to Project'}
            </Button>
            
            <Button 
              onClick={generateInvoicePDF}
              className="mb-4 bg-blue-600 hover:bg-blue-700 font-bold"
              size="lg"
            >
              <FileDown className="w-5 h-5 mr-2" />
              {currentLanguage === 'it' ? 'STAMPA FATTURA PDF' : 'PRINT INVOICE PDF'}
            </Button>
          </div>
          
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

          {/* Receipt Upload Notice */}
          <Alert className="mb-6 border-amber-200 bg-amber-50">
            <Upload className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-800">
              {currentLanguage === 'it' ? 'Caricamento Ricevute' : 'Receipt Upload'}
            </AlertTitle>
            <AlertDescription className="text-amber-700">
              {currentLanguage === 'it' 
                ? 'Per caricare la ricevuta di pagamento, vai al tab "Documenti" nella pagina del progetto.'
                : 'To upload the payment receipt, go to the "Documents" tab on the project page.'
              }
            </AlertDescription>
          </Alert>
        </div>

        {/* Invoice Content */}
          <div className="invoice-content bg-white border-2 border-gray-800 shadow-2xl max-w-[794px] mx-auto">
          {/* Invoice Header */}
          <div className="bg-gradient-to-r from-gray-900 to-blue-900 text-white p-4">
            <div className="grid grid-cols-3 items-start">
              <div className="text-left">
                <h1 className="text-xl font-bold">
                  {currentLanguage === 'it' ? 'RIEPILOGO DI PAGAMENTO' : 'PAYMENT SUMMARY'}
                </h1>
                <p className="text-sm mt-1">
                  Nr: FAGRI-{new Date().getFullYear()}-{project.projectId}
                </p>
                <p className="text-sm">
                  {new Date().toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')}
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

          {/* Invoice Content */}
          <div className="p-4">
            {/* Customer Info */}
            <div className="mb-3 p-3 bg-gray-50 rounded border">
              <h3 className="text-sm font-bold mb-2 flex items-center">
                <Building className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'DA FATTURARE A:' : 'BILL TO:'}
              </h3>
              <div className="text-sm">
                <p className="font-bold">{company.companyName}</p>
                <p>{company.street} {company.streetNumber}, {company.postalCode} {company.city}</p>
                <p>{currentLanguage === 'it' ? 'P.IVA:' : 'VAT:'} {company.partitaIva}</p>
              </div>
            </div>

            {/* Invoice Items for SINGLE PROJECT */}
            <div className="mb-3">
              <table className="w-full border-collapse border border-gray-300">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="border border-gray-300 p-2 text-left text-base font-bold">
                      {currentLanguage === 'it' ? 'Descrizione' : 'Description'}
                    </th>
                    <th className="border border-gray-300 p-2 text-center text-base font-bold w-16">
                      {currentLanguage === 'it' ? 'Q.tà' : 'Qty'}
                    </th>
                    <th className="border border-gray-300 p-2 text-right text-base font-bold w-24">
                      {currentLanguage === 'it' ? 'Prezzo' : 'Price'}
                    </th>
                    <th className="border border-gray-300 p-2 text-right text-base font-bold w-24">
                      {currentLanguage === 'it' ? 'Totale' : 'Total'}
                    </th>
                  </tr>
                </thead>
                <tbody className="text-base">
                  {/* Blockchain costs */}
                  <tr>
                    <td className="border border-gray-300 p-2">
                      <div className="font-semibold text-base">
                        {currentLanguage === 'it' ? 'Setup Blockchain & ID Digitale' : 'Blockchain Setup & Digital ID'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-center font-mono text-base">1</td>
                    <td className="border border-gray-300 p-2 text-right font-mono text-base">€12.00</td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base">€{costs.blockchainSetup.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-2">
                      <div className="font-semibold text-base">
                        {currentLanguage === 'it' ? 'Utilizzo Blockchain (12 mesi)' : 'Blockchain Usage (12 months)'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-center font-mono text-base">12</td>
                    <td className="border border-gray-300 p-2 text-right font-mono text-base">€2.50</td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base">€{costs.blockchainUsage.toFixed(2)}</td>
                  </tr>

                  {/* Project specific cost */}
                  {projectType === 'renewable' ? (
                    <tr>
                      <td className="border border-gray-300 p-2">
                        <div className="font-semibold text-base">{currentLanguage === 'it' ? 'ONERI ISTRUTTORI' : 'PROCESSING FEES'} - {project.projectId}</div>
                        <div className="text-sm text-gray-600">{project.plantType?.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())} - {project.plantPowerKw} kW</div>
                      </td>
                      <td className="border border-gray-300 p-2 text-center font-mono text-base">{project.plantPowerKw}</td>
                      <td className="border border-gray-300 p-2 text-right font-mono text-base">
                        €{(costs.projectCosts / project.plantPowerKw).toFixed(2)}/kW
                      </td>
                      <td className="border border-gray-300 p-2 text-right font-mono font-bold text-base">€{costs.projectCosts.toFixed(2)}</td>
                    </tr>
                  ) : (
                    <tr>
                      <td className="border border-gray-300 p-2">
                        <div className="font-semibold text-base">{currentLanguage === 'it' ? 'ONERI ISTRUTTORI' : 'PROCESSING FEES'} - {project.projectId}</div>
                        <div className="text-sm text-gray-600">
                          {currentLanguage === 'it' ? 'Compensazione Ambientale' : 'Environmental Compensation'} - {actualSurfaceHa.toFixed(2)} ha
                        </div>
                      </td>
                      <td className="border border-gray-300 p-2 text-center font-mono">{actualSurfaceHa.toFixed(2)}</td>
                      <td className="border border-gray-300 p-2 text-right font-mono">
                        €{actualSurfaceHa > 0 ? (costs.projectCosts / actualSurfaceHa).toFixed(2) : '0.00'}/ha
                      </td>
                      <td className="border border-gray-300 p-2 text-right font-mono font-bold">€{costs.projectCosts.toFixed(2)}</td>
                    </tr>
                  )}

                  {/* Blockchain discount */}
                  <tr className="bg-green-50">
                    <td className="border border-gray-300 p-2" colSpan={3}>
                      <div className="font-semibold text-green-800">
                        {currentLanguage === 'it' ? 'REGALO MEMBRI FAGRI - Blockchain gratuito primo anno' : 'FAGRI MEMBERS GIFT - Free blockchain first year'}
                      </div>
                    </td>
                    <td className="border border-gray-300 p-2 text-right font-mono font-bold text-green-800">
                      -€{Math.abs(costs.blockchainDiscount).toFixed(2)}
                    </td>
                  </tr>

                  {/* Totals */}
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

            {/* Payment Instructions */}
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
                  <span className="font-mono text-sm">{project.projectId}</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}