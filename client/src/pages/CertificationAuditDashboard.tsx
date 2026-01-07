import { useState, useRef, useEffect } from "react";
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  ArrowLeft, Building, Leaf, Zap, MapPin, FileText, Calculator, 
  Receipt, Award, CheckCircle, CheckCircle2, Clock, AlertCircle, Download,
  User, Calendar, Globe, ExternalLink, Info, Shield, X, ZoomIn, Camera, Link2, Scale,
  MessageSquare, Upload, Euro, FileSignature, Loader2, Search, ChevronLeft, ChevronRight
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { format } from "date-fns";

import certificationLandscape from "@/assets/certification_landscape.png";
import suoloESaluteLogo from "@/assets/suolo_e_salute_logo.png";
import italyGlobeWatermark from "@/assets/d9c75134-c9dc-4ca8-8b76-3ab7924081c3_1766840280416.jpg";
import securityPattern from "@/assets/security_pattern.png";
import fagriLogoWhite from "@/assets/FAGRI-White_1766856092396.png";
import CleanCertificateView from "@/components/CleanCertificateView";
import { useToast } from "@/hooks/use-toast";

interface CropBreakdownItem {
  count: number;
  totalSurface: number;
  usableSurface: number;
  totalCO2: number;
  totalPlants: number;
  isPerPlant: boolean;
  baseRate: number;
}

interface ProjectAuditData {
  project: {
    id: string;
    projectCode: string;
    projectType: string;
    status: string;
    createdAt: string;
    displayName: string;
    latitude?: number | null;
    longitude?: number | null;
    region?: string | null;
    province?: string | null;
    location?: string | null;
    photos?: Array<{
      id: string;
      fileName: string;
      filePath: string;
      description?: string;
    }>;
    // Carbon Farming specific fields
    farmingMethod?: string;
    // Shared field for both project types
    projectDurationYears?: number;
    // Renewable Energy specific fields
    plantType?: string;
    plantPowerKw?: number;
    gridConnectionDate?: string;
    siteLocation?: string;
    siteProvince?: string;
    siteRegion?: string;
    siteLatitude?: string;
    siteLongitude?: string;
  };
  company: {
    id: string;
    name: string;
    vatNumber: string;
    address: string;
    region: string;
    representativeName: string;
    representativeEmail: string;
    phone?: string | null;
  };
  parcels: Array<{
    id: string;
    parcelNumber: string;
    cropType: string;
    surfaceHa: number;
    co2Absorption: number;
    plantCount?: number;
    municipality?: string;
  }>;
  calculations: {
    totalSurfaceHa: number;
    totalCO2Absorption: number;
    grossCO2?: number;
    safetyDeduction?: number;
    guaranteeDeduction?: number;
    safetyFactor: number;
    fondoGaranzia: number;
    netCO2: number;
    cropBreakdown?: Record<string, CropBreakdownItem>;
    parcelCount?: number;
    nineYearTotal?: number;
    carbonCredits?: number;
  };
  documents: Array<{
    id: string;
    name: string;
    type: string;
    uploadedAt: string;
    url: string;
  }>;
  certificationStatus: {
    status: string;
    lastUpdated: string;
    inspector: string;
  };
}

export default function CertificationAuditDashboard() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [showStandardDialog, setShowStandardDialog] = useState(false);
  const [showSatelliteModal, setShowSatelliteModal] = useState(false);
  const [satelliteModalType, setSatelliteModalType] = useState<'close' | 'wide'>('close');
  const [showSafetyFactorDialog, setShowSafetyFactorDialog] = useState(false);
  const [showGuaranteeFundDialog, setShowGuaranteeFundDialog] = useState(false);
  const [showFarmingMethodDialog, setShowFarmingMethodDialog] = useState(false);
  const [showESGDialog, setShowESGDialog] = useState(false);
  const [showGreenDealDialog, setShowGreenDealDialog] = useState(false);
  const [showKYCCertificateModal, setShowKYCCertificateModal] = useState(false);
  const [showConformityCertificateModal, setShowConformityCertificateModal] = useState(false);
  const [previewCertificate, setPreviewCertificate] = useState<any>(null);
  const [isLoadingKYCCert, setIsLoadingKYCCert] = useState(false);
  const [isLoadingFagriCert, setIsLoadingFagriCert] = useState(false);
  const [showCO2CreditModal, setShowCO2CreditModal] = useState(false);
  const [selectedCreditNumber, setSelectedCreditNumber] = useState<number | null>(null);
  const [creditQRCode, setCreditQRCode] = useState<string>('');
  const [creditSearchQuery, setCreditSearchQuery] = useState('');
  const [creditCurrentPage, setCreditCurrentPage] = useState(1);
  const CREDITS_PER_PAGE = 50;
  const co2CertificateRef = useRef<HTMLDivElement>(null);
  
  // Download CO2 Certificate as PNG
  const downloadCO2CertificateAsPNG = async () => {
    if (!co2CertificateRef.current) return;
    
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const element = co2CertificateRef.current;
      const originalWidth = element.offsetWidth;
      
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        allowTaint: true,
        width: originalWidth,
        windowWidth: originalWidth
      });
      
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          const projectCode = auditData?.project?.projectCode || 'PROJ';
          const creditNum = selectedCreditNumber || 1;
          link.download = `CO2_Certificate_${projectCode}_${String(creditNum).padStart(5, '0')}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
      }, 'image/png');
    } catch (error) {
      console.error('Error downloading CO2 certificate:', error);
    }
  };
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const receiptInputRef = useRef<HTMLInputElement>(null);
  
  // Support both route patterns: /certification/:projectId and /certification/audit/:projectId
  const [, auditParams] = useRoute("/certification/audit/:projectId");
  const [, simpleParams] = useRoute("/certification/:projectId");
  
  const projectId = auditParams?.projectId || simpleParams?.projectId;
  
  // Extract type parameter from URL query string
  const urlParams = new URLSearchParams(window.location.search);
  const projectType = urlParams.get('type') || 'carbon_farming';

  // Determine if user is certification staff or project owner
  const isCertificationStaff = ['certification_director', 'certification_manager', 'certification_inspector', 'certification_team'].includes(user?.role || '');
  const isProjectOwner = user?.role === 'company_owner' || user?.role === 'team';

  const { data: auditData, isLoading, error } = useQuery<ProjectAuditData>({
    queryKey: ['/api/certification/audit', projectId, projectType],
    queryFn: async () => {
      const response = await fetch(`/api/certification/audit/${projectId}?type=${projectType}`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch audit data');
      }
      return response.json();
    },
    enabled: !!projectId,
  });

  // Generate QR code when credit modal opens
  useEffect(() => {
    if (showCO2CreditModal && selectedCreditNumber && auditData?.project?.projectCode) {
      const certificateId = `${auditData.project.projectCode}-${String(selectedCreditNumber).padStart(5, '0')}`;
      const explorerUrl = `https://mainnet.g8chain.com/certificate/${certificateId}`;
      QRCode.toDataURL(explorerUrl, {
        width: 80,
        margin: 1,
        color: { dark: '#1e3a5f', light: '#ffffff' }
      }).then(url => setCreditQRCode(url)).catch(() => setCreditQRCode(''));
    }
  }, [showCO2CreditModal, selectedCreditNumber, auditData?.project?.projectCode]);

  // Query for payment receipt info
  const { data: receiptInfo } = useQuery<{
    hasReceipt: boolean;
    receipt?: {
      fileName: string;
      uploadedAt: string;
      uploadedBy: string;
    };
  }>({
    queryKey: ['/api/certification/audit', projectType, projectId, 'receipt'],
    queryFn: async () => {
      const response = await fetch(`/api/certification/audit/${projectType}/${projectId}/receipt`, {
        credentials: 'include'
      });
      if (!response.ok) {
        return { hasReceipt: false };
      }
      return response.json();
    },
    enabled: !!projectId && !!projectType,
  });

  // Mutation for uploading receipt
  const uploadReceiptMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('receipt', file);
      
      const response = await fetch(`/api/certification/audit/${projectType}/${projectId}/receipt`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to upload receipt');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: currentLanguage === 'it' ? 'Ricevuta caricata' : 'Receipt uploaded',
        description: currentLanguage === 'it' 
          ? 'La ricevuta di pagamento è stata caricata con successo' 
          : 'Payment receipt has been uploaded successfully',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/certification/audit', projectType, projectId, 'receipt'] });
    },
    onError: (error: Error) => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Handle receipt file selection
  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadReceiptMutation.mutate(file);
    }
    // Reset input so same file can be re-selected
    if (receiptInputRef.current) {
      receiptInputRef.current.value = '';
    }
  };

  const handleBack = () => {
    if (isCertificationStaff) {
      navigate('/my-assignments');
    } else {
      // Project owner - go back to company page
      window.history.back();
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full" />
        </div>
      </Layout>
    );
  }

  if (error || !auditData) {
    return (
      <Layout>
        <div className="space-y-6">
          <Button variant="ghost" onClick={handleBack} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            {currentLanguage === 'it' ? 'Torna agli Incarichi' : 'Back to Assignments'}
          </Button>
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="py-8 text-center">
              <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
              <p className="text-amber-700">
                {currentLanguage === 'it' 
                  ? 'Dati del progetto non disponibili. API in fase di sviluppo.' 
                  : 'Project data not available. API under development.'}
              </p>
              <p className="text-sm text-amber-600 mt-2">Project ID: {projectId}</p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  // Unified coordinate access for both Carbon Farming and Renewable Energy projects
  const getProjectCoordinates = () => {
    if (auditData?.project?.projectType === 'carbon_farming') {
      return {
        latitude: auditData.project.latitude,
        longitude: auditData.project.longitude
      };
    } else {
      // Renewable Energy - convert string to number
      const lat = auditData?.project?.siteLatitude ? parseFloat(auditData.project.siteLatitude) : null;
      const lng = auditData?.project?.siteLongitude ? parseFloat(auditData.project.siteLongitude) : null;
      return { latitude: lat, longitude: lng };
    }
  };
  
  const projectCoords = getProjectCoordinates();
  const hasCoordinates = projectCoords.latitude != null && projectCoords.longitude != null;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={handleBack} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            {currentLanguage === 'it' ? 'Torna agli Incarichi' : 'Back to Assignments'}
          </Button>
          <Badge className={`${
            auditData.certificationStatus?.status === 'completed' 
              ? 'bg-emerald-100 text-emerald-700' 
              : auditData.certificationStatus?.status === 'in_progress'
              ? 'bg-blue-100 text-blue-700'
              : 'bg-slate-100 text-slate-700'
          }`}>
            {auditData.certificationStatus?.status === 'completed' 
              ? (currentLanguage === 'it' ? 'Completato' : 'Completed')
              : auditData.certificationStatus?.status === 'in_progress'
              ? (currentLanguage === 'it' ? 'In Corso' : 'In Progress')
              : (currentLanguage === 'it' ? 'Da Iniziare' : 'Not Started')}
          </Badge>
        </div>

        {/* Hero Section with Landscape Image */}
        <div className="relative rounded-xl overflow-hidden shadow-lg">
          <img 
            src={certificationLandscape} 
            alt="Certification Landscape" 
            className="w-full h-48 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-transparent">
            <div className="p-6 h-full flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                    {auditData?.project?.projectType === 'carbon_farming' ? (
                      <Leaf className="w-8 h-8 text-white" />
                    ) : (
                      <Zap className="w-8 h-8 text-white" />
                    )}
                  </div>
                  <div>
                    <h1 className="text-2xl font-bold text-white">{auditData.project?.projectCode || 'N/A'}</h1>
                    <p className="text-white/80">{auditData.project?.displayName || 'Certification Audit'}</p>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                  <div className="text-xs text-white/70 mb-1">{currentLanguage === 'it' ? 'Azienda' : 'Company'}</div>
                  <div className="font-semibold text-white">{auditData.company?.name || 'N/A'}</div>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                  <div className="text-xs text-white/70 mb-1">{currentLanguage === 'it' ? 'Regione' : 'Region'}</div>
                  <div className="font-semibold text-white">{auditData.company?.region || 'N/A'}</div>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-lg p-3">
                  <div className="text-xs text-white/70 mb-1">{currentLanguage === 'it' ? 'Tipo Progetto' : 'Project Type'}</div>
                  <div className="font-semibold text-white">
                    {auditData?.project?.projectType === 'carbon_farming' ? 'Carbon Farming' : 'Renewable Energy'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Certification Standard Info Card */}
        <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-white">
          <CardContent className="py-5">
            <div className="flex items-start justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-emerald-100 rounded-xl">
                  <Shield className="w-6 h-6 text-emerald-700" />
                </div>
                <div className="space-y-2">
                  <h3 className="font-semibold text-slate-800">
                    {currentLanguage === 'it' ? 'Standard di Certificazione EUFD2025-001' : 'EUFD2025-001 Certification Standard'}
                  </h3>
                  <p className="text-sm text-slate-600 max-w-2xl">
                    {currentLanguage === 'it' 
                      ? 'Il nostro processo di certificazione segue lo standard EUFD2025-001 per la verifica e certificazione dei crediti di carbonio. Questo standard definisce i requisiti per il calcolo delle emissioni CO₂, le metodologie di assorbimento, e i processi di verifica indipendente conformi alle normative ISO 14064-1:2018 e ISO 14067:2018.'
                      : 'Our certification process follows the EUFD2025-001 standard for carbon credit verification and certification. This standard defines requirements for CO₂ emission calculations, absorption methodologies, and independent verification processes compliant with ISO 14064-1:2018 and ISO 14067:2018 regulations.'}
                  </p>
                  <div className="flex items-center gap-3 pt-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      onClick={() => setShowStandardDialog(true)}
                      data-testid="btn-view-standard"
                    >
                      <FileText className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Visualizza Standard EUFD2025-001' : 'View EUFD2025-001 Standard'}
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="gap-2 border-blue-300 text-blue-700 hover:bg-blue-50"
                      onClick={() => {
                        const projectType = auditData?.project?.projectType;
                        const projectId = auditData?.project?.id;
                        const companyId = auditData?.company?.id;
                        if (projectType === 'carbon_farming') {
                          navigate(`/companies/${companyId}/carbon-farming-projects/${projectId}`);
                        } else {
                          navigate(`/companies/${companyId}/renewable-energy-projects/${projectId}`);
                        }
                      }}
                      data-testid="btn-project-details"
                    >
                      <ExternalLink className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Dettagli Progetto' : 'Project Details'}
                    </Button>
                  </div>
                </div>
              </div>
              <img 
                src={suoloESaluteLogo} 
                alt="Suolo e Salute - Organismo di Controllo" 
                className="h-20 w-auto hidden lg:block"
              />
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid grid-cols-5 w-full">
            <TabsTrigger value="overview" className="gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Processo' : 'Process'}
            </TabsTrigger>
            <TabsTrigger value="begleitschreiben" className="gap-2">
              <FileText className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Profilo Certificato' : 'Certificate Profile'}
            </TabsTrigger>
            <TabsTrigger value="calculations" className="gap-2">
              <Calculator className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Calcoli' : 'Calculations'}
            </TabsTrigger>
            <TabsTrigger value="documents" className="gap-2">
              <FileText className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Documenti e Comunicazione' : 'Documents & Communication'}
            </TabsTrigger>
            <TabsTrigger value="certification" className="gap-2">
              <Award className="w-4 h-4" />
              {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Building className="w-5 h-5 text-blue-600" />
                    {currentLanguage === 'it' ? 'Informazioni Azienda' : 'Company Information'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-sm">
                    <div className="text-slate-500">{currentLanguage === 'it' ? 'Ragione Sociale' : 'Company Name'}</div>
                    <div className="font-medium">{auditData.company?.name || 'N/A'}</div>
                  </div>
                  <div className="text-sm">
                    <div className="text-slate-500">{currentLanguage === 'it' ? 'Partita IVA' : 'VAT Number'}</div>
                    <div className="font-medium">{auditData.company?.vatNumber || 'N/A'}</div>
                  </div>
                  <div className="text-sm">
                    <div className="text-slate-500">{currentLanguage === 'it' ? 'Indirizzo' : 'Address'}</div>
                    <div className="font-medium">{auditData.company?.address || 'N/A'}</div>
                  </div>
                  <div className="text-sm">
                    <div className="text-slate-500">{currentLanguage === 'it' ? 'Rappresentante' : 'Representative'}</div>
                    <div className="font-medium">{auditData.company?.representativeName || 'N/A'}</div>
                  </div>
                  <div className="text-sm">
                    <div className="text-slate-500">Email</div>
                    <div className="font-medium">{auditData.company?.representativeEmail || 'N/A'}</div>
                  </div>
                  <div className="text-sm">
                    <div className="text-slate-500">{currentLanguage === 'it' ? 'Telefono' : 'Phone'}</div>
                    <div className="font-medium">{auditData.company?.phone || 'N/A'}</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-red-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg text-red-700">
                    <Clock className="w-5 h-5 text-red-600" />
                    {currentLanguage === 'it' ? 'Stato Certificazione' : 'Certification Status'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Dialog>
                    <DialogTrigger asChild>
                      <div className="flex items-center gap-3 p-3 bg-white border border-emerald-300 rounded-lg cursor-pointer hover:bg-emerald-50 transition-colors" data-testid="container-document-verification">
                        <CheckCircle className="w-5 h-5 text-emerald-600" />
                        <div className="flex-1">
                          <div className="font-medium text-emerald-800">{currentLanguage === 'it' ? 'Verifica Documenti' : 'Document Verification'}</div>
                          <div className="text-xs text-emerald-600">{currentLanguage === 'it' ? 'In Corso' : 'In Progress'}</div>
                        </div>
                        <Info className="w-4 h-4 text-emerald-500" />
                      </div>
                    </DialogTrigger>
                    <DialogContent className="max-w-md [&>button]:hidden">
                      <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-emerald-800">
                          <CheckCircle className="w-5 h-5 text-emerald-600" />
                          {currentLanguage === 'it' ? 'Verifica Documenti in Corso' : 'Document Verification in Progress'}
                        </DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 pt-2">
                        <p className="text-slate-700">
                          {currentLanguage === 'it' 
                            ? 'Il progetto è stato assegnato a un ispettore Suolo e Salute. La pianificazione dell\'audit è in corso.'
                            : 'The project has been assigned to a Suolo e Salute inspector. Audit planning is in progress.'}
                        </p>
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                          <p className="text-sm text-amber-800">
                            {currentLanguage === 'it' 
                              ? 'Vi chiediamo cortesemente un po\' di pazienza a causa dell\'elevato numero di richieste e del periodo festivo. Sarete contattati appena possibile.'
                              : 'We kindly ask for your patience due to the high volume of requests and the holiday period. You will be contacted as soon as possible.'}
                          </p>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-center">
                          <p className="text-emerald-700 font-medium">
                            {currentLanguage === 'it' 
                              ? 'Il team di Fagri Digital vi augura Buon Natale e un felice Anno Nuovo!'
                              : 'The Fagri Digital team wishes you Merry Christmas and a Happy New Year!'}
                          </p>
                        </div>
                      </div>
                      <div className="pt-4 flex justify-end">
                        <DialogClose asChild>
                          <Button variant="outline" className="border-emerald-500 text-emerald-700 hover:bg-emerald-50 bg-white">
                            {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
                          </Button>
                        </DialogClose>
                      </div>
                    </DialogContent>
                  </Dialog>
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-slate-400" />
                    <div>
                      <div className="font-medium">{currentLanguage === 'it' ? 'Verifica Calcoli EUFD2025-001' : 'EUFD2025-001 Calculation Verification'}</div>
                      <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Da completare' : 'To be completed'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-slate-400" />
                    <div>
                      <div className="font-medium">{currentLanguage === 'it' ? 'Ispezione in Loco' : 'On-site Inspection'}</div>
                      <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Da completare' : 'To be completed'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-slate-400" />
                    <div>
                      <div className="font-medium">{currentLanguage === 'it' ? 'Emissione Certificato di Conformità' : 'Conformity Certificate Issuance'}</div>
                      <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Da completare' : 'To be completed'}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="begleitschreiben">
            <div className="space-y-6">
              {/* Header */}
              <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-white">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-emerald-600" />
                    {currentLanguage === 'it' ? 'Testo Accompagnatorio Certificato' : 'Certificate Accompanying Text'}
                  </CardTitle>
                  <p className="text-sm text-slate-600">
                    {currentLanguage === 'it' 
                      ? 'Questo testo accompagnerà il certificato sulla piattaforma NFT e sarà visibile ai compratori.'
                      : 'This text will accompany the certificate on the NFT platform and will be visible to buyers.'}
                  </p>
                </CardHeader>
              </Card>

              {/* Section 1: Company & Region */}
              <Card>
                <CardHeader className="bg-slate-50 border-b">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building className="w-4 h-4 text-blue-600" />
                    {currentLanguage === 'it' ? '1. Azienda e Regione' : '1. Company & Region'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  {/* Company Info */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-bold text-lg text-slate-800">{auditData.company?.name || 'Azienda'}</h3>
                    <p className="text-slate-600 flex items-center gap-1">
                      📍 {auditData.company?.region || auditData.project?.region || (currentLanguage === 'it' ? 'Italia' : 'Italy')}, {currentLanguage === 'it' ? 'Italia' : 'Italy'}
                    </p>
                    
                    {/* Location Details */}
                    {auditData.project?.location && (
                      <p className="text-sm text-slate-500 mt-1">{auditData.project.location}</p>
                    )}
                    
                    {/* Coordinates */}
                    {hasCoordinates && (
                      <div className="mt-3 p-3 bg-white rounded-lg border border-blue-100">
                        <div className="text-xs text-slate-500 mb-1">{currentLanguage === 'it' ? 'Coordinate GPS' : 'GPS Coordinates'}</div>
                        <div className="font-mono text-sm text-slate-700">
                          {projectCoords.latitude!.toFixed(6)}° N, {projectCoords.longitude!.toFixed(6)}° E
                        </div>
                      </div>
                    )}
                    
                    {/* Region Description */}
                    <div className="mt-3 text-slate-700">
                      {(auditData.company?.region || auditData.project?.region) === 'Puglia' && (
                        <p>{currentLanguage === 'it' 
                          ? 'La Puglia, con il suo clima mediterraneo e oltre 300 giorni di sole all\'anno, offre condizioni ideali per l\'agricoltura sostenibile.'
                          : 'Puglia, with its Mediterranean climate and over 300 sunny days per year, offers ideal conditions for sustainable agriculture.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Toscana' && (
                        <p>{currentLanguage === 'it'
                          ? 'La Toscana unisce dolci colline a una lunga tradizione di gestione responsabile del territorio.'
                          : 'Tuscany combines gentle hills with a long tradition of responsible land management.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Sicilia' && (
                        <p>{currentLanguage === 'it'
                          ? 'La Sicilia, la più grande isola del Mediterraneo, si distingue per le diverse possibilità di coltivazione e un clima mite.'
                          : 'Sicily, the largest island in the Mediterranean, stands out for its diverse cultivation possibilities and mild climate.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Lombardia' && (
                        <p>{currentLanguage === 'it'
                          ? 'La Lombardia unisce pianure fertili a influenze alpine e una forte tradizione agricola.'
                          : 'Lombardy combines fertile plains with alpine influences and a strong agricultural tradition.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Veneto' && (
                        <p>{currentLanguage === 'it'
                          ? 'Il Veneto offre dalla costa adriatica alle Alpi zone di coltivazione varie con condizioni di crescita ottimali.'
                          : 'Veneto offers from the Adriatic coast to the Alps varied cultivation areas with optimal growing conditions.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Emilia-Romagna' && (
                        <p>{currentLanguage === 'it'
                          ? 'L\'Emilia-Romagna è considerata una delle regioni agricole più fertili d\'Europa con suoli e condizioni climatiche ideali.'
                          : 'Emilia-Romagna is considered one of the most fertile agricultural regions in Europe with ideal soils and climate conditions.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Piemonte' && (
                        <p>{currentLanguage === 'it'
                          ? 'Il Piemonte unisce influenze alpine a valli fertili e una cultura agricola ricca di tradizione.'
                          : 'Piedmont combines alpine influences with fertile valleys and a tradition-rich agricultural culture.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Campania' && (
                        <p>{currentLanguage === 'it'
                          ? 'La Campania beneficia di suoli vulcanici e clima mediterraneo per un\'agricoltura diversificata.'
                          : 'Campania benefits from volcanic soils and Mediterranean climate for diverse agriculture.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Calabria' && (
                        <p>{currentLanguage === 'it'
                          ? 'La Calabria, situata tra due mari, offre un clima mite tutto l\'anno per una produzione sostenibile.'
                          : 'Calabria, located between two seas, offers a mild climate year-round for sustainable production.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Sardegna' && (
                        <p>{currentLanguage === 'it'
                          ? 'La Sardegna unisce natura incontaminata ad agricoltura tradizionale su una delle più grandi isole del Mediterraneo.'
                          : 'Sardinia combines unspoiled nature with traditional agriculture on one of the largest Mediterranean islands.'}</p>
                      )}
                      {(auditData.company?.region || auditData.project?.region) === 'Lazio' && (
                        <p>{currentLanguage === 'it'
                          ? 'Il Lazio, con il suo clima mite e terreni vulcanici, offre condizioni eccellenti per l\'agricoltura sostenibile.'
                          : 'Lazio, with its mild climate and volcanic soils, offers excellent conditions for sustainable agriculture.'}</p>
                      )}
                      {!['Puglia', 'Toscana', 'Sicilia', 'Lombardia', 'Veneto', 'Emilia-Romagna', 'Piemonte', 'Campania', 'Calabria', 'Sardegna', 'Lazio'].includes(auditData.company?.region || auditData.project?.region || '') && (
                        <p>{currentLanguage === 'it'
                          ? 'Questa regione italiana offre condizioni ideali per la produzione agricola sostenibile.'
                          : 'This Italian region offers ideal conditions for sustainable agricultural production.'}</p>
                      )}
                    </div>
                  </div>
                  
                  {/* Satellite Images for Certification - Interactive (matching project overview) */}
                  {hasCoordinates ? (
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                        <Camera className="w-4 h-4" />
                        {currentLanguage === 'it' ? 'Immagini Satellitari per Certificazione' : 'Satellite Images for Certification'}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Vista Ravvicinata - INTERACTIVE */}
                        <div>
                          <div className="text-xs text-slate-500 mb-1">
                            {currentLanguage === 'it' ? 'Vista Ravvicinata' : 'Near View'}
                          </div>
                          <div 
                            className="border rounded-lg overflow-hidden bg-slate-50 cursor-pointer hover:shadow-lg hover:border-blue-300 transition-all duration-200"
                            onClick={() => {
                              setSatelliteModalType('close');
                              setShowSatelliteModal(true);
                            }}
                            title={currentLanguage === 'it' ? 'Clicca per visualizzazione interattiva' : 'Click for interactive view'}
                            data-testid="satellite-close-view"
                          >
                            <img 
                              src={`/api/screenshot?lat=${projectCoords.latitude}&lng=${projectCoords.longitude}&zoom=15&size=800x600&marker=true`}
                              alt={currentLanguage === 'it' ? 'Vista satellitare ravvicinata' : 'Detailed satellite view'}
                              className="w-full h-32 object-cover transition-transform duration-200"
                              loading="lazy"
                            />
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            {currentLanguage === 'it' ? 'Dettaglio ad alta risoluzione (15x zoom) - Clicca per interagire' : 'High resolution detail (15x zoom) - Click to interact'}
                          </p>
                        </div>

                        {/* Vista Panoramica - INTERACTIVE */}
                        <div>
                          <div className="text-xs text-slate-500 mb-1">
                            {currentLanguage === 'it' ? 'Vista Panoramica' : 'Panoramic View'}
                          </div>
                          <div 
                            className="border rounded-lg overflow-hidden bg-slate-50 cursor-pointer hover:shadow-lg hover:border-blue-300 transition-all duration-200"
                            onClick={() => {
                              setSatelliteModalType('wide');
                              setShowSatelliteModal(true);
                            }}
                            title={currentLanguage === 'it' ? 'Clicca per visualizzazione interattiva' : 'Click for interactive view'}
                            data-testid="satellite-wide-view"
                          >
                            <img 
                              src={`/api/screenshot?lat=${projectCoords.latitude}&lng=${projectCoords.longitude}&zoom=6&size=800x600&marker=true`}
                              alt={currentLanguage === 'it' ? 'Vista satellitare panoramica' : 'Panoramic satellite view'}
                              className="w-full h-32 object-cover transition-transform duration-200"
                              loading="lazy"
                            />
                          </div>
                          <p className="text-xs text-slate-400 mt-1">
                            {currentLanguage === 'it' ? 'Contesto regionale - Clicca per mappa interattiva' : 'Regional context - Click for interactive map'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-center text-slate-500">
                      <MapPin className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">
                        {currentLanguage === 'it' 
                          ? 'Coordinate GPS non disponibili per questo progetto'
                          : 'GPS coordinates not available for this project'}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Section 2: Project Data - Conditional by project type */}
              {auditData?.project?.projectType === 'carbon_farming' ? (
                <Card>
                  <CardHeader className="bg-slate-50 border-b">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Leaf className="w-4 h-4 text-emerald-600" />
                      {currentLanguage === 'it' ? '2. Dati del Progetto' : '2. Project Data'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                      <p className="text-slate-700">
                        {currentLanguage === 'it'
                          ? <><strong>{auditData.company?.name}</strong> coltiva <strong>{auditData.calculations?.totalSurfaceHa?.toFixed(2) || '0'} ettari</strong> di terreno agricolo. L'azienda contribuisce attivamente alla riduzione della CO₂.</>
                          : <><strong>{auditData.company?.name}</strong> cultivates <strong>{auditData.calculations?.totalSurfaceHa?.toFixed(2) || '0'} hectares</strong> of agricultural land. The farm actively contributes to CO₂ reduction.</>}
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Tipo Progetto' : 'Project Type'}</div>
                          <div className="font-semibold text-emerald-700">Carbon Farming</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">Standard</div>
                          <div className="font-semibold">EUFD2025-001</div>
                        </div>
                        <div 
                          className="bg-emerald-50 p-3 rounded-lg text-center cursor-pointer hover:bg-emerald-100 transition-colors border border-emerald-200"
                          onClick={() => setShowFarmingMethodDialog(true)}
                          data-testid="container-farming-method"
                        >
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Metodo Coltivazione' : 'Farming Method'}</div>
                          <div className="font-semibold capitalize text-emerald-700 underline decoration-dotted">
                            {auditData.project?.farmingMethod === 'organic' 
                              ? (currentLanguage === 'it' ? 'Biologico' : 'Organic')
                              : (currentLanguage === 'it' ? 'Convenzionale' : 'Conventional')}
                          </div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'CO₂ Netto/Anno' : 'Net CO₂/Year'}</div>
                          <div className="font-semibold text-emerald-700">{auditData.calculations?.netCO2?.toFixed(2) || '0'} t</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Superficie Totale' : 'Total Surface'}</div>
                          <div className="font-semibold">{auditData.calculations?.totalSurfaceHa?.toFixed(2) || '0'} ha</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Parcelle' : 'Parcels'}</div>
                          <div className="font-semibold">{auditData.calculations?.parcelCount || auditData.parcels?.length || 0}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Durata Progetto' : 'Project Duration'}</div>
                          <div className="font-semibold">{auditData.project?.projectDurationYears || 9} {currentLanguage === 'it' ? 'anni' : 'years'}</div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader className="bg-slate-50 border-b">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Zap className="w-4 h-4 text-blue-600" />
                      {currentLanguage === 'it' ? '2. Dati del Progetto' : '2. Project Data'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <p className="text-slate-700">
                        {currentLanguage === 'it'
                          ? <><strong>{auditData.company?.name}</strong> produce energia rinnovabile con un impianto da <strong>{auditData.project?.plantPowerKw || 0} kW</strong>. L'azienda contribuisce attivamente alla riduzione delle emissioni di CO₂.</>
                          : <><strong>{auditData.company?.name}</strong> produces renewable energy with a <strong>{auditData.project?.plantPowerKw || 0} kW</strong> plant. The company actively contributes to CO₂ emission reduction.</>}
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Tipo Progetto' : 'Project Type'}</div>
                          <div className="font-semibold text-blue-700">{currentLanguage === 'it' ? 'Energia Rinnovabile' : 'Renewable Energy'}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">Standard</div>
                          <div className="font-semibold">EUFD2025-001</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Tipo Impianto' : 'Plant Type'}</div>
                          <div className="font-semibold capitalize">
                            {(() => {
                              const pt = auditData.project?.plantType?.toLowerCase() || '';
                              const plantTypeTranslations: Record<string, { it: string; en: string }> = {
                                'solar': { it: 'Solare', en: 'Solar' },
                                'fotovoltaico': { it: 'Fotovoltaico', en: 'Photovoltaic' },
                                'solare_fotovoltaico': { it: 'Solare Fotovoltaico', en: 'Solar Photovoltaic' },
                                'wind': { it: 'Eolico', en: 'Wind' },
                                'eolico': { it: 'Eolico', en: 'Wind' },
                                'biomass': { it: 'Biomassa', en: 'Biomass' },
                                'biomassa': { it: 'Biomassa', en: 'Biomass' },
                                'hydro': { it: 'Idroelettrico', en: 'Hydroelectric' },
                                'idroelettrico': { it: 'Idroelettrico', en: 'Hydroelectric' },
                                'geothermal': { it: 'Geotermico', en: 'Geothermal' },
                                'geotermico': { it: 'Geotermico', en: 'Geothermal' },
                              };
                              const translation = plantTypeTranslations[pt];
                              return translation 
                                ? (currentLanguage === 'it' ? translation.it : translation.en)
                                : (auditData.project?.plantType || 'N/A');
                            })()}
                          </div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'CO₂ Evitata/Anno' : 'CO₂ Avoided/Year'}</div>
                          <div className="font-semibold text-blue-700">{auditData.calculations?.netCO2?.toFixed(2) || '0'} t</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Potenza Installata' : 'Installed Power'}</div>
                          <div className="font-semibold">{auditData.project?.plantPowerKw || 0} kW</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Durata Progetto' : 'Project Duration'}</div>
                          <div className="font-semibold">{auditData.project?.projectDurationYears || 0} {currentLanguage === 'it' ? 'anni' : 'years'}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg text-center">
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Connessione Rete' : 'Grid Connection'}</div>
                          <div className="font-semibold">
                            {auditData.project?.gridConnectionDate 
                              ? format(new Date(auditData.project.gridConnectionDate), 'dd/MM/yyyy')
                              : 'N/A'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Section 3: Methodology - Conditional by project type */}
              {auditData?.project?.projectType === 'carbon_farming' ? (
                <Card>
                  <CardHeader className="bg-slate-50 border-b">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-indigo-600" />
                      {currentLanguage === 'it' ? '3. Certificazione e Metodologia' : '3. Certification & Methodology'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                      <h4 className="font-semibold text-indigo-800 mb-2">
                        {currentLanguage === 'it' 
                          ? 'Certificato Carbon Farming – Fagri Digital Standard EUFD2025-001'
                          : 'Carbon Farming Certificate – Fagri Digital Standard EUFD2025-001'}
                      </h4>
                      <p className="text-sm text-slate-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'Questo certificato attesta la cattura verificata di CO₂ attraverso progetti di Carbon Farming, conforme agli standard internazionali ISO 14064-1:2018 e UNI EN ISO 14001:2015.'
                          : 'This certificate attests the verified capture of CO₂ through Carbon Farming projects, compliant with international standards ISO 14064-1:2018 and UNI EN ISO 14001:2015.'}
                      </p>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-white/60 rounded p-2">
                          <div className="font-medium text-indigo-700">{currentLanguage === 'it' ? 'Validità Certificato' : 'Certificate Validity'}</div>
                          <div className="text-slate-600">12 {currentLanguage === 'it' ? 'mesi dalla data di emissione' : 'months from issue date'}</div>
                        </div>
                        <div className="bg-white/60 rounded p-2">
                          <div className="font-medium text-indigo-700">{currentLanguage === 'it' ? 'Verifica' : 'Verification'}</div>
                          <div className="text-slate-600">{currentLanguage === 'it' ? 'Ispezione indipendente OdC' : 'Independent OdC inspection'}</div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-white border rounded-lg p-4">
                      <h5 className="font-medium text-slate-800 mb-2">{currentLanguage === 'it' ? 'Ambito di Applicazione:' : 'Scope of Application:'}</h5>
                      <p className="text-sm text-slate-600 mb-3">
                        {currentLanguage === 'it'
                          ? 'Realizzazione di colture come cereali (grano, orzo, mais, riso, segale, avena, farro, sorgo, miglio, colza, quinoa), ortaggi e piante foraggere, colture arboree (vigneti, oliveti, frutteti, caffè, cacao) o sistemi agroforestali (boschi).'
                          : 'Cultivation of crops such as cereals (wheat, barley, corn, rice, rye, oats, spelt, sorghum, millet, rapeseed, quinoa), vegetables and forage plants, tree crops (vineyards, olive groves, orchards, coffee, cocoa) or agroforestry systems (forests).'}
                      </p>
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                          <Leaf className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                          <div className="text-xs text-emerald-700">
                            {currentLanguage === 'it'
                              ? 'I progetti Carbon Farming contribuiscono attivamente alla rigenerazione del suolo, aumentando la sostanza organica e la biodiversità, migliorando la capacità di ritenzione idrica e la resilienza climatica delle aziende agricole.'
                              : 'Carbon Farming projects actively contribute to soil regeneration, increasing organic matter and biodiversity, improving water retention capacity and climate resilience of farms.'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border rounded-lg p-4">
                      <h5 className="font-medium text-slate-800 mb-2">{currentLanguage === 'it' ? 'Metodologia di Calcolo Scientifica:' : 'Scientific Calculation Methodology:'}</h5>
                      <p className="text-sm text-slate-600 mb-3">
                        {currentLanguage === 'it'
                          ? <>La cattura annuale di CO₂ viene calcolata per progetto – basata su superficie, tipo di coltura e durata del progetto. Un algoritmo scientifico consente sia la stima <strong>ex ante</strong> (previsione) che la misurazione <strong>ex post</strong> (verifica effettiva).</>
                          : <>Annual CO₂ capture is calculated per project – based on surface area, crop type and project duration. A scientific algorithm enables both <strong>ex ante</strong> estimation (forecast) and <strong>ex post</strong> measurement (actual verification).</>}
                      </p>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                        <div className="flex items-start gap-2">
                          <Award className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-blue-800 mb-1">
                              {currentLanguage === 'it' ? 'Validazione Accademica' : 'Academic Validation'}
                            </p>
                            <p className="text-xs text-blue-700">
                              {currentLanguage === 'it'
                                ? 'La metodologia è stata sviluppata e validata dalla Università della Tuscia (DAFNE - Dipartimento per la Innovazione nei Sistemi Biologici, Agroalimentari e Forestali), centro di eccellenza italiano nella ricerca agronomica e forestale con oltre 30 anni di esperienza nel settore.'
                                : 'The methodology was developed and validated by the University of Tuscia (DAFNE - Department for Innovation in Biological, Agri-food and Forestry Systems), an Italian center of excellence in agronomic and forestry research with over 30 years of experience in the sector.'}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-slate-50 rounded p-2 text-center">
                          <div className="font-semibold text-slate-700">{currentLanguage === 'it' ? 'Precisione' : 'Precision'}</div>
                          <div className="text-slate-500">{currentLanguage === 'it' ? 'Coltura-specifica' : 'Crop-specific'}</div>
                        </div>
                        <div className="bg-slate-50 rounded p-2 text-center">
                          <div className="font-semibold text-slate-700">{currentLanguage === 'it' ? 'Trasparenza' : 'Transparency'}</div>
                          <div className="text-slate-500">{currentLanguage === 'it' ? 'Formula verificabile' : 'Verifiable formula'}</div>
                        </div>
                        <div className="bg-slate-50 rounded p-2 text-center">
                          <div className="font-semibold text-slate-700">{currentLanguage === 'it' ? 'Tracciabilità' : 'Traceability'}</div>
                          <div className="text-slate-500">{currentLanguage === 'it' ? 'Blockchain G8Chain' : 'G8Chain Blockchain'}</div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <h5 className="font-medium text-amber-800 mb-2 flex items-center gap-2">
                        <Shield className="w-4 h-4" />
                        {currentLanguage === 'it' ? 'Garanzie per l\'Acquirente:' : 'Buyer Guarantees:'}
                      </h5>
                      <ul className="text-sm text-slate-700 space-y-2">
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                          <span>{currentLanguage === 'it' ? 'Ogni certificato è emesso solo dopo ispezione e verifica da parte di un Organismo di Certificazione (OdC) accreditato e indipendente.' : 'Each certificate is issued only after inspection and verification by an accredited and independent Certification Body (OdC).'}</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                          <span>{currentLanguage === 'it' ? 'I dati del progetto sono verificabili on-chain attraverso la tecnologia blockchain G8Chain, garantendo immutabilità e trasparenza totale.' : 'Project data is verifiable on-chain through G8Chain blockchain technology, ensuring immutability and total transparency.'}</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                          <span>{currentLanguage === 'it' ? 'Il 5% dei crediti è trattenuto nel Fondo di Garanzia per coprire eventuali rischi di inversione del carbonio.' : '5% of credits are held in the Guarantee Fund to cover potential carbon reversal risks.'}</span>
                        </li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader className="bg-slate-50 border-b">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-indigo-600" />
                      {currentLanguage === 'it' ? '3. Certificazione e Metodologia' : '3. Certification & Methodology'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-semibold text-blue-800 mb-2">
                        {currentLanguage === 'it' 
                          ? 'Certificato Energia Rinnovabile – Fagri Digital Standard EUFD2025-001'
                          : 'Renewable Energy Certificate – Fagri Digital Standard EUFD2025-001'}
                      </h4>
                      <p className="text-sm text-slate-700">
                        {currentLanguage === 'it'
                          ? 'Questo certificato attesta la riduzione di emissioni di CO₂ attraverso la produzione di energia da fonti rinnovabili.'
                          : 'This certificate attests the reduction of CO₂ emissions through renewable energy production.'}
                      </p>
                    </div>
                    
                    <div className="bg-white border rounded-lg p-4">
                      <h5 className="font-medium text-slate-800 mb-2">{currentLanguage === 'it' ? 'Ambito di Applicazione:' : 'Scope of Application:'}</h5>
                      {(() => {
                        const rawPlantType = auditData?.project?.plantType?.toLowerCase() || 'fotovoltaico';
                        const plantType = rawPlantType === 'solare_fotovoltaico' ? 'fotovoltaico' : rawPlantType;
                        const plantTypeContent: Record<string, { 
                          titleIt: string; titleEn: string;
                          descIt: string; descEn: string;
                          lawIt: string; lawEn: string;
                          directiveTextIt: string; directiveTextEn: string;
                        }> = {
                          'fotovoltaico': {
                            titleIt: 'Impianto Fotovoltaico',
                            titleEn: 'Photovoltaic Plant',
                            descIt: 'Produzione di energia elettrica pulita attraverso la conversione diretta della radiazione solare mediante pannelli fotovoltaici. Questa tecnologia rappresenta una delle soluzioni più efficaci per la transizione energetica verso fonti rinnovabili.',
                            descEn: 'Clean electricity production through direct conversion of solar radiation using photovoltaic panels. This technology represents one of the most effective solutions for the energy transition towards renewable sources.',
                            lawIt: 'Direttiva UE 2018/2001 (RED II) Art. 2 § 1 • D.Lgs. 199/2021',
                            lawEn: 'EU Directive 2018/2001 (RED II) Art. 2 § 1 • D.Lgs. 199/2021',
                            directiveTextIt: '"Energia da fonti rinnovabili" o "energia rinnovabile": energia proveniente da fonti non fossili rinnovabili, vale a dire energia solare, compresa quella termica e fotovoltaica. Gli Stati membri provvedono affinché la quota di energia da fonti rinnovabili nel consumo finale lordo di energia dell\'Unione sia almeno pari al 32% nel 2030.',
                            directiveTextEn: '"Energy from renewable sources" or "renewable energy" means energy from renewable non-fossil sources, namely solar energy, including solar thermal and photovoltaic. Member States shall ensure that the share of energy from renewable sources in the Union\'s gross final consumption is at least 32% in 2030.'
                          },
                          'eolico': {
                            titleIt: 'Impianto Eolico',
                            titleEn: 'Wind Farm',
                            descIt: 'Produzione di energia elettrica pulita attraverso la conversione dell\'energia cinetica del vento mediante aerogeneratori. L\'energia eolica è una delle fonti rinnovabili a più rapida crescita in Europa.',
                            descEn: 'Clean electricity production through conversion of wind kinetic energy using wind turbines. Wind energy is one of the fastest-growing renewable sources in Europe.',
                            lawIt: 'Direttiva UE 2018/2001 (RED II) Art. 2 § 1 • PNIEC 2030',
                            lawEn: 'EU Directive 2018/2001 (RED II) Art. 2 § 1 • PNIEC 2030',
                            directiveTextIt: '"Energia da fonti rinnovabili" comprende l\'energia eolica, sia onshore che offshore. L\'energia eolica rappresenta una risorsa strategica per il raggiungimento degli obiettivi climatici europei, contribuendo alla riduzione delle emissioni di gas serra e alla sicurezza energetica.',
                            directiveTextEn: '"Energy from renewable sources" includes wind energy, both onshore and offshore. Wind energy represents a strategic resource for achieving European climate targets, contributing to greenhouse gas emission reduction and energy security.'
                          },
                          'biomassa': {
                            titleIt: 'Centrale a Biomassa',
                            titleEn: 'Biomass Power Station',
                            descIt: 'Produzione di energia elettrica attraverso la combustione controllata di materiali organici rinnovabili. La biomassa contribuisce all\'economia circolare valorizzando residui agricoli e forestali.',
                            descEn: 'Electricity production through controlled combustion of renewable organic materials. Biomass contributes to the circular economy by utilizing agricultural and forestry residues.',
                            lawIt: 'Direttiva UE 2018/2001 (RED II) Art. 29 - Criteri di sostenibilità',
                            lawEn: 'EU Directive 2018/2001 (RED II) Art. 29 - Sustainability Criteria',
                            directiveTextIt: 'L\'energia prodotta da biomassa solida rispetta i criteri di sostenibilità di cui all\'Art. 29. La biomassa deve provenire da fonti sostenibili certificate e garantire una riduzione delle emissioni di gas serra di almeno il 70% rispetto ai combustibili fossili di riferimento.',
                            directiveTextEn: 'Energy produced from solid biomass shall comply with sustainability criteria set out in Art. 29. Biomass must come from certified sustainable sources and guarantee a greenhouse gas emission reduction of at least 70% compared to reference fossil fuels.'
                          },
                          'idroelettrico': {
                            titleIt: 'Impianto Idroelettrico',
                            titleEn: 'Hydroelectric Plant',
                            descIt: 'Produzione di energia elettrica pulita attraverso lo sfruttamento dell\'energia potenziale e cinetica dell\'acqua. L\'energia idroelettrica è la fonte rinnovabile più consolidata, affidabile e programmabile.',
                            descEn: 'Clean electricity production through harnessing the potential and kinetic energy of water. Hydroelectric energy is the most established, reliable and programmable renewable source.',
                            lawIt: 'Direttiva UE 2018/2001 (RED II) Art. 2 § 1 • Direttiva 2000/60/CE',
                            lawEn: 'EU Directive 2018/2001 (RED II) Art. 2 § 1 • Directive 2000/60/EC',
                            directiveTextIt: '"Energia da fonti rinnovabili" comprende l\'energia idraulica. La produzione di energia idroelettrica deve rispettare la Direttiva Quadro sulle Acque (2000/60/CE) che garantisce la protezione e il miglioramento dello stato degli ecosistemi acquatici, promuovendo un uso sostenibile delle risorse idriche.',
                            directiveTextEn: '"Energy from renewable sources" includes hydropower. Hydroelectric energy production must comply with the Water Framework Directive (2000/60/EC) which ensures the protection and improvement of aquatic ecosystems, promoting sustainable use of water resources.'
                          },
                          'geotermico': {
                            titleIt: 'Impianto Geotermico',
                            titleEn: 'Geothermal Plant',
                            descIt: 'Produzione di energia elettrica attraverso lo sfruttamento del calore naturale della Terra. L\'energia geotermica offre una fonte di energia rinnovabile continua e a basse emissioni.',
                            descEn: 'Electricity production through harnessing the natural heat of the Earth. Geothermal energy provides a continuous, low-emission renewable energy source.',
                            lawIt: 'Direttiva UE 2018/2001 (RED II) Art. 2 § 1 • D.Lgs. 22/2010',
                            lawEn: 'EU Directive 2018/2001 (RED II) Art. 2 § 1 • D.Lgs. 22/2010',
                            directiveTextIt: '"Energia da fonti rinnovabili" comprende l\'energia geotermica. La geotermia rappresenta una fonte di energia a emissioni quasi zero che sfrutta il calore naturale della Terra, disponibile 24 ore su 24 indipendentemente dalle condizioni meteorologiche.',
                            directiveTextEn: '"Energy from renewable sources" includes geothermal energy. Geothermal represents a near-zero emission energy source that harnesses the Earth\'s natural heat, available 24/7 regardless of weather conditions.'
                          }
                        };
                        const content = plantTypeContent[plantType] || plantTypeContent['fotovoltaico'];
                        return (
                          <div className="space-y-3">
                            <p className="text-sm font-semibold text-blue-700">
                              {currentLanguage === 'it' ? content.titleIt : content.titleEn}
                            </p>
                            <p className="text-sm text-slate-600">
                              {currentLanguage === 'it' ? content.descIt : content.descEn}
                            </p>
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-3">
                              <div className="flex items-start gap-2">
                                <Scale className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                <div>
                                  <p className="text-xs font-semibold text-blue-800 mb-1">
                                    {currentLanguage === 'it' ? content.lawIt : content.lawEn}
                                  </p>
                                  <p className="text-xs text-blue-700 italic leading-relaxed">
                                    "{currentLanguage === 'it' ? content.directiveTextIt : content.directiveTextEn}"
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="bg-white border rounded-lg p-4">
                      <h5 className="font-medium text-slate-800 mb-2">{currentLanguage === 'it' ? 'Metodologia di Calcolo:' : 'Calculation Methodology:'}</h5>
                      <p className="text-sm text-slate-600">
                        {currentLanguage === 'it'
                          ? <>La CO₂ evitata viene calcolata sulla base della produzione energetica annuale (kWh) moltiplicata per il fattore di emissione della rete elettrica nazionale (<strong>0,53 kg CO₂/kWh</strong> secondo ISPRA - Istituto Superiore per la Protezione e la Ricerca Ambientale). Il calcolo tiene conto del <span className="text-orange-600 underline decoration-dotted cursor-pointer hover:text-orange-700" onClick={() => setShowSafetyFactorDialog(true)}>fattore di sicurezza (2%)</span> e del <span className="text-blue-600 underline decoration-dotted cursor-pointer hover:text-blue-700" onClick={() => setShowGuaranteeFundDialog(true)}>Fondo di Garanzia (5%)</span>.</>
                          : <>Avoided CO₂ is calculated based on annual energy production (kWh) multiplied by the national grid emission factor (<strong>0.53 kg CO₂/kWh</strong> according to ISPRA - Italian Institute for Environmental Protection and Research). The calculation includes a <span className="text-orange-600 underline decoration-dotted cursor-pointer hover:text-orange-700" onClick={() => setShowSafetyFactorDialog(true)}>safety factor (2%)</span> and <span className="text-blue-600 underline decoration-dotted cursor-pointer hover:text-blue-700" onClick={() => setShowGuaranteeFundDialog(true)}>Guarantee Fund (5%)</span>.</>}
                      </p>
                    </div>

                    {/* EUFD2025-001 Formula Box - Project-Specific Calculation */}
                    <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-4">
                      <h5 className="font-semibold text-amber-800 mb-3 flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        {currentLanguage === 'it' ? 'FORMULE EUFD2025-001:' : 'EUFD2025-001 FORMULAS:'}
                      </h5>
                      <div className="space-y-2 font-mono text-sm text-amber-900">
                        <p>
                          1. {currentLanguage === 'it' ? 'Produzione annuale' : 'Annual production'} = {auditData?.project?.plantPowerKw?.toLocaleString('de-DE') || 0} kW × {(auditData?.calculations as any)?.kWhPerKw?.toLocaleString('de-DE') || 1500} kWh/kW = <strong>{(auditData?.calculations as any)?.annualProductionKwh?.toLocaleString('de-DE') || 0} kWh</strong>
                        </p>
                        <p>
                          2. {currentLanguage === 'it' ? 'Produzione totale' : 'Total production'} = {(auditData?.calculations as any)?.annualProductionKwh?.toLocaleString('de-DE') || 0} kWh × {auditData?.project?.projectDurationYears || 0} {currentLanguage === 'it' ? 'anni' : 'years'} = <strong>{(auditData?.calculations as any)?.totalProductionKwh?.toLocaleString('de-DE') || 0} kWh</strong>
                        </p>
                        <p>
                          3. CO₂ = {(auditData?.calculations as any)?.totalProductionKwh?.toLocaleString('de-DE') || 0} kWh × 0,53 kg/kWh ÷ 1000 = <strong>{(auditData?.calculations as any)?.grossCO2?.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || 0} t</strong>
                        </p>
                      </div>
                    </div>

                    {/* Source Reference */}
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                      <div className="flex items-start gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-emerald-800">
                            {currentLanguage === 'it' ? 'Fonte: EUFD2025-001 Tabella D.1 - Allegato D (Pagina 26)' : 'Source: EUFD2025-001 Table D.1 - Annex D (Page 26)'}
                          </p>
                          <p className="text-xs text-emerald-700">
                            {(() => {
                              const rawPlantType = auditData?.project?.plantType?.toLowerCase() || 'fotovoltaico';
                              const plantType = rawPlantType === 'solare_fotovoltaico' ? 'fotovoltaico' : rawPlantType;
                              const kWhPerKw = (auditData?.calculations as any)?.kWhPerKw || 1500;
                              const plantTypeLabels: Record<string, { it: string; en: string }> = {
                                'fotovoltaico': { it: 'Fotovoltaico', en: 'Photovoltaic' },
                                'eolico': { it: 'Eolico', en: 'Wind' },
                                'biomassa': { it: 'Biomassa', en: 'Biomass' },
                                'idroelettrico': { it: 'Idroelettrico', en: 'Hydroelectric' },
                                'geotermico': { it: 'Geotermico', en: 'Geothermal' },
                              };
                              const label = plantTypeLabels[plantType]?.[currentLanguage === 'it' ? 'it' : 'en'] || plantType;
                              return currentLanguage === 'it'
                                ? `${label}: ${kWhPerKw.toLocaleString('de-DE')} kWh/kW/anno (valore certificato ufficiale)`
                                : `${label}: ${kWhPerKw.toLocaleString('de-DE')} kWh/kW/year (official certified value)`;
                            })()}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Section 4: Quality Guarantee */}
              <Card>
                <CardHeader className="bg-slate-50 border-b">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-600" />
                    {currentLanguage === 'it' ? '4. Garanzia di Qualità' : '4. Quality Guarantee'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-medium text-slate-800">ISO 14064-1, -2, -3</div>
                        <div className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Norme internazionali per la quantificazione, il monitoraggio e la verifica dei bilanci CO₂ – piena conformità.'
                            : 'International standards for quantification, monitoring and verification of CO₂ balances – full compliance.'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-medium text-slate-800">Regolamento UE 3012/2024</div>
                        <div className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Regolamento UE per i Carbon Credits – piena conformità.'
                            : 'EU regulation for Carbon Credits – full compliance.'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 p-3 bg-emerald-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <div className="font-medium text-slate-800">{currentLanguage === 'it' ? 'Registro Blockchain Immutabile' : 'Immutable Blockchain Registry'}</div>
                        <div className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Ogni tonnellata viene emessa digitalmente, certificata e pubblicata in un registro pubblico sulla blockchain G8Chain.'
                            : 'Every ton is digitally issued, certified and published in a public registry on the G8Chain blockchain.'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 p-4 bg-gradient-to-r from-slate-100 to-emerald-50 rounded-lg border border-emerald-200">
                    <h5 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-600" />
                      {currentLanguage === 'it' ? 'Tracciabilità e Protezione Double Counting' : 'Traceability & Double Counting Protection'}
                    </h5>
                    
                    {auditData?.project?.projectType === 'renewable_energy' ? (
                      <div className="space-y-3 text-sm text-slate-700">
                        <p>
                          {currentLanguage === 'it'
                            ? 'Ogni certificato di energia rinnovabile è collegato univocamente a un impianto reale e verificato. La produzione energetica viene misurata, calcolata secondo metodologie scientifiche riconosciute (ISO 14064-1:2018) e verificata da ispettori indipendenti accreditati.'
                            : 'Each renewable energy certificate is uniquely linked to a real, verified plant. Energy production is measured, calculated according to recognized scientific methodologies (ISO 14064-1:2018), and verified by accredited independent inspectors.'}
                        </p>
                        <div className="bg-white/60 border border-emerald-200 rounded-lg p-3 space-y-2">
                          <p className="font-medium text-slate-800">
                            {currentLanguage === 'it' ? 'Catena di Custodia Verificabile:' : 'Verifiable Chain of Custody:'}
                          </p>
                          <ul className="text-slate-600 space-y-1 ml-4 list-disc">
                            <li>{currentLanguage === 'it' ? 'Ogni emissione evitata registrata immutabilmente' : 'Every avoided emission immutably recorded'}</li>
                            <li>{currentLanguage === 'it' ? 'Ogni verifica ispettiva documentata' : 'Every inspection documented'}</li>
                            <li>{currentLanguage === 'it' ? 'Ogni trasferimento di proprietà tracciato' : 'Every ownership transfer tracked'}</li>
                            <li>{currentLanguage === 'it' ? 'Ogni kWh può generare crediti una sola volta' : 'Each kWh can generate credits only once'}</li>
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 text-sm text-slate-700">
                        <p>
                          {currentLanguage === 'it'
                            ? 'Ogni certificato Carbon Farming è collegato univocamente a un\'azienda agricola reale con parcelle catastali verificate. L\'assorbimento di CO₂ viene calcolato secondo metodologie scientifiche riconosciute (ISO 14064-1:2018), basate su tipologie di colture, superfici effettive e pratiche agricole documentate.'
                            : 'Each Carbon Farming certificate is uniquely linked to a real farm with verified cadastral parcels. CO₂ absorption is calculated according to recognized scientific methodologies (ISO 14064-1:2018), based on crop types, actual surfaces, and documented agricultural practices.'}
                        </p>
                        <div className="bg-white/60 border border-emerald-200 rounded-lg p-3 space-y-2">
                          <p className="font-medium text-slate-800">
                            {currentLanguage === 'it' ? 'Catena di Custodia Verificabile:' : 'Verifiable Chain of Custody:'}
                          </p>
                          <ul className="text-slate-600 space-y-1 ml-4 list-disc">
                            <li>{currentLanguage === 'it' ? 'Ogni parcella catastale registrata immutabilmente' : 'Every cadastral parcel immutably recorded'}</li>
                            <li>{currentLanguage === 'it' ? 'Ogni verifica in loco di Suolo e Salute documentata' : 'Every Suolo e Salute on-site verification documented'}</li>
                            <li>{currentLanguage === 'it' ? 'Ogni trasferimento di proprietà tracciato' : 'Every ownership transfer tracked'}</li>
                            <li>{currentLanguage === 'it' ? 'Ogni ettaro può generare crediti una sola volta per periodo' : 'Each hectare can generate credits only once per period'}</li>
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Section 5: Scientific Partners */}
              <Card>
                <CardHeader className="bg-slate-50 border-b">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Award className="w-4 h-4 text-purple-600" />
                    {currentLanguage === 'it' ? '5. Partner Scientifici' : '5. Scientific Partners'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="p-4 border rounded-lg bg-white">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                          <Award className="w-5 h-5 text-purple-600" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800">Università della Tuscia</div>
                          <div className="text-xs text-slate-500">Viterbo, {currentLanguage === 'it' ? 'Italia' : 'Italy'}</div>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600">
                        {currentLanguage === 'it'
                          ? 'Partnership scientifica per la ricerca e validazione della metodologia di certificazione EUFD2025-001.'
                          : 'Scientific partnership for research and validation of the EUFD2025-001 certification methodology.'}
                      </p>
                      <a href="https://www.unitus.it" target="_blank" rel="noopener noreferrer" className="text-sm text-purple-600 hover:underline mt-2 inline-block">
                        www.unitus.it →
                      </a>
                    </div>
                    <div className="p-4 border rounded-lg bg-white">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                          <Shield className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800">Suolo e Salute</div>
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Organismo di Controllo Accreditato' : 'Accredited Control Body'}</div>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600">
                        {currentLanguage === 'it'
                          ? 'Organismo di controllo accreditato per l\'agricoltura biologica e sostenibile in Italia.'
                          : 'Accredited control body for organic and sustainable agriculture in Italy.'}
                      </p>
                      <a href="https://www.suoloesalute.it" target="_blank" rel="noopener noreferrer" className="text-sm text-emerald-600 hover:underline mt-2 inline-block">
                        www.suoloesalute.it →
                      </a>
                    </div>
                    <div className="p-4 border rounded-lg bg-white">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <Link2 className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800">G8Chain</div>
                          <div className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Infrastruttura Blockchain' : 'Blockchain Infrastructure'}</div>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600">
                        {currentLanguage === 'it'
                          ? 'Tecnologia blockchain per la documentazione immutabile e la tracciabilità dei certificati CO₂.'
                          : 'Blockchain technology for immutable documentation and traceability of CO₂ certificates.'}
                      </p>
                      <a href="https://www.g8chain.com" target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline mt-2 inline-block">
                        www.g8chain.com →
                      </a>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Section 6: ESG & EU Green Deal */}
              <Card className="border-green-200">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b border-green-200">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Globe className="w-4 h-4 text-green-600" />
                    {currentLanguage === 'it' ? '6. ESG & EU Green Deal' : '6. ESG & EU Green Deal'}
                  </CardTitle>
                  <p className="text-sm text-green-700 mt-1">
                    {currentLanguage === 'it'
                      ? 'Questo certificato contribuisce attivamente ai criteri ESG e agli obiettivi del Green Deal Europeo.'
                      : 'This certificate actively contributes to ESG criteria and European Green Deal objectives.'}
                  </p>
                </CardHeader>
                <CardContent className="pt-4 space-y-6">
                  {/* ESG Criteria */}
                  <div>
                    <h5 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center text-xs font-bold text-green-700">E</span>
                      <span className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-xs font-bold text-blue-700">S</span>
                      <span className="w-6 h-6 bg-purple-100 rounded-full flex items-center justify-center text-xs font-bold text-purple-700">G</span>
                      {currentLanguage === 'it' ? 'Criteri ESG Supportati' : 'Supported ESG Criteria'}
                    </h5>
                    <div className="grid md:grid-cols-3 gap-4">
                      {/* Environmental */}
                      <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                            <span className="text-white font-bold text-sm">E</span>
                          </div>
                          <span className="font-semibold text-green-800">Environmental</span>
                        </div>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Riduzione emissioni CO₂' : 'CO₂ emission reduction'}</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Protezione biodiversità' : 'Biodiversity protection'}</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Gestione sostenibile risorse' : 'Sustainable resource management'}</span>
                          </li>
                        </ul>
                      </div>
                      {/* Social */}
                      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                            <span className="text-white font-bold text-sm">S</span>
                          </div>
                          <span className="font-semibold text-blue-800">Social</span>
                        </div>
                        <ul className="text-sm text-blue-700 space-y-1">
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Creazione posti di lavoro' : 'Job creation'}</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Sviluppo comunità rurali' : 'Rural community development'}</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Trasparenza e tracciabilità' : 'Transparency and traceability'}</span>
                          </li>
                        </ul>
                      </div>
                      {/* Governance */}
                      <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center">
                            <span className="text-white font-bold text-sm">G</span>
                          </div>
                          <span className="font-semibold text-purple-800">Governance</span>
                        </div>
                        <ul className="text-sm text-purple-700 space-y-1">
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Verifica indipendente' : 'Independent verification'}</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Conformità normativa UE' : 'EU regulatory compliance'}</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{currentLanguage === 'it' ? 'Registro blockchain pubblico' : 'Public blockchain registry'}</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                    {/* ESG Read More Button */}
                    <div className="md:col-span-3 mt-2 text-center">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowESGDialog(true)}
                        className="border-green-300 text-green-700 hover:bg-green-50"
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        {currentLanguage === 'it' ? 'Scopri di più su ESG' : 'Learn more about ESG'}
                      </Button>
                    </div>
                  </div>

                  {/* EU Green Deal Goals */}
                  <div className="border-t border-green-100 pt-4">
                    <h5 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
                      <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center">
                        <span className="text-white text-xs font-bold">EU</span>
                      </div>
                      {currentLanguage === 'it' ? 'Obiettivi EU Green Deal Supportati' : 'Supported EU Green Deal Goals'}
                    </h5>
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-3">
                          <div className="flex items-start gap-3 p-3 bg-white/70 rounded-lg">
                            <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center flex-shrink-0">
                              <Leaf className="w-4 h-4 text-white" />
                            </div>
                            <div>
                              <div className="font-medium text-slate-800 text-sm">
                                {currentLanguage === 'it' ? 'Neutralità Climatica 2050' : 'Climate Neutrality 2050'}
                              </div>
                              <div className="text-xs text-slate-600">
                                {currentLanguage === 'it'
                                  ? 'Contributo diretto alla riduzione del 55% delle emissioni entro il 2030'
                                  : 'Direct contribution to 55% emission reduction by 2030'}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-start gap-3 p-3 bg-white/70 rounded-lg">
                            <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                              <Leaf className="w-4 h-4 text-white" />
                            </div>
                            <div>
                              <div className="font-medium text-slate-800 text-sm">
                                {currentLanguage === 'it' ? 'Farm to Fork Strategy' : 'Farm to Fork Strategy'}
                              </div>
                              <div className="text-xs text-slate-600">
                                {currentLanguage === 'it'
                                  ? 'Agricoltura sostenibile e sicurezza alimentare'
                                  : 'Sustainable agriculture and food security'}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div className="flex items-start gap-3 p-3 bg-white/70 rounded-lg">
                            <div className="w-8 h-8 bg-teal-500 rounded-full flex items-center justify-center flex-shrink-0">
                              <Globe className="w-4 h-4 text-white" />
                            </div>
                            <div>
                              <div className="font-medium text-slate-800 text-sm">
                                {currentLanguage === 'it' ? 'Biodiversity Strategy 2030' : 'Biodiversity Strategy 2030'}
                              </div>
                              <div className="text-xs text-slate-600">
                                {currentLanguage === 'it'
                                  ? 'Protezione ecosistemi e ripristino naturale'
                                  : 'Ecosystem protection and natural restoration'}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-start gap-3 p-3 bg-white/70 rounded-lg">
                            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                              <Zap className="w-4 h-4 text-white" />
                            </div>
                            <div>
                              <div className="font-medium text-slate-800 text-sm">
                                {currentLanguage === 'it' ? 'REPowerEU' : 'REPowerEU'}
                              </div>
                              <div className="text-xs text-slate-600">
                                {currentLanguage === 'it'
                                  ? 'Transizione energetica e indipendenza dai fossili'
                                  : 'Energy transition and independence from fossil fuels'}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 p-3 bg-white/50 rounded-lg border border-blue-100">
                        <div className="flex items-center gap-2 text-xs text-blue-700">
                          <Info className="w-4 h-4" />
                          <span>
                            {currentLanguage === 'it'
                              ? 'Riferimento: Regolamento UE 2021/1119 (Legge Europea sul Clima) | COM(2019) 640 (Green Deal)'
                              : 'Reference: EU Regulation 2021/1119 (European Climate Law) | COM(2019) 640 (Green Deal)'}
                          </span>
                        </div>
                      </div>
                      {/* EU Green Deal Read More Button */}
                      <div className="mt-4 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowGreenDealDialog(true)}
                          className="border-blue-300 text-blue-700 hover:bg-blue-50"
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          {currentLanguage === 'it' ? 'Scopri di più sul Green Deal' : 'Learn more about the Green Deal'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ESG Dialog */}
              <Dialog open={showESGDialog} onOpenChange={setShowESGDialog}>
                <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-3 text-xl">
                      <span className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center text-sm font-bold text-green-700">E</span>
                      <span className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700">S</span>
                      <span className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center text-sm font-bold text-purple-700">G</span>
                      {currentLanguage === 'it' ? 'Criteri ESG - Approfondimento' : 'ESG Criteria - In Depth'}
                    </DialogTitle>
                    <DialogDescription>
                      {currentLanguage === 'it'
                        ? 'I criteri ESG sono standard internazionali per valutare la sostenibilità e l\'impatto etico delle aziende.'
                        : 'ESG criteria are international standards for evaluating the sustainability and ethical impact of companies.'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-6 py-4">
                    {/* Environmental */}
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h4 className="font-bold text-green-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold">E</span>
                        </div>
                        Environmental ({currentLanguage === 'it' ? 'Ambientale' : 'Environmental'})
                      </h4>
                      <p className="text-sm text-green-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'La componente ambientale valuta come un\'azienda gestisce il suo impatto sull\'ambiente naturale. Questo certificato contribuisce direttamente a:'
                          : 'The environmental component evaluates how a company manages its impact on the natural environment. This certificate directly contributes to:'}
                      </p>
                      <ul className="text-sm text-green-700 space-y-2 ml-4">
                        <li><strong>{currentLanguage === 'it' ? 'Riduzione CO₂:' : 'CO₂ Reduction:'}</strong> {currentLanguage === 'it' ? 'Ogni tonnellata certificata rappresenta CO₂ effettivamente rimossa o evitata, verificata secondo ISO 14064.' : 'Every certified ton represents CO₂ actually removed or avoided, verified according to ISO 14064.'}</li>
                        <li><strong>{currentLanguage === 'it' ? 'Biodiversità:' : 'Biodiversity:'}</strong> {currentLanguage === 'it' ? 'Pratiche agricole sostenibili proteggono gli habitat naturali e promuovono la diversità delle specie.' : 'Sustainable agricultural practices protect natural habitats and promote species diversity.'}</li>
                        <li><strong>{currentLanguage === 'it' ? 'Risorse:' : 'Resources:'}</strong> {currentLanguage === 'it' ? 'Gestione responsabile di acqua, suolo ed energia per le generazioni future.' : 'Responsible management of water, soil, and energy for future generations.'}</li>
                      </ul>
                    </div>

                    {/* Social */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-bold text-blue-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold">S</span>
                        </div>
                        Social ({currentLanguage === 'it' ? 'Sociale' : 'Social'})
                      </h4>
                      <p className="text-sm text-blue-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'La componente sociale esamina come un\'azienda gestisce le relazioni con dipendenti, fornitori, clienti e comunità. Questo certificato supporta:'
                          : 'The social component examines how a company manages relationships with employees, suppliers, customers, and communities. This certificate supports:'}
                      </p>
                      <ul className="text-sm text-blue-700 space-y-2 ml-4">
                        <li><strong>{currentLanguage === 'it' ? 'Occupazione:' : 'Employment:'}</strong> {currentLanguage === 'it' ? 'Creazione di posti di lavoro verdi nelle comunità rurali italiane.' : 'Creation of green jobs in Italian rural communities.'}</li>
                        <li><strong>{currentLanguage === 'it' ? 'Comunità:' : 'Community:'}</strong> {currentLanguage === 'it' ? 'Sostegno allo sviluppo economico delle aree agricole.' : 'Support for economic development in agricultural areas.'}</li>
                        <li><strong>{currentLanguage === 'it' ? 'Trasparenza:' : 'Transparency:'}</strong> {currentLanguage === 'it' ? 'Tracciabilità completa dalla produzione alla certificazione finale.' : 'Complete traceability from production to final certification.'}</li>
                      </ul>
                    </div>

                    {/* Governance */}
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                      <h4 className="font-bold text-purple-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold">G</span>
                        </div>
                        Governance ({currentLanguage === 'it' ? 'Governance' : 'Governance'})
                      </h4>
                      <p className="text-sm text-purple-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'La governance riguarda la leadership, i controlli interni, la conformità normativa e i diritti degli stakeholder. Questo certificato garantisce:'
                          : 'Governance concerns leadership, internal controls, regulatory compliance, and stakeholder rights. This certificate ensures:'}
                      </p>
                      <ul className="text-sm text-purple-700 space-y-2 ml-4">
                        <li><strong>{currentLanguage === 'it' ? 'Verifica Indipendente:' : 'Independent Verification:'}</strong> {currentLanguage === 'it' ? 'Ogni progetto viene verificato da ispettori accreditati indipendenti.' : 'Every project is verified by independent accredited inspectors.'}</li>
                        <li><strong>{currentLanguage === 'it' ? 'Conformità UE:' : 'EU Compliance:'}</strong> {currentLanguage === 'it' ? 'Piena conformità con ISO 14064 e Regolamento UE 3012/2024.' : 'Full compliance with ISO 14064 and EU Regulation 3012/2024.'}</li>
                        <li><strong>{currentLanguage === 'it' ? 'Blockchain:' : 'Blockchain:'}</strong> {currentLanguage === 'it' ? 'Registrazione immutabile su G8Chain per prevenire frodi e double counting.' : 'Immutable registration on G8Chain to prevent fraud and double counting.'}</li>
                      </ul>
                    </div>

                    {/* Official Links */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                      <h4 className="font-semibold text-slate-800 mb-3">{currentLanguage === 'it' ? 'Risorse Ufficiali' : 'Official Resources'}</h4>
                      <div className="grid md:grid-cols-2 gap-3">
                        <a href="https://finance.ec.europa.eu/sustainable-finance/tools-and-standards/eu-taxonomy-sustainable-activities_en" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          EU Taxonomy for Sustainable Activities
                        </a>
                        <a href="https://www.unpri.org/about-us/what-are-the-principles-for-responsible-investment" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          UN Principles for Responsible Investment
                        </a>
                        <a href="https://www.globalreporting.org/standards/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          Global Reporting Initiative (GRI)
                        </a>
                        <a href="https://www.iso.org/iso-14001-environmental-management.html" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          ISO 14001 Environmental Management
                        </a>
                      </div>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* EU Green Deal Dialog */}
              <Dialog open={showGreenDealDialog} onOpenChange={setShowGreenDealDialog}>
                <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-3 text-xl">
                      <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center">
                        <span className="text-white text-sm font-bold">EU</span>
                      </div>
                      {currentLanguage === 'it' ? 'EU Green Deal - Approfondimento' : 'EU Green Deal - In Depth'}
                    </DialogTitle>
                    <DialogDescription>
                      {currentLanguage === 'it'
                        ? 'Il Green Deal Europeo è il piano dell\'UE per rendere l\'Europa il primo continente climaticamente neutro entro il 2050.'
                        : 'The European Green Deal is the EU\'s plan to make Europe the first climate-neutral continent by 2050.'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-6 py-4">
                    {/* Climate Neutrality 2050 */}
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                      <h4 className="font-bold text-emerald-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center">
                          <Leaf className="w-4 h-4 text-white" />
                        </div>
                        {currentLanguage === 'it' ? 'Neutralità Climatica 2050' : 'Climate Neutrality 2050'}
                      </h4>
                      <p className="text-sm text-emerald-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'L\'obiettivo principale del Green Deal è raggiungere la neutralità climatica entro il 2050, con un obiettivo intermedio di riduzione delle emissioni del 55% entro il 2030 (rispetto ai livelli del 1990).'
                          : 'The main goal of the Green Deal is to achieve climate neutrality by 2050, with an intermediate target of 55% emission reduction by 2030 (compared to 1990 levels).'}
                      </p>
                      <p className="text-sm text-emerald-700">
                        <strong>{currentLanguage === 'it' ? 'Come contribuisce questo certificato:' : 'How this certificate contributes:'}</strong> {currentLanguage === 'it' ? 'Ogni tonnellata di CO₂ certificata rappresenta un contributo diretto e misurabile verso questi obiettivi climatici.' : 'Every certified ton of CO₂ represents a direct and measurable contribution towards these climate goals.'}
                      </p>
                    </div>

                    {/* Farm to Fork */}
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h4 className="font-bold text-green-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                          <Leaf className="w-4 h-4 text-white" />
                        </div>
                        Farm to Fork Strategy
                      </h4>
                      <p className="text-sm text-green-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'La strategia "Dal produttore al consumatore" mira a rendere i sistemi alimentari equi, sani e rispettosi dell\'ambiente. Obiettivi chiave: 25% di agricoltura biologica, riduzione del 50% dei pesticidi, e sistemi alimentari sostenibili.'
                          : 'The "Farm to Fork" strategy aims to make food systems fair, healthy, and environmentally friendly. Key targets: 25% organic farming, 50% reduction in pesticides, and sustainable food systems.'}
                      </p>
                      <p className="text-sm text-green-700">
                        <strong>{currentLanguage === 'it' ? 'Come contribuisce questo certificato:' : 'How this certificate contributes:'}</strong> {currentLanguage === 'it' ? 'Supporta pratiche agricole sostenibili e promuove la transizione verso metodi di coltivazione a basso impatto ambientale.' : 'Supports sustainable agricultural practices and promotes the transition to low environmental impact farming methods.'}
                      </p>
                    </div>

                    {/* Biodiversity Strategy */}
                    <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
                      <h4 className="font-bold text-teal-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-teal-500 rounded-full flex items-center justify-center">
                          <Globe className="w-4 h-4 text-white" />
                        </div>
                        Biodiversity Strategy 2030
                      </h4>
                      <p className="text-sm text-teal-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'La strategia per la biodiversità punta a proteggere il 30% delle terre e dei mari europei e ripristinare gli ecosistemi degradati. Include la piantumazione di 3 miliardi di alberi e il ripristino di 25.000 km di fiumi.'
                          : 'The biodiversity strategy aims to protect 30% of European land and seas and restore degraded ecosystems. It includes planting 3 billion trees and restoring 25,000 km of rivers.'}
                      </p>
                      <p className="text-sm text-teal-700">
                        <strong>{currentLanguage === 'it' ? 'Come contribuisce questo certificato:' : 'How this certificate contributes:'}</strong> {currentLanguage === 'it' ? 'Promuove pratiche che proteggono gli habitat naturali e la diversità delle specie nelle aree agricole.' : 'Promotes practices that protect natural habitats and species diversity in agricultural areas.'}
                      </p>
                    </div>

                    {/* REPowerEU */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-bold text-blue-800 flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                          <Zap className="w-4 h-4 text-white" />
                        </div>
                        REPowerEU
                      </h4>
                      <p className="text-sm text-blue-700 mb-3">
                        {currentLanguage === 'it'
                          ? 'REPowerEU è il piano per ridurre rapidamente la dipendenza dai combustibili fossili russi e accelerare la transizione verde. Include l\'obiettivo del 45% di energie rinnovabili entro il 2030.'
                          : 'REPowerEU is the plan to rapidly reduce dependence on Russian fossil fuels and accelerate the green transition. It includes a target of 45% renewable energy by 2030.'}
                      </p>
                      <p className="text-sm text-blue-700">
                        <strong>{currentLanguage === 'it' ? 'Come contribuisce questo certificato:' : 'How this certificate contributes:'}</strong> {currentLanguage === 'it' ? 'I progetti di energia rinnovabile certificati contribuiscono direttamente all\'indipendenza energetica europea.' : 'Certified renewable energy projects directly contribute to European energy independence.'}
                      </p>
                    </div>

                    {/* Official Links */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                      <h4 className="font-semibold text-slate-800 mb-3">{currentLanguage === 'it' ? 'Documenti Ufficiali UE' : 'Official EU Documents'}</h4>
                      <div className="grid md:grid-cols-2 gap-3">
                        <a href="https://commission.europa.eu/strategy-and-policy/priorities-2019-2024/european-green-deal_en" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          European Green Deal Overview
                        </a>
                        <a href="https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32021R1119" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          EU Climate Law (2021/1119)
                        </a>
                        <a href="https://food.ec.europa.eu/horizontal-topics/farm-fork-strategy_en" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          Farm to Fork Strategy
                        </a>
                        <a href="https://environment.ec.europa.eu/strategy/biodiversity-strategy-2030_en" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          EU Biodiversity Strategy 2030
                        </a>
                        <a href="https://commission.europa.eu/strategy-and-policy/priorities-2019-2024/european-green-deal/repowereu-affordable-secure-and-sustainable-energy-europe_en" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          REPowerEU Plan
                        </a>
                        <a href="https://climate.ec.europa.eu/eu-action/european-climate-law_en" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-blue-600 hover:underline">
                          <ExternalLink className="w-4 h-4" />
                          European Climate Law
                        </a>
                      </div>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Footer */}
              <div className="text-center py-4 text-sm text-slate-500 italic">
                {currentLanguage === 'it'
                  ? 'Questo standard rende i certificati i più qualitativi per il Carbon Farming: scientificamente fondati, validati dall\'università e protetti digitalmente.'
                  : 'This standard makes the certificates the highest quality for Carbon Farming: scientifically grounded, university-validated and digitally secured.'}
                <br />
                <span className="font-medium">{currentLanguage === 'it' ? 'Verificato da Fagri Digital | Documentato su G8Chain Blockchain' : 'Verified by Fagri Digital | Documented on G8Chain Blockchain'}</span>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="calculations">
            {auditData?.project?.projectType === 'carbon_farming' && (
              <Card>
                <CardHeader className="border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Calculator className="w-5 h-5 text-emerald-600" />
                      {currentLanguage === 'it' ? 'Calcolo Professionale CO₂ - EUFD2025-001' : 'CO₂ Professional Calculation - EUFD2025-001'}
                    </CardTitle>
                    <span className="text-sm text-slate-500">ISO 14064-1:2018</span>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-6">
                  {/* Important Notice */}
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-semibold text-amber-800">
                          {currentLanguage === 'it' ? 'CALCOLO POTENZIALE - IMPORTANTE' : 'POTENTIAL CALCULATION - IMPORTANT'}
                        </h4>
                        <p className="text-sm text-amber-700 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Questo rappresenta una stima potenziale basata sui dati inseriti. Il calcolo finale e definitivo sarà fornito esclusivamente dopo la verifica di tutti i criteri da parte dell\'istituto di certificazione EUFD2025-001.'
                            : 'This represents a potential estimate based on the entered data. The final and definitive calculation will be provided exclusively after verification of all criteria by the EUFD2025-001 certification institute.'}
                        </p>
                        <p className="text-xs text-amber-600 mt-2">
                          {currentLanguage === 'it' 
                            ? 'I valori mostrati possono variare in base alla verifica tecnica, ispezioni sul campo e validazione normativa.'
                            : 'The values shown may vary based on technical verification, field inspections and regulatory validation.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Crop Breakdown Table */}
                  {auditData.calculations?.cropBreakdown && Object.keys(auditData.calculations.cropBreakdown).length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold text-slate-700 mb-3">
                        {currentLanguage === 'it' ? 'Dettaglio per Tipologia di Coltura' : 'Breakdown by Crop Type'}
                      </h4>
                      <div className="overflow-x-auto border rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 border-b">
                            <tr>
                              <th className="text-left p-3 font-medium">{currentLanguage === 'it' ? 'Coltura' : 'Crop'}</th>
                              <th className="text-right p-3 font-medium">{currentLanguage === 'it' ? 'Parcelle' : 'Parcels'}</th>
                              <th className="text-right p-3 font-medium">{currentLanguage === 'it' ? 'Superficie (ha)' : 'Surface (ha)'}</th>
                              <th className="text-right p-3 font-medium">{currentLanguage === 'it' ? 'Utile (ha)' : 'Usable (ha)'}</th>
                              <th className="text-right p-3 font-medium">t CO₂/ha/{currentLanguage === 'it' ? 'anno' : 'year'}</th>
                              <th className="text-right p-3 font-medium">CO₂ (t/{currentLanguage === 'it' ? 'anno' : 'year'})</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {Object.entries(auditData.calculations.cropBreakdown)
                              .sort((a, b) => b[1].totalCO2 - a[1].totalCO2)
                              .map(([cropType, data]) => (
                                <tr key={cropType} className="hover:bg-slate-50">
                                  <td className="p-3 font-medium capitalize">{cropType}</td>
                                  <td className="text-right p-3 font-mono">{data.count}</td>
                                  <td className="text-right p-3 font-mono">{data.totalSurface.toFixed(4)}</td>
                                  <td className="text-right p-3 font-mono">{data.usableSurface.toFixed(4)}</td>
                                  <td className="text-right p-3 font-mono">
                                    {data.isPerPlant && data.totalSurface > 0 
                                      ? (data.baseRate * (data.totalPlants / data.totalSurface)).toFixed(1)
                                      : data.baseRate.toFixed(1)}
                                  </td>
                                  <td className="text-right p-3 font-mono font-semibold text-emerald-700">{data.totalCO2.toFixed(2)}</td>
                                </tr>
                              ))}
                            <tr className="bg-slate-100 font-semibold">
                              <td className="p-3">{currentLanguage === 'it' ? 'TOTALE' : 'TOTAL'}</td>
                              <td className="text-right p-3 font-mono">{auditData.calculations?.parcelCount || auditData.parcels?.length || 0}</td>
                              <td className="text-right p-3 font-mono">{(auditData.calculations?.totalSurfaceHa || 0).toFixed(4)}</td>
                              <td className="text-right p-3 font-mono">{((auditData.calculations?.totalSurfaceHa || 0) * 0.95).toFixed(4)}</td>
                              <td className="text-right p-3">-</td>
                              <td className="text-right p-3 font-mono text-emerald-700">{(auditData.calculations?.totalCO2Absorption || 0).toFixed(2)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Safety Factor Deduction */}
                  <div className="bg-white rounded-lg border shadow-sm">
                    <div className="p-4 border-b border-slate-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center text-sm font-bold">2</span>
                          <h4 className="text-lg font-semibold text-slate-900">{currentLanguage === 'it' ? 'Deduzione Fattore di Sicurezza' : 'Safety Factor Deduction'}</h4>
                        </div>
                        <Badge 
                          variant="outline" 
                          className="text-blue-600 border-blue-200 cursor-pointer hover:bg-blue-50"
                          onClick={() => setShowSafetyFactorDialog(true)}
                          data-testid="badge-safety-factor-info"
                        >
                          EUFD2025-001 §7.2
                        </Badge>
                      </div>
                    </div>
                    <div 
                      className="p-4 bg-orange-50 cursor-pointer hover:bg-orange-100 transition-colors"
                      onClick={() => setShowSafetyFactorDialog(true)}
                      data-testid="container-safety-factor"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <AlertCircle className="w-5 h-5 text-orange-600" />
                          <div>
                            <p className="font-medium text-slate-900">{currentLanguage === 'it' ? '2% Margine di Sicurezza' : '2% Safety Margin'}</p>
                            <p className="text-sm text-slate-600">{currentLanguage === 'it' ? 'Protezione variabilità climatica' : 'Climate variability protection'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-orange-600">
                            -{(auditData.calculations?.safetyDeduction || (auditData.calculations?.totalCO2Absorption || 0) * 0.02).toFixed(4)} t
                          </p>
                          <p className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Deduzione annuale' : 'Annual deduction'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Guarantee Fund Allocation */}
                  <div className="bg-white rounded-lg border shadow-sm">
                    <div className="p-4 border-b border-slate-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center text-sm font-bold">3</span>
                          <h4 className="text-lg font-semibold text-slate-900">{currentLanguage === 'it' ? 'Allocazione Fondo di Garanzia' : 'Guarantee Fund Allocation'}</h4>
                        </div>
                        <Badge 
                          variant="outline" 
                          className="text-blue-600 border-blue-200 cursor-pointer hover:bg-blue-50"
                          onClick={() => setShowGuaranteeFundDialog(true)}
                          data-testid="badge-guarantee-fund-info"
                        >
                          EUFD2025-001 §8.1
                        </Badge>
                      </div>
                    </div>
                    <div 
                      className="p-4 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors"
                      onClick={() => setShowGuaranteeFundDialog(true)}
                      data-testid="container-guarantee-fund"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Shield className="w-5 h-5 text-slate-500" />
                          <div>
                            <p className="font-medium text-slate-900">{currentLanguage === 'it' ? '5% Riserva Assicurativa' : '5% Insurance Reserve'}</p>
                            <p className="text-sm text-slate-600">{currentLanguage === 'it' ? 'Fondo mitigazione rischio progetto' : 'Project risk mitigation fund'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-slate-600">
                            -{(auditData.calculations?.guaranteeDeduction || ((auditData.calculations?.totalCO2Absorption || 0) * 0.98) * 0.05).toFixed(4)} t
                          </p>
                          <p className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Allocazione annuale' : 'Annual allocation'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Calculation Summary */}
                  <div className="bg-slate-50 rounded-lg p-6 border">
                    <h4 className="text-lg font-semibold text-slate-800 mb-4">{currentLanguage === 'it' ? 'Riepilogo Calcolo' : 'Calculation Summary'}</h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">{currentLanguage === 'it' ? 'CO₂ Lordo:' : 'Gross CO₂:'}</span>
                        <span className="font-mono font-semibold">{(auditData.calculations?.grossCO2 || auditData.calculations?.totalCO2Absorption || 0).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                      </div>
                      <div 
                        className="flex justify-between items-center text-orange-600 cursor-pointer hover:bg-orange-50 p-2 -m-2 rounded transition-colors"
                        onClick={() => setShowSafetyFactorDialog(true)}
                        data-testid="summary-safety-factor"
                      >
                        <span className="underline decoration-dotted">- 2% Safety:</span>
                        <span className="font-mono">-{(auditData.calculations?.safetyDeduction || (auditData.calculations?.totalCO2Absorption || 0) * 0.02).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                      </div>
                      <div 
                        className="flex justify-between items-center text-slate-500 cursor-pointer hover:bg-slate-100 p-2 -m-2 rounded transition-colors"
                        onClick={() => setShowGuaranteeFundDialog(true)}
                        data-testid="summary-guarantee-fund"
                      >
                        <span className="underline decoration-dotted">- 5% Guarantee:</span>
                        <span className="font-mono">-{(auditData.calculations?.guaranteeDeduction || ((auditData.calculations?.totalCO2Absorption || 0) * 0.98) * 0.05).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                      </div>
                      <div className="border-t pt-3 flex justify-between items-center">
                        <span className="font-semibold text-slate-800">{currentLanguage === 'it' ? 'CO₂ Netto:' : 'Net CO₂:'}</span>
                        <span className="font-mono font-bold text-emerald-700 text-xl">{(auditData.calculations?.netCO2 || 0).toFixed(4)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Net Certifiable CO2 Result Box */}
                  <div className="bg-gradient-to-r from-emerald-50 to-blue-50 rounded-lg p-6 border border-emerald-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-lg font-semibold text-slate-800">{currentLanguage === 'it' ? 'CO₂ Netto Certificabile' : 'Net Certifiable CO₂'}</h4>
                        <p className="text-sm text-slate-600">{currentLanguage === 'it' ? 'Dopo tutte le deduzioni regolamentari' : 'After all regulatory deductions'}</p>
                        <p className="text-sm text-slate-500 mt-2">
                          {currentLanguage === 'it' ? 'Totale 9 anni:' : '9-Year Total:'} <span className="font-semibold">{((auditData.calculations?.netCO2 || 0) * 9).toFixed(1)} t</span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-bold text-emerald-700">{(auditData.calculations?.netCO2 || 0).toFixed(4)}</p>
                        <p className="text-sm text-slate-500">t CO₂/{currentLanguage === 'it' ? 'anno' : 'year'}</p>
                        <div className="mt-2 pt-2 border-t border-emerald-200">
                          <p className="text-xs text-slate-500">{currentLanguage === 'it' ? 'Crediti Carbonio' : 'Carbon Credits'}</p>
                          <p className="text-lg font-bold text-blue-700">{Math.round((auditData.calculations?.netCO2 || 0) * 10) / 10}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Certification Standard Footer */}
                  <div className="bg-slate-100 rounded-lg p-4 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium">{currentLanguage === 'it' ? 'Standard di Certificazione' : 'Certification Standard'}</span>
                      <p className="text-slate-600">EUFD2025-001 • ISO 14064-1:2018 • EU Regulation 2021/241</p>
                    </div>
                    <div className="text-right">
                      <span className="font-medium">{currentLanguage === 'it' ? 'Metodologia Applicata' : 'Applied Methodology'}</span>
                      <p className="text-slate-600">{currentLanguage === 'it' ? 'Calcolo differenziato per tipologia coltura' : 'Differentiated calculation by crop type'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            {auditData?.project?.projectType !== 'carbon_farming' && (
              <Card>
                <CardHeader className="border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <Zap className="w-5 h-5 text-blue-600" />
                      {currentLanguage === 'it' ? 'Dati Impianto Energia Rinnovabile' : 'Renewable Energy Plant Data'}
                    </CardTitle>
                    <span className="text-sm text-slate-500">ISO 14064-1:2018</span>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-6">
                  {/* Plant Overview */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h4 className="font-semibold text-blue-800 mb-4 flex items-center gap-2">
                      <Zap className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Panoramica Impianto' : 'Plant Overview'}
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <p className="text-xs text-blue-600 uppercase tracking-wide">{currentLanguage === 'it' ? 'Tipologia' : 'Type'}</p>
                        <p className="font-semibold text-blue-900 capitalize">
                          {auditData?.project?.plantType?.replace('_', ' ') || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-blue-600 uppercase tracking-wide">{currentLanguage === 'it' ? 'Potenza' : 'Power'}</p>
                        <p className="font-semibold text-blue-900">
                          {auditData?.project?.plantPowerKw || 0} kW
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-blue-600 uppercase tracking-wide">{currentLanguage === 'it' ? 'Durata Progetto' : 'Project Duration'}</p>
                        <p className="font-semibold text-blue-900">
                          {auditData?.project?.projectDurationYears || 0} {currentLanguage === 'it' ? 'anni' : 'years'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-blue-600 uppercase tracking-wide">{currentLanguage === 'it' ? 'Data Connessione Rete' : 'Grid Connection'}</p>
                        <p className="font-semibold text-blue-900">
                          {auditData?.project?.gridConnectionDate 
                            ? format(new Date(auditData.project.gridConnectionDate), currentLanguage === 'it' ? 'dd/MM/yyyy' : 'dd/MM/yyyy')
                            : 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Location Information */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                    <h4 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Ubicazione Impianto' : 'Plant Location'}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">{currentLanguage === 'it' ? 'Indirizzo' : 'Address'}</p>
                        <p className="font-medium text-slate-900">{auditData?.project?.siteLocation || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">{currentLanguage === 'it' ? 'Provincia' : 'Province'}</p>
                        <p className="font-medium text-slate-900">{auditData?.project?.siteProvince || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 uppercase tracking-wide">{currentLanguage === 'it' ? 'Regione' : 'Region'}</p>
                        <p className="font-medium text-slate-900">{auditData?.project?.siteRegion || 'N/A'}</p>
                      </div>
                    </div>
                  </div>

                  {/* CO2 Calculation for Renewable Energy */}
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                    <h4 className="font-semibold text-emerald-800 mb-4 flex items-center gap-2">
                      <Calculator className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Calcolo CO₂ Evitata' : 'CO₂ Avoided Calculation'}
                    </h4>
                    <div className="space-y-3">
                      {/* Yearly Rate with Credit Issuance Period */}
                      {(() => {
                        const projectDuration = auditData?.project?.projectDurationYears || 0;
                        const gridConnectionDate = auditData?.project?.gridConnectionDate;
                        const startYear = gridConnectionDate ? new Date(gridConnectionDate).getFullYear() : new Date().getFullYear();
                        const endYear = startYear + projectDuration - 1;
                        const grossCO2 = auditData?.calculations?.totalCO2Absorption || 0;
                        const yearlyRate = projectDuration > 0 ? grossCO2 / projectDuration : 0;
                        
                        return (
                          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="text-blue-800 font-medium">
                                  {currentLanguage === 'it' ? 'Tasso Annuale CO₂' : 'Yearly CO₂ Rate'}
                                </span>
                                <p className="text-xs text-blue-600 mt-1">
                                  {currentLanguage === 'it' 
                                    ? `Emissione crediti: ${startYear} - ${endYear} (${projectDuration} anni)`
                                    : `Credit issuance: ${startYear} - ${endYear} (${projectDuration} years)`}
                                </p>
                              </div>
                              <span className="font-mono font-semibold text-blue-800">
                                {yearlyRate.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t/{currentLanguage === 'it' ? 'anno' : 'year'}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                      
                      <div className="flex justify-between p-3 bg-white rounded-lg border border-emerald-100">
                        <div>
                          <span className="text-slate-600">
                            {currentLanguage === 'it' ? 'CO₂ Totale Evitata' : 'Total Avoided CO₂'}
                          </span>
                          <p className="text-xs text-slate-500">
                            {currentLanguage === 'it' 
                              ? `Durata progetto: ${auditData?.project?.projectDurationYears || 0} anni`
                              : `Project lifetime: ${auditData?.project?.projectDurationYears || 0} years`}
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-emerald-700">
                          {(auditData?.calculations?.totalCO2Absorption || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t
                        </span>
                      </div>
                      <div 
                        className="flex justify-between p-3 bg-orange-50 rounded-lg border border-orange-200 cursor-pointer hover:bg-orange-100 transition-colors"
                        onClick={() => setShowSafetyFactorDialog(true)}
                        data-testid="re-safety-deduction"
                      >
                        <span className="text-orange-700 underline decoration-dotted font-medium">{currentLanguage === 'it' ? 'Deduzione Sicurezza (2%)' : 'Safety Deduction (2%)'}</span>
                        <span className="font-mono text-orange-600 font-semibold">
                          -{((auditData?.calculations?.totalCO2Absorption || 0) * 0.02).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t
                        </span>
                      </div>
                      <div 
                        className="flex justify-between p-3 bg-blue-50 rounded-lg border border-blue-200 cursor-pointer hover:bg-blue-100 transition-colors"
                        onClick={() => setShowGuaranteeFundDialog(true)}
                        data-testid="re-guarantee-fund"
                      >
                        <span className="text-blue-700 underline decoration-dotted font-medium">{currentLanguage === 'it' ? 'Fondo di Garanzia (5%)' : 'Guarantee Fund (5%)'}</span>
                        <span className="font-mono text-blue-600 font-semibold">
                          -{((auditData?.calculations?.totalCO2Absorption || 0) * 0.05).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t
                        </span>
                      </div>
                      <div className="flex justify-between p-3 bg-emerald-100 rounded-lg border border-emerald-200 font-semibold">
                        <span className="text-emerald-800">{currentLanguage === 'it' ? 'CO₂ Netto Evitata' : 'Net CO₂ Avoided'}</span>
                        <span className="font-mono text-emerald-800">
                          {(auditData?.calculations?.netCO2 || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} t
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="documents">
            <div className="space-y-6">
              {/* Section Header */}
              <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
                <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <FileText className="w-5 h-5 text-indigo-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-800">
                    {currentLanguage === 'it' ? 'Documenti e Comunicazione' : 'Documents & Communication'}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {currentLanguage === 'it' ? 'Gestione costi, contratti e comunicazioni per la certificazione' : 'Manage costs, contracts and communications for certification'}
                  </p>
                </div>
              </div>

              {/* 4 Areas Grid */}
              <div className="grid md:grid-cols-2 gap-6">
                
                {/* 1. Costs Card */}
                <Card className="border-emerald-200 hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                        <Euro className="w-4 h-4 text-emerald-600" />
                      </div>
                      {currentLanguage === 'it' ? 'Costi' : 'Costs'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-500 mb-4">
                      {currentLanguage === 'it' 
                        ? 'Calcolo dei costi per la certificazione del progetto' 
                        : 'Cost calculation for project certification'}
                    </p>
                    <Button 
                      variant="outline" 
                      className="w-full border-emerald-300 text-emerald-700 hover:bg-emerald-50 shadow-sm"
                      data-testid="button-view-costs"
                    >
                      <Calculator className="w-4 h-4 mr-2" />
                      {currentLanguage === 'it' ? 'Visualizza Costi' : 'View Costs'}
                    </Button>
                  </CardContent>
                </Card>

                {/* 2. Contract with Suolo e Salute */}
                <Card className="border-blue-200 hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <FileSignature className="w-4 h-4 text-blue-600" />
                      </div>
                      {currentLanguage === 'it' ? 'Contratto' : 'Contract'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-500 mb-4">
                      {currentLanguage === 'it' 
                        ? 'Contratto con Suolo e Salute per la certificazione' 
                        : 'Contract with Suolo e Salute for certification'}
                    </p>
                    <Button 
                      variant="outline" 
                      className="w-full border-blue-300 text-blue-700 hover:bg-blue-50 shadow-sm"
                      data-testid="button-view-contract"
                    >
                      <FileSignature className="w-4 h-4 mr-2" />
                      {currentLanguage === 'it' ? 'Visualizza Contratto' : 'View Contract'}
                    </Button>
                  </CardContent>
                </Card>

                {/* 3. Payment Receipt Upload */}
                <Card className="border-amber-200 hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                        <Receipt className="w-4 h-4 text-amber-600" />
                      </div>
                      {currentLanguage === 'it' ? 'Ricevuta Pagamento' : 'Payment Receipt'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-500 mb-4">
                      {currentLanguage === 'it' 
                        ? 'Carica la ricevuta di pagamento Suolo e Salute' 
                        : 'Upload Suolo e Salute payment receipt'}
                    </p>
                    
                    {/* Hidden file input */}
                    <input
                      type="file"
                      ref={receiptInputRef}
                      onChange={handleReceiptFileChange}
                      accept=".pdf,.jpg,.jpeg,.png,.gif,.webp"
                      className="hidden"
                      data-testid="input-receipt-file"
                    />
                    
                    {receiptInfo?.hasReceipt ? (
                      /* Receipt already uploaded - show info and download option */
                      <div className="space-y-3">
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                          <div className="flex items-center gap-2 text-emerald-700 mb-2">
                            <CheckCircle className="w-4 h-4" />
                            <span className="text-sm font-medium">
                              {currentLanguage === 'it' ? 'Ricevuta caricata' : 'Receipt uploaded'}
                            </span>
                          </div>
                          <p className="text-xs text-emerald-600 truncate">
                            {receiptInfo.receipt?.fileName}
                          </p>
                          {receiptInfo.receipt?.uploadedAt && (
                            <p className="text-xs text-emerald-500 mt-1">
                              {format(new Date(receiptInfo.receipt.uploadedAt), 'dd/MM/yyyy HH:mm')}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="flex-1 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            onClick={() => window.open(`/api/certification/audit/${projectType}/${projectId}/receipt/download`, '_blank')}
                            data-testid="button-download-receipt"
                          >
                            <Download className="w-4 h-4 mr-2" />
                            {currentLanguage === 'it' ? 'Scarica' : 'Download'}
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="flex-1 border-amber-300 text-amber-700 hover:bg-amber-50"
                            onClick={() => receiptInputRef.current?.click()}
                            disabled={uploadReceiptMutation.isPending}
                            data-testid="button-replace-receipt"
                          >
                            {uploadReceiptMutation.isPending ? (
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            ) : (
                              <Upload className="w-4 h-4 mr-2" />
                            )}
                            {currentLanguage === 'it' ? 'Sostituisci' : 'Replace'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      /* No receipt yet - show upload button */
                      <Button 
                        variant="outline" 
                        className="w-full border-amber-300 text-amber-700 hover:bg-amber-50 shadow-sm"
                        onClick={() => receiptInputRef.current?.click()}
                        disabled={uploadReceiptMutation.isPending}
                        data-testid="button-upload-receipt"
                      >
                        {uploadReceiptMutation.isPending ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Receipt className="w-4 h-4 mr-2" />
                        )}
                        {uploadReceiptMutation.isPending 
                          ? (currentLanguage === 'it' ? 'Caricamento...' : 'Uploading...')
                          : (currentLanguage === 'it' ? 'Carica Ricevuta' : 'Upload Receipt')}
                      </Button>
                    )}
                  </CardContent>
                </Card>

                {/* 4. Communication */}
                <Card className="border-purple-200 hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                        <MessageSquare className="w-4 h-4 text-purple-600" />
                      </div>
                      {currentLanguage === 'it' ? 'Comunicazione' : 'Communication'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-slate-500 mb-4">
                      {currentLanguage === 'it' 
                        ? 'Messaggi tra ispettore, proprietario e team Fagri' 
                        : 'Messages between inspector, owner and Fagri team'}
                    </p>
                    <Button 
                      variant="outline" 
                      className="w-full border-purple-300 text-purple-700 hover:bg-purple-50 shadow-sm"
                      data-testid="button-open-communication"
                    >
                      <MessageSquare className="w-4 h-4 mr-2" />
                      {currentLanguage === 'it' ? 'Apri Comunicazione' : 'Open Communication'}
                    </Button>
                    {/* Communication preview placeholder */}
                    <div className="mt-4 pt-4 border-t border-purple-100">
                      <div className="text-center py-4 text-slate-400">
                        <MessageSquare className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="text-xs">
                          {currentLanguage === 'it' ? 'Nessun messaggio' : 'No messages'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

              </div>
            </div>
          </TabsContent>

          <TabsContent value="certification">
            {isCertificationStaff ? (
              /* Certification Staff View - Full operational tools */
              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-amber-600" />
                      {currentLanguage === 'it' ? 'Fattura Ispezione' : 'Inspection Invoice'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-slate-600">
                      {currentLanguage === 'it' 
                        ? 'Crea una fattura per il lavoro di ispezione e certificazione.' 
                        : 'Create an invoice for inspection and certification work.'}
                    </p>
                    <Button className="w-full gap-2 bg-amber-600 hover:bg-amber-700" data-testid="btn-create-invoice">
                      <Receipt className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Crea Fattura' : 'Create Invoice'}
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Award className="w-5 h-5 text-emerald-600" />
                      {currentLanguage === 'it' ? 'Certificato di Conformità' : 'Conformity Certificate'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-slate-600">
                      {currentLanguage === 'it' 
                        ? 'Emetti il Certificato di Conformità EUFD2025-001 per questo progetto.' 
                        : 'Issue the EUFD2025-001 Conformity Certificate for this project.'}
                    </p>
                    <Button className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700" data-testid="btn-issue-certificate">
                      <Award className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Emetti Certificato' : 'Issue Certificate'}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            ) : (
              /* Project Owner / Team Member View - Certificate Status Cards */
              <div className="space-y-6">
                {/* Section Header */}
                <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
                  <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <Award className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-slate-800">
                      {currentLanguage === 'it' ? 'I Tuoi Certificati' : 'Your Certificates'}
                    </h2>
                    <p className="text-sm text-slate-500">
                      {currentLanguage === 'it' ? 'Stato dei certificati per il tuo progetto' : 'Certificate status for your project'}
                    </p>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                  {/* 1. Blockchain KYC Certificate - COMPLETED (White card, colored icon, green badge) */}
                  <Card className="border-slate-200 bg-white shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2 text-base">
                          <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Link2 className="w-4 h-4 text-blue-600" />
                          </div>
                          {currentLanguage === 'it' ? 'Blockchain KYC' : 'Blockchain KYC'}
                        </CardTitle>
                        <div className="flex items-center gap-1 px-2 py-1 bg-emerald-100 rounded-full">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs font-medium text-emerald-700">
                            {currentLanguage === 'it' ? 'Completato' : 'Completed'}
                          </span>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-slate-600 mb-4">
                        {currentLanguage === 'it' 
                          ? 'Verifica KYC/AML completata. La tua azienda è stata verificata e registrata sulla blockchain per garantire trasparenza e conformità normativa.' 
                          : 'KYC/AML verification completed. Your company has been verified and registered on blockchain to ensure transparency and regulatory compliance.'}
                      </p>
                      <Button 
                        variant="outline" 
                        className={`w-full border-emerald-300 text-emerald-700 hover:bg-emerald-50 shadow-sm transition-all duration-300 ${isLoadingKYCCert ? 'bg-emerald-50' : ''}`}
                        data-testid="button-view-blockchain-kyc"
                        disabled={isLoadingKYCCert}
                        onClick={async () => {
                          try {
                            setIsLoadingKYCCert(true);
                            const companyId = auditData?.company?.id;
                            if (!companyId) {
                              toast({
                                title: currentLanguage === 'it' ? 'Errore' : 'Error',
                                description: currentLanguage === 'it' ? 'ID azienda non trovato' : 'Company ID not found',
                                variant: 'destructive'
                              });
                              return;
                            }
                            const response = await fetch(`/api/companies/${companyId}/certificate/preview`, {
                              method: 'GET',
                              credentials: 'include',
                              headers: { 'Content-Type': 'application/json' }
                            });
                            if (response.ok) {
                              const certificateData = await response.json();
                              setPreviewCertificate(certificateData);
                              setShowKYCCertificateModal(true);
                            } else {
                              toast({
                                title: currentLanguage === 'it' ? 'Certificato Non Trovato' : 'Certificate Not Found',
                                description: currentLanguage === 'it' ? 'Impossibile trovare il certificato KYC.' : 'Could not find KYC certificate.',
                                variant: 'destructive'
                              });
                            }
                          } catch (error) {
                            toast({
                              title: currentLanguage === 'it' ? 'Errore' : 'Error',
                              description: currentLanguage === 'it' ? 'Impossibile visualizzare certificato.' : 'Failed to display certificate.',
                              variant: 'destructive'
                            });
                          } finally {
                            setIsLoadingKYCCert(false);
                          }
                        }}
                      >
                        {isLoadingKYCCert ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            {currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}
                          </>
                        ) : (
                          <>
                            <Link2 className="w-4 h-4 mr-2" />
                            {currentLanguage === 'it' ? 'Visualizza Certificato' : 'View Certificate'}
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>

                  {/* 2. Fagri Digital Conformity Certificate - COMPLETED (White card, colored icon, green badge) */}
                  <Card className="border-slate-200 bg-white shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2 text-base">
                          <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                            <Shield className="w-4 h-4 text-emerald-600" />
                          </div>
                          {currentLanguage === 'it' ? 'Fagri Digital' : 'Fagri Digital'}
                        </CardTitle>
                        <div className="flex items-center gap-1 px-2 py-1 bg-emerald-100 rounded-full">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs font-medium text-emerald-700">
                            {currentLanguage === 'it' ? 'Completato' : 'Completed'}
                          </span>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-slate-600 mb-4">
                        {currentLanguage === 'it' 
                          ? 'Certificato di Conformità del progetto secondo lo standard EUFD2025-001. Attesta che il progetto soddisfa i requisiti tecnici per la certificazione CO₂.' 
                          : 'Project Conformity Certificate according to EUFD2025-001 standard. Confirms the project meets technical requirements for CO₂ certification.'}
                      </p>
                      <Button 
                        variant="outline" 
                        className={`w-full border-emerald-300 text-emerald-700 hover:bg-emerald-50 shadow-sm transition-all duration-300 ${isLoadingFagriCert ? 'bg-emerald-50' : ''}`}
                        data-testid="button-view-fagri-certificate"
                        disabled={isLoadingFagriCert}
                        onClick={async () => {
                          try {
                            setIsLoadingFagriCert(true);
                            const projectIdForCert = auditData?.project?.id;
                            const projectTypeForCert = auditData?.project?.projectType;
                            if (!projectIdForCert) {
                              toast({
                                title: currentLanguage === 'it' ? 'Errore' : 'Error',
                                description: currentLanguage === 'it' ? 'ID progetto non trovato' : 'Project ID not found',
                                variant: 'destructive'
                              });
                              return;
                            }
                            // Use corporate-certificate endpoint for FINAL certificate (after payment confirmation)
                            const apiEndpoint = projectTypeForCert === 'renewable_energy' 
                              ? `/api/renewable-energy-projects/${projectIdForCert}/corporate-certificate`
                              : `/api/carbon-farming-projects/${projectIdForCert}/corporate-certificate`;
                            const response = await fetch(apiEndpoint, {
                              method: 'GET',
                              credentials: 'include',
                              headers: { 'Content-Type': 'application/json' }
                            });
                            if (response.ok) {
                              const responseData = await response.json();
                              // Extract certificate from response (API returns { success: true, certificate: {...} })
                              const certificateData = responseData.certificate || responseData;
                              setPreviewCertificate(certificateData);
                              setShowConformityCertificateModal(true);
                            } else {
                              const errorData = await response.json().catch(() => ({}));
                              toast({
                                title: currentLanguage === 'it' ? 'Certificato Non Disponibile' : 'Certificate Not Available',
                                description: errorData.message || (currentLanguage === 'it' ? 'Il certificato di conformità non è ancora disponibile.' : 'The conformity certificate is not yet available.'),
                                variant: 'destructive'
                              });
                            }
                          } catch (error) {
                            toast({
                              title: currentLanguage === 'it' ? 'Errore' : 'Error',
                              description: currentLanguage === 'it' ? 'Impossibile visualizzare certificato.' : 'Failed to display certificate.',
                              variant: 'destructive'
                            });
                          } finally {
                            setIsLoadingFagriCert(false);
                          }
                        }}
                      >
                        {isLoadingFagriCert ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            {currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}
                          </>
                        ) : (
                          <>
                            <Award className="w-4 h-4 mr-2" />
                            {currentLanguage === 'it' ? 'Visualizza Certificato' : 'View Certificate'}
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>

                  {/* 3. Suolo e Salute Conformity Certificate - PENDING (White card, logo, red badge + button) */}
                  <Card className="border-slate-200 bg-white shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2 text-base">
                          <img src={suoloESaluteLogo} alt="Suolo e Salute" className="w-8 h-8 object-contain" />
                          {currentLanguage === 'it' ? 'Suolo e Salute' : 'Suolo e Salute'}
                        </CardTitle>
                        <div className="flex items-center gap-1 px-2 py-1 bg-red-100 rounded-full">
                          <Clock className="w-4 h-4 text-red-600" />
                          <span className="text-xs font-medium text-red-700">
                            {currentLanguage === 'it' ? 'In Corso' : 'In Progress'}
                          </span>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-slate-600 mb-4">
                        {currentLanguage === 'it' 
                          ? 'Certificazione finale da Suolo e Salute come Organismo di Controllo accreditato. Questo certificato sarà disponibile al completamento dell\'ispezione.' 
                          : 'Final certification from Suolo e Salute as accredited Control Body. This certificate will be available upon completion of the inspection.'}
                      </p>
                      <Button 
                        variant="outline" 
                        className="w-full border-red-300 text-red-600 bg-white hover:bg-red-50 shadow-sm pointer-events-none cursor-not-allowed"
                        aria-disabled="true"
                        data-testid="button-view-suolo-certificate"
                      >
                        <Clock className="w-4 h-4 mr-2" />
                        {currentLanguage === 'it' ? 'In Attesa' : 'Pending'}
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                {/* CO2 Credits Section - Professional Design */}
                {(() => {
                  // For renewable energy, calculate ANNUAL net CO2 (divide by project duration)
                  const totalNetCO2 = auditData?.calculations?.netCO2 || 0;
                  const projectDurationYears = auditData?.project?.projectDurationYears || 1;
                  const isRenewableEnergy = auditData?.project?.projectType === 'renewable_energy';
                  
                  // Annual CO2 for certificates (renewable energy uses yearly rate, carbon farming already annual)
                  const annualNetCO2 = isRenewableEnergy 
                    ? totalNetCO2 / projectDurationYears 
                    : totalNetCO2;
                  
                  const netCO2 = annualNetCO2;
                  const totalCertificates = Math.ceil(netCO2);
                  const projectCode = auditData?.project?.projectCode || 'PROJ';
                  
                  // Generate certificate numbers for display
                  const generateCertificateId = (num: number) => {
                    return `${projectCode}-${String(num).padStart(5, '0')}`;
                  };
                  
                  // Filter certificates by search
                  const allCertificateNumbers = Array.from({ length: totalCertificates }, (_, i) => i + 1);
                  const filteredCertificates = creditSearchQuery 
                    ? allCertificateNumbers.filter(num => 
                        generateCertificateId(num).toLowerCase().includes(creditSearchQuery.toLowerCase()) ||
                        String(num).includes(creditSearchQuery)
                      )
                    : allCertificateNumbers;
                  
                  // Pagination
                  const totalPages = Math.ceil(filteredCertificates.length / CREDITS_PER_PAGE);
                  const paginatedCertificates = filteredCertificates.slice(
                    (creditCurrentPage - 1) * CREDITS_PER_PAGE,
                    creditCurrentPage * CREDITS_PER_PAGE
                  );
                  
                  if (totalCertificates === 0) return null;
                  
                  return (
                    <div className="mt-8 space-y-4">
                      {/* Summary Card with Pastel Blue Header */}
                      <Card className="border-slate-200 bg-white shadow-sm overflow-hidden">
                        <div className="bg-blue-50 border-b border-blue-100 px-6 py-4">
                          <CardTitle className="text-base font-semibold text-slate-800">
                            {currentLanguage === 'it' ? 'Crediti CO₂ Certificati' : 'Certified CO₂ Credits'}
                          </CardTitle>
                          <p className="text-sm text-slate-500 mt-1">
                            {currentLanguage === 'it' 
                              ? 'Portafoglio crediti verificati secondo lo standard EUFD2025-001' 
                              : 'Verified credits portfolio according to EUFD2025-001 standard'}
                          </p>
                        </div>
                        <CardContent className="pt-5 pb-5">
                          <div className="grid grid-cols-3 gap-6">
                            <div className="text-center">
                              <div className="text-3xl font-semibold text-slate-800">{totalCertificates}</div>
                              <div className="text-xs text-slate-500 mt-1">
                                {currentLanguage === 'it' ? 'Crediti Annuali' : 'Annual Credits'}
                              </div>
                              <div className="text-xs text-blue-600 mt-0.5">
                                {new Date().getFullYear()}
                              </div>
                            </div>
                            <div className="text-center border-l border-r border-slate-100">
                              <div className="text-3xl font-semibold text-slate-800">{netCO2.toFixed(2)}</div>
                              <div className="text-xs text-slate-500 mt-1">
                                {currentLanguage === 'it' ? 'Tonnellate CO₂/Anno' : 'Tonnes CO₂/Year'}
                              </div>
                            </div>
                            <div className="text-center">
                              <div className="flex items-center justify-center">
                                {(auditData?.project?.status === 'certified' || auditData?.project?.status === 'verified') ? (
                                  <Badge variant="outline" className="text-blue-700 border-blue-300 bg-blue-50">
                                    <CheckCircle className="w-3 h-3 mr-1.5" />
                                    {currentLanguage === 'it' ? 'Verificato' : 'Verified'}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50">
                                    <Clock className="w-3 h-3 mr-1.5" />
                                    {currentLanguage === 'it' ? 'In Verifica' : 'Pending'}
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 mt-2">EUFD2025-001</div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Certificate List Card */}
                      <Card className="border-slate-200 bg-white shadow-sm overflow-hidden">
                        <div className="bg-blue-50 border-b border-blue-100 px-6 py-3">
                          <div className="flex items-center justify-between flex-wrap gap-4">
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-medium text-slate-700">
                                {currentLanguage === 'it' ? 'Elenco Crediti' : 'Credit List'}
                              </span>
                              <span className="text-xs text-slate-500">
                                {filteredCertificates.length} {currentLanguage === 'it' ? 'di' : 'of'} {totalCertificates}
                              </span>
                            </div>
                            <div className="relative w-56">
                              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                              <Input
                                placeholder={currentLanguage === 'it' ? 'Cerca...' : 'Search...'}
                                value={creditSearchQuery}
                                onChange={(e) => {
                                  setCreditSearchQuery(e.target.value);
                                  setCreditCurrentPage(1);
                                }}
                                className="pl-9 h-8 text-sm bg-white"
                                data-testid="input-search-credits"
                              />
                            </div>
                          </div>
                        </div>
                        <CardContent className="pt-4">
                          {/* Professional Table-like Grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
                            {paginatedCertificates.map((num) => (
                              <button
                                key={num}
                                onClick={() => {
                                  setSelectedCreditNumber(num);
                                  setShowCO2CreditModal(true);
                                }}
                                className="group bg-white border border-slate-200 hover:border-slate-400 rounded-lg p-3 transition-colors text-left"
                                data-testid={`btn-credit-${num}`}
                              >
                                <div className="text-xs text-slate-400 mb-0.5">
                                  {currentLanguage === 'it' ? `#${num} di ${totalCertificates}` : `#${num} of ${totalCertificates}`}
                                </div>
                                <div className="text-xs font-mono text-slate-700 truncate">
                                  {generateCertificateId(num)}
                                </div>
                                <div className="text-xs text-slate-500 mt-1">1 t CO₂</div>
                              </button>
                            ))}
                          </div>
                          
                          {/* Empty State */}
                          {filteredCertificates.length === 0 && (
                            <div className="text-center py-8 text-slate-500">
                              <p className="text-sm">{currentLanguage === 'it' ? 'Nessun risultato' : 'No results'}</p>
                            </div>
                          )}
                          
                          {/* Pagination */}
                          {totalPages > 1 && (
                            <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t border-slate-100">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCreditCurrentPage(p => Math.max(1, p - 1))}
                                disabled={creditCurrentPage === 1}
                                className="h-7 px-2"
                                data-testid="btn-credits-prev"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </Button>
                              <span className="text-xs text-slate-500 px-3">
                                {creditCurrentPage} / {totalPages}
                              </span>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCreditCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={creditCurrentPage === totalPages}
                                className="h-7 px-2"
                                data-testid="btn-credits-next"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  );
                })()}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* EUFD2025-001 Standard Dialog */}
      <Dialog open={showStandardDialog} onOpenChange={setShowStandardDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader className="border-b pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-emerald-100 rounded-xl">
                  <Shield className="w-6 h-6 text-emerald-700" />
                </div>
                <div>
                  <DialogTitle className="text-xl">
                    {currentLanguage === 'it' ? 'Standard di Certificazione EUFD2025-001' : 'EUFD2025-001 Certification Standard'}
                  </DialogTitle>
                  <DialogDescription>
                    {currentLanguage === 'it' ? 'Documentazione ufficiale per la certificazione dei crediti di carbonio' : 'Official documentation for carbon credit certification'}
                  </DialogDescription>
                </div>
              </div>
              <img src={suoloESaluteLogo} alt="Suolo e Salute" className="h-12 w-auto" />
            </div>
          </DialogHeader>
          
          <ScrollArea className="h-[60vh] pr-4">
            <div className="space-y-6 py-4">
              {/* Overview Section */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                  <Info className="w-5 h-5 text-emerald-600" />
                  {currentLanguage === 'it' ? 'Panoramica dello Standard' : 'Standard Overview'}
                </h3>
                <p className="text-slate-600">
                  {auditData?.project?.projectType === 'renewable_energy' ? (
                    currentLanguage === 'it' 
                      ? 'Lo standard EUFD2025-001 è un framework di certificazione sviluppato per la verifica e validazione dei crediti di carbonio nel settore delle energie rinnovabili. Questo standard integra le metodologie ISO 14064-1:2018 per la quantificazione delle emissioni di gas serra evitate e ISO 14067:2018 per il calcolo dell\'impronta di carbonio.'
                      : 'The EUFD2025-001 standard is a certification framework developed for the verification and validation of carbon credits in the renewable energy sector. This standard integrates ISO 14064-1:2018 methodologies for avoided greenhouse gas emission quantification and ISO 14067:2018 for carbon footprint calculation.'
                  ) : (
                    currentLanguage === 'it' 
                      ? 'Lo standard EUFD2025-001 è un framework di certificazione sviluppato per la verifica e validazione dei crediti di carbonio nel settore agricolo europeo. Questo standard integra le metodologie ISO 14064-1:2018 per la quantificazione delle emissioni di gas serra e ISO 14067:2018 per il calcolo dell\'impronta di carbonio dei prodotti.'
                      : 'The EUFD2025-001 standard is a certification framework developed for the verification and validation of carbon credits in the European agricultural sector. This standard integrates ISO 14064-1:2018 methodologies for greenhouse gas emission quantification and ISO 14067:2018 for product carbon footprint calculation.'
                  )}
                </p>
              </div>

              {/* Key Requirements */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-slate-800">
                  {currentLanguage === 'it' ? 'Requisiti Principali' : 'Key Requirements'}
                </h3>
                <div className="grid gap-3">
                  {auditData?.project?.projectType === 'renewable_energy' ? (
                    <>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '1. Documentazione dell\'Impianto' : '1. Plant Documentation'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Tutti i progetti devono fornire documentazione completa dell\'impianto, specifiche tecniche, dati di produzione e connessione alla rete.'
                            : 'All projects must provide complete plant documentation, technical specifications, production data and grid connection details.'}
                        </p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '2. Calcolo delle Emissioni Evitate' : '2. Avoided Emission Calculation'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? <>Utilizzo del moltiplicatore standard 0.53 kg CO₂/kWh basato sulla produzione energetica annuale verificata con <span className="text-orange-600 underline decoration-dotted cursor-pointer hover:text-orange-700" onClick={() => setShowSafetyFactorDialog(true)}>fattore di sicurezza del 2%</span> e <span className="text-blue-600 underline decoration-dotted cursor-pointer hover:text-blue-700" onClick={() => setShowGuaranteeFundDialog(true)}>deduzione del 5% per il Fondo di Garanzia</span>.</>
                            : <>Use of standard multiplier 0.53 kg CO₂/kWh based on verified annual energy production with <span className="text-orange-600 underline decoration-dotted cursor-pointer hover:text-orange-700" onClick={() => setShowSafetyFactorDialog(true)}>2% safety factor</span> and <span className="text-blue-600 underline decoration-dotted cursor-pointer hover:text-blue-700" onClick={() => setShowGuaranteeFundDialog(true)}>5% deduction for Guarantee Fund</span>.</>}
                        </p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '3. Verifica Indipendente' : '3. Independent Verification'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Ispezione tecnica obbligatoria da parte di ispettori certificati per validare i dati di produzione e le specifiche dell\'impianto.'
                            : 'Mandatory technical inspection by certified inspectors to validate production data and plant specifications.'}
                        </p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '4. Certificato di Conformità' : '4. Conformity Certificate'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Emissione del Certificato di Conformità con validità di 12 mesi, registrato sulla blockchain G8Chain per immutabilità.'
                            : 'Issuance of Conformity Certificate with 12-month validity, registered on G8Chain blockchain for immutability.'}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '1. Documentazione del Progetto' : '1. Project Documentation'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Tutti i progetti devono fornire documentazione completa delle parcelle catastali, tipologie di colture, e metodologie di gestione del suolo.'
                            : 'All projects must provide complete documentation of cadastral parcels, crop types, and soil management methodologies.'}
                        </p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '2. Calcolo delle Emissioni' : '2. Emission Calculation'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? <>Utilizzo del moltiplicatore standard 0.53 kg CO₂/kWh con <span className="text-orange-600 underline decoration-dotted cursor-pointer hover:text-orange-700" onClick={() => setShowSafetyFactorDialog(true)}>fattore di sicurezza del 2%</span> e <span className="text-blue-600 underline decoration-dotted cursor-pointer hover:text-blue-700" onClick={() => setShowGuaranteeFundDialog(true)}>deduzione del 5% per il Fondo di Garanzia</span>.</>
                            : <>Use of standard multiplier 0.53 kg CO₂/kWh with <span className="text-orange-600 underline decoration-dotted cursor-pointer hover:text-orange-700" onClick={() => setShowSafetyFactorDialog(true)}>2% safety factor</span> and <span className="text-blue-600 underline decoration-dotted cursor-pointer hover:text-blue-700" onClick={() => setShowGuaranteeFundDialog(true)}>5% deduction for Guarantee Fund</span>.</>}
                        </p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '3. Verifica Indipendente' : '3. Independent Verification'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Ispezione in loco obbligatoria da parte di ispettori certificati Suolo e Salute per validare i dati dichiarati.'
                            : 'Mandatory on-site inspection by certified Suolo e Salute inspectors to validate declared data.'}
                        </p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                        <h4 className="font-medium text-slate-800 mb-2">
                          {currentLanguage === 'it' ? '4. Certificato di Conformità' : '4. Conformity Certificate'}
                        </h4>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it'
                            ? 'Emissione del Certificato di Conformità con validità di 12 mesi, registrato sulla blockchain G8Chain per immutabilità.'
                            : 'Issuance of Conformity Certificate with 12-month validity, registered on G8Chain blockchain for immutability.'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Compliance Standards */}
              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-slate-800">
                  {currentLanguage === 'it' ? 'Standard di Conformità' : 'Compliance Standards'}
                </h3>
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                    <div className="font-medium text-emerald-800">ISO 14064-1:2018</div>
                    <p className="text-sm text-emerald-700 mt-1">
                      {currentLanguage === 'it' ? 'Quantificazione delle Emissioni GHG' : 'GHG Emission Quantification'}
                    </p>
                  </div>
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <div className="font-medium text-blue-800">ISO 14067:2018</div>
                    <p className="text-sm text-blue-700 mt-1">
                      {currentLanguage === 'it' ? 'Carbon Footprint di Prodotto' : 'Product Carbon Footprint'}
                    </p>
                  </div>
                  <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                    <div className="font-medium text-amber-800">UNI EN ISO 14001:2015</div>
                    <p className="text-sm text-amber-700 mt-1">
                      {currentLanguage === 'it' ? 'Sistema di Gestione Ambientale' : 'Environmental Management System'}
                    </p>
                  </div>
                  <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                    <div className="font-medium text-purple-800">D.Lgs. 152/2006</div>
                    <p className="text-sm text-purple-700 mt-1">
                      {currentLanguage === 'it' ? 'Normativa Ambientale Italiana' : 'Italian Environmental Regulation'}
                    </p>
                  </div>
                </div>
              </div>

              {/* About Suolo e Salute */}
              <div className="space-y-3 p-4 bg-gradient-to-r from-emerald-50 to-white rounded-lg border border-emerald-200">
                <div className="flex items-center gap-3">
                  <img src={suoloESaluteLogo} alt="Suolo e Salute" className="h-10 w-auto" />
                  <h3 className="text-lg font-semibold text-slate-800">
                    {currentLanguage === 'it' ? 'Chi è Suolo e Salute' : 'About Suolo e Salute'}
                  </h3>
                </div>
                <p className="text-slate-600">
                  {currentLanguage === 'it'
                    ? 'Suolo e Salute è un organismo di controllo e certificazione autorizzato dal Ministero delle Politiche Agricole, Alimentari e Forestali (MIPAAF). Con oltre 50 anni di esperienza, è leader nella certificazione biologica e nella sostenibilità ambientale in Italia.'
                    : 'Suolo e Salute is a control and certification body authorized by the Italian Ministry of Agriculture, Food and Forestry (MIPAAF). With over 50 years of experience, it is a leader in organic certification and environmental sustainability in Italy.'}
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-100"
                  onClick={() => window.open('https://www.suoloesalute.it', '_blank')}
                >
                  <ExternalLink className="w-4 h-4" />
                  {currentLanguage === 'it' ? 'Visita il sito di Suolo e Salute' : 'Visit Suolo e Salute website'}
                </Button>
              </div>
            </div>
          </ScrollArea>

          <div className="border-t pt-4 flex justify-between items-center">
            <p className="text-xs text-slate-500">
              {currentLanguage === 'it' ? 'Versione: EUFD2025-001 v03.0 - 18 Novembre 2025' : 'Version: EUFD2025-001 v03.0 - 18 November 2025'}
            </p>
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                size="sm"
                className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = '/documents/EUFD2025-001-Standard.pdf';
                  link.download = 'EUFD2025-001_Standard_v03.0.pdf';
                  link.click();
                }}
                data-testid="btn-download-standard-pdf"
              >
                <Download className="w-4 h-4" />
                {currentLanguage === 'it' ? 'Scarica Standard' : 'Download Standard'}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setShowStandardDialog(false)}
                className="gap-2"
              >
                <X className="w-4 h-4" />
                {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Interactive Satellite Map Modal */}
      <Dialog open={showSatelliteModal} onOpenChange={setShowSatelliteModal}>
        <DialogContent className="max-w-5xl max-h-[90vh] p-0">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle className="flex items-center gap-3">
              <Camera className="w-5 h-5 text-blue-600" />
              <span>
                {satelliteModalType === 'close' 
                  ? (currentLanguage === 'it' ? 'Vista Satellitare Ravvicinata' : 'Close-up Satellite View')
                  : (currentLanguage === 'it' ? 'Vista Satellitare Panoramica' : 'Panoramic Satellite View')
                }
              </span>
              <Badge variant="outline" className="ml-auto">
                {auditData?.project?.projectCode}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          
          <div className="px-6 pb-2">
            <div className="flex items-center gap-4 text-sm text-slate-600">
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                <span>{currentLanguage === 'it' ? 'Posizione:' : 'Location:'}</span>
                <span className="font-mono text-xs">
                  {hasCoordinates 
                    ? `${projectCoords.latitude!.toFixed(6)}°N, ${projectCoords.longitude!.toFixed(6)}°E`
                    : 'N/A'
                  }
                </span>
              </div>
              <div className="flex items-center gap-1">
                {auditData?.project?.projectType === 'carbon_farming' ? (
                  <Leaf className="w-4 h-4" />
                ) : (
                  <Zap className="w-4 h-4" />
                )}
                <span>
                  {auditData?.project?.projectType === 'carbon_farming' 
                    ? `${auditData?.calculations?.totalSurfaceHa?.toFixed(2) || '0'} ha`
                    : `${auditData?.project?.plantPowerKw || 0} kW`
                  }
                </span>
              </div>
            </div>
          </div>

          <div className="p-6 pt-4">
            {/* Interactive Map Container */}
            <div className="bg-slate-100 border-2 border-slate-200 rounded-lg overflow-hidden" style={{ height: '500px' }}>
              {hasCoordinates ? (
                <iframe
                  src={`https://maps.google.com/maps?q=${projectCoords.latitude},${projectCoords.longitude}&hl=${currentLanguage}&z=${satelliteModalType === 'close' ? '17' : '13'}&t=k&output=embed`}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={currentLanguage === 'it' ? 'Mappa Satellitare Interattiva' : 'Interactive Satellite Map'}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-slate-500">
                  <div className="text-center">
                    <MapPin className="w-12 h-12 mx-auto mb-4 text-slate-400" />
                    <p>{currentLanguage === 'it' ? 'Coordinate GPS non disponibili' : 'GPS coordinates not available'}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Map Controls - Clean Design */}
            <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Button
                    size="sm"
                    variant={satelliteModalType === 'close' ? 'default' : 'outline'}
                    onClick={() => setSatelliteModalType('close')}
                    className="text-xs px-4"
                    data-testid="btn-close-view"
                  >
                    {currentLanguage === 'it' ? 'Vista Ravvicinata' : 'Close View'}
                  </Button>
                  <Button
                    size="sm"
                    variant={satelliteModalType === 'wide' ? 'default' : 'outline'}
                    onClick={() => setSatelliteModalType('wide')}
                    className="text-xs px-4"
                    data-testid="btn-wide-view"
                  >
                    {currentLanguage === 'it' ? 'Vista Panoramica' : 'Panoramic View'}
                  </Button>
                </div>
                <div className="text-xs text-slate-600">
                  {currentLanguage === 'it' 
                    ? 'Utilizza i controlli nella mappa per navigare'
                    : 'Use map controls to navigate'
                  }
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Safety Factor (2%) Explanation Dialog */}
      <Dialog open={showSafetyFactorDialog} onOpenChange={setShowSafetyFactorDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="border-b pb-4">
            <DialogTitle className="text-xl font-bold text-slate-800">
              {currentLanguage === 'it' ? 'Framework di Calcolo Matematico EUFD2025-001' : 'EUFD2025-001 Mathematical Calculation Framework'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Section Title */}
            <h4 className="text-lg font-semibold text-orange-700">
              {currentLanguage === 'it' ? 'Calcolo Margine di Sicurezza' : 'Safety Margin Calculation'}
            </h4>
            
            {/* Formula Box */}
            <div className="bg-amber-50 border-2 border-amber-300 rounded-lg p-6 text-center">
              <h5 className="font-semibold text-slate-800 mb-4">
                {currentLanguage === 'it' ? 'Calcolo Margine di Sicurezza' : 'Safety Margin Calculation'}
              </h5>
              <div className="bg-white border border-amber-200 rounded p-4 font-mono text-lg">
                Margin = CO₂_gross × 0.02
              </div>
              <p className="text-sm text-slate-500 mt-2">EUFD2025-001 §7.2</p>
            </div>

            {/* Regulation Reference */}
            <div>
              <h5 className="font-semibold text-blue-700 mb-2">
                {currentLanguage === 'it' 
                  ? 'Regolamento basato sull\'Unione Europea EUFD2025-001 - Articolo 7.2:' 
                  : 'European Union Based Regulation EUFD2025-001 - Article 7.2:'}
              </h5>
              <p className="text-slate-600">
                {currentLanguage === 'it'
                  ? 'Il margine di sicurezza del 2% è obbligatorio per tutti i progetti di carbon farming secondo la direttiva EUFD2025-001. Questo margine protegge dalla variabilità climatica, eventi meteorologici estremi, malattie delle colture e altri fattori di rischio esterni che potrebbero impattare negativamente l\'assorbimento di CO₂.'
                  : 'The 2% safety margin is mandatory for all carbon farming projects under directive EUFD2025-001. This margin protects against climate variability, extreme weather events, crop diseases, and other external risk factors that could negatively impact CO₂ absorption.'}
              </p>
            </div>

            {/* Regulatory References */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h5 className="font-semibold text-slate-700 mb-3">
                {currentLanguage === 'it' ? 'Riferimenti Normativi:' : 'Regulatory References:'}
              </h5>
              <ul className="space-y-1 text-sm text-slate-600">
                <li>• EUFD2025-001 Article 7.2 - Safety Margins</li>
                <li>• EU Regulation 2021/1119 (European Climate Law)</li>
                <li>• EU Carbon Farming Initiative</li>
                <li>• ISO 14064-1:2018 - Greenhouse Gas Quantification</li>
              </ul>
            </div>
          </div>

          <div className="flex justify-end border-t pt-4">
            <Button onClick={() => setShowSafetyFactorDialog(false)} data-testid="btn-close-safety-dialog">
              {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Guarantee Fund (5%) Explanation Dialog */}
      <Dialog open={showGuaranteeFundDialog} onOpenChange={setShowGuaranteeFundDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="border-b pb-4">
            <DialogTitle className="text-xl font-bold text-slate-800">
              {currentLanguage === 'it' ? 'Framework di Calcolo Matematico EUFD2025-001' : 'EUFD2025-001 Mathematical Calculation Framework'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Section Title */}
            <h4 className="text-lg font-semibold text-blue-700">
              {currentLanguage === 'it' ? 'Calcolo Riserva Assicurativa' : 'Insurance Reserve Calculation'}
            </h4>
            
            {/* Formula Box */}
            <div className="bg-blue-50 border-2 border-blue-300 rounded-lg p-6 text-center">
              <h5 className="font-semibold text-slate-800 mb-4">
                {currentLanguage === 'it' ? 'Calcolo Riserva Assicurativa' : 'Insurance Reserve Calculation'}
              </h5>
              <div className="bg-white border border-blue-200 rounded p-4 font-mono text-lg">
                Reserve = CO₂_gross × 0.05
              </div>
              <p className="text-sm text-slate-500 mt-2">EUFD2025-001 §8.1</p>
            </div>

            {/* Regulation Reference */}
            <div>
              <h5 className="font-semibold text-blue-700 mb-2">
                {currentLanguage === 'it' 
                  ? 'Regolamento basato sull\'Unione Europea EUFD2025-001 - Articolo 8.1:' 
                  : 'European Union Based Regulation EUFD2025-001 - Article 8.1:'}
              </h5>
              <p className="text-slate-600">
                {currentLanguage === 'it'
                  ? 'La riserva assicurativa del 5% (Fondo di Garanzia) è un fondo obbligatorio di mitigazione del rischio del progetto secondo EUFD2025-001. Questo fondo garantisce la stabilità a lungo termine dei crediti di carbonio emessi e fornisce copertura contro il rischio di reversibilità dell\'assorbimento di CO₂, eventi di forza maggiore e cambiamenti nell\'uso del suolo.'
                  : 'The 5% insurance reserve (Guarantee Fund) is a mandatory project risk mitigation fund under EUFD2025-001. This fund ensures long-term stability of issued carbon credits and provides coverage against CO₂ absorption reversibility risk, force majeure events, and land use changes.'}
              </p>
            </div>

            {/* Regulatory References */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h5 className="font-semibold text-slate-700 mb-3">
                {currentLanguage === 'it' ? 'Riferimenti Normativi:' : 'Regulatory References:'}
              </h5>
              <ul className="space-y-1 text-sm text-slate-600">
                <li>• EUFD2025-001 Article 8.1 - Insurance Reserves</li>
                <li>• EU Taxonomy Regulation 2020/852 - Environmental Objectives</li>
                <li>• EU Carbon Farming Initiative - Risk Mitigation</li>
                <li>• European Green Deal - Nature Restoration Law</li>
                <li>• ISO 14064-1:2018 - Uncertainty Management</li>
              </ul>
            </div>

            {/* Fund Usage */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
              <h5 className="font-semibold text-emerald-700 mb-2">
                {currentLanguage === 'it' ? 'Utilizzo del Fondo di Garanzia:' : 'Guarantee Fund Usage:'}
              </h5>
              <p className="text-sm text-slate-600">
                {currentLanguage === 'it'
                  ? 'Il fondo viene utilizzato per sostituire i crediti di carbonio in caso di perdite verificate nell\'assorbimento di CO₂ dovute a eventi imprevisti, garantendo così l\'integrità ambientale del progetto per l\'intera durata del contratto.'
                  : 'The fund is used to replace carbon credits in case of verified losses in CO₂ absorption due to unforeseen events, thus ensuring the environmental integrity of the project for the entire contract duration.'}
              </p>
            </div>
          </div>

          <div className="flex justify-end border-t pt-4">
            <Button onClick={() => setShowGuaranteeFundDialog(false)} data-testid="btn-close-guarantee-dialog">
              {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Farming Method Explanation Dialog - Shows only relevant method based on project */}
      <Dialog open={showFarmingMethodDialog} onOpenChange={setShowFarmingMethodDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="text-lg font-bold text-slate-800">
              {auditData?.project?.farmingMethod === 'organic'
                ? (currentLanguage === 'it' ? 'Agricoltura Biologica' : 'Organic Farming')
                : (currentLanguage === 'it' ? 'Agricoltura Convenzionale' : 'Conventional Farming')}
            </DialogTitle>
            <DialogDescription>
              {currentLanguage === 'it'
                ? 'Informazioni sul metodo di coltivazione utilizzato in questo progetto.'
                : 'Information about the farming method used in this project.'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-3">
            {/* Organic Farming Section - Only shown for organic projects */}
            {auditData?.project?.farmingMethod === 'organic' && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                <p className="text-sm text-slate-600 mb-3">
                  {currentLanguage === 'it'
                    ? 'L\'agricoltura biologica evita l\'uso di pesticidi sintetici, fertilizzanti chimici e OGM. Si basa su principi ecologici come la rotazione delle colture, il compostaggio e il controllo biologico dei parassiti.'
                    : 'Organic farming avoids synthetic pesticides, chemical fertilizers and GMOs. It is based on ecological principles such as crop rotation, composting and biological pest control.'}
                </p>
                <div className="bg-white border border-emerald-100 rounded p-3">
                  <h5 className="font-semibold text-emerald-700 text-sm mb-2">
                    {currentLanguage === 'it' ? 'Vantaggi per il Carbon Farming:' : 'Benefits for Carbon Farming:'}
                  </h5>
                  <ul className="text-xs text-slate-600 space-y-1">
                    <li>• {currentLanguage === 'it' ? 'Maggiore contenuto di carbonio organico nel suolo' : 'Higher soil organic carbon content'}</li>
                    <li>• {currentLanguage === 'it' ? 'Migliore biodiversità e salute del suolo' : 'Better biodiversity and soil health'}</li>
                    <li>• {currentLanguage === 'it' ? 'Riduzione delle emissioni da input chimici' : 'Reduced emissions from chemical inputs'}</li>
                    <li>• {currentLanguage === 'it' ? 'Pratiche sostenibili a lungo termine' : 'Long-term sustainable practices'}</li>
                  </ul>
                </div>
              </div>
            )}

            {/* Conventional Farming Section - Only shown for conventional projects */}
            {auditData?.project?.farmingMethod !== 'organic' && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <p className="text-sm text-slate-600 mb-3">
                  {currentLanguage === 'it'
                    ? 'L\'agricoltura convenzionale utilizza metodi moderni che possono includere fertilizzanti sintetici e tecnologie avanzate. Può partecipare ai programmi di Carbon Farming adottando pratiche di gestione sostenibile del suolo.'
                    : 'Conventional farming uses modern methods that may include synthetic fertilizers and advanced technologies. It can participate in Carbon Farming programs by adopting sustainable soil management practices.'}
                </p>
                <div className="bg-white border border-amber-100 rounded p-3">
                  <h5 className="font-semibold text-amber-700 text-sm mb-2">
                    {currentLanguage === 'it' ? 'Pratiche di Carbon Farming applicabili:' : 'Applicable Carbon Farming practices:'}
                  </h5>
                  <ul className="text-xs text-slate-600 space-y-1">
                    <li>• {currentLanguage === 'it' ? 'Cover crops e colture di copertura' : 'Cover crops and catch crops'}</li>
                    <li>• {currentLanguage === 'it' ? 'Lavorazione minima o no-till' : 'Minimum or no-till cultivation'}</li>
                    <li>• {currentLanguage === 'it' ? 'Gestione integrata dei residui colturali' : 'Integrated crop residue management'}</li>
                    <li>• {currentLanguage === 'it' ? 'Agroforestazione e piantumazione' : 'Agroforestry and tree planting'}</li>
                  </ul>
                </div>
              </div>
            )}

            {/* Regulatory Reference - Same for both */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <h5 className="font-semibold text-slate-700 text-sm mb-2">
                {currentLanguage === 'it' ? 'Riferimenti Normativi:' : 'Regulatory References:'}
              </h5>
              <ul className="space-y-1 text-xs text-slate-600">
                <li>• EU Regulation 2018/848 - {currentLanguage === 'it' ? 'Produzione biologica e etichettatura' : 'Organic production and labelling'}</li>
                <li>• EU Carbon Farming Initiative - {currentLanguage === 'it' ? 'Pratiche sostenibili' : 'Sustainable practices'}</li>
                <li>• EUFD2025-001 - {currentLanguage === 'it' ? 'Standard di certificazione CO₂' : 'CO₂ certification standard'}</li>
                <li>• ISO 14064-1:2018 - {currentLanguage === 'it' ? 'Quantificazione gas serra' : 'Greenhouse gas quantification'}</li>
              </ul>
            </div>
          </div>

          <div className="flex justify-end border-t pt-3">
            <Button onClick={() => setShowFarmingMethodDialog(false)} data-testid="btn-close-farming-method-dialog">
              {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* KYC Certificate Preview Modal */}
      <Dialog open={showKYCCertificateModal} onOpenChange={setShowKYCCertificateModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {currentLanguage === 'it' ? 'Certificato KYC Blockchain' : 'Blockchain KYC Certificate'}
            </DialogTitle>
          </DialogHeader>
          {previewCertificate && (
            <div className="mt-4">
              <CleanCertificateView certificate={previewCertificate} currentLanguage={currentLanguage} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Conformity Certificate Preview Modal */}
      <Dialog open={showConformityCertificateModal} onOpenChange={setShowConformityCertificateModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {currentLanguage === 'it' ? 'Certificato di Conformità Fagri Digital' : 'Fagri Digital Conformity Certificate'}
            </DialogTitle>
          </DialogHeader>
          {previewCertificate && (
            <div className="mt-4">
              <CleanCertificateView certificate={previewCertificate} currentLanguage={currentLanguage} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* CO2 Credit Certificate Modal - Professional Certificate Design */}
      <Dialog open={showCO2CreditModal} onOpenChange={setShowCO2CreditModal}>
        <DialogContent className="max-w-2xl p-0 max-h-[90vh] overflow-y-auto">
          {selectedCreditNumber && (() => {
            const projectCode = auditData?.project?.projectCode || 'PROJ';
            const certificateId = `${projectCode}-${String(selectedCreditNumber).padStart(5, '0')}`;
            const companyName = auditData?.company?.name || 'Company';
            const projectName = auditData?.project?.displayName || auditData?.project?.projectCode || 'Project';
            const projectType = auditData?.project?.projectType === 'renewable_energy' 
              ? (currentLanguage === 'it' ? 'Energia Rinnovabile' : 'Renewable Energy')
              : 'Carbon Farming';
            const issueDate = new Date().toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-US', { 
              year: 'numeric', month: 'long', day: 'numeric' 
            });
            // For renewable energy, calculate ANNUAL net CO2 (divide by project duration)
            const totalNetCO2 = auditData?.calculations?.netCO2 || 0;
            const projectDurationYears = auditData?.project?.projectDurationYears || 1;
            const isRenewableEnergy = auditData?.project?.projectType === 'renewable_energy';
            const netCO2 = isRenewableEnergy ? totalNetCO2 / projectDurationYears : totalNetCO2;
            const totalCertificates = Math.ceil(netCO2);
            const certificationYear = new Date().getFullYear();
            const projectStatus = auditData?.project?.status || 'pending';
            const isVerified = projectStatus === 'certified' || projectStatus === 'verified';
            
            return (
              <>
              <div ref={co2CertificateRef} data-certificate-content className="bg-white relative overflow-hidden">
                {/* Security Pattern - Left Side */}
                <div className="absolute left-0 top-0 bottom-0 w-16 pointer-events-none opacity-20">
                  <img 
                    src={securityPattern} 
                    alt="" 
                    className="h-full w-auto object-cover"
                  />
                </div>
                
                {/* Security Pattern - Right Side */}
                <div className="absolute right-0 top-0 bottom-0 w-16 pointer-events-none opacity-20">
                  <img 
                    src={securityPattern} 
                    alt="" 
                    className="h-full w-auto object-cover transform scale-x-[-1]"
                  />
                </div>
                
                {/* Header Section - Compact with Centered Logo */}
                <div className="bg-slate-800 px-4 py-3 relative z-10">
                  <div className="flex items-center justify-between">
                    {/* Left: Title */}
                    <div className="flex-1">
                      <h2 className="text-sm font-bold text-white">
                        {currentLanguage === 'it' ? 'CERTIFICATO CO₂' : 'CO₂ CERTIFICATE'}
                      </h2>
                      <p className="text-[10px] text-slate-400">
                        {currentLanguage === 'it' 
                          ? `Credito ${selectedCreditNumber}/${totalCertificates}` 
                          : `Credit ${selectedCreditNumber}/${totalCertificates}`}
                      </p>
                    </div>
                    {/* Center: Logo - Large and Prominent */}
                    <div className="flex-1 flex justify-center">
                      <img 
                        src={fagriLogoWhite} 
                        alt="Fagri Digital" 
                        className="h-14 w-auto object-contain"
                      />
                    </div>
                    {/* Right: Info */}
                    <div className="flex-1 text-right">
                      <div className="font-mono text-[10px] font-semibold text-white">EUFD2025-001</div>
                      <div className="font-mono text-[9px] text-slate-400">{certificateId}</div>
                      <div className="px-1.5 py-0.5 bg-slate-700 rounded text-[9px] font-medium text-white inline-block">
                        {certificationYear}
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* White Content Section with Watermark Background */}
                <div className="px-8 py-6 relative z-10">
                  {/* Watermark Background - Extra Large */}
                  <div 
                    className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden"
                    style={{ opacity: 0.08 }}
                  >
                    <img 
                      src={italyGlobeWatermark} 
                      alt="" 
                      className="w-[900px] h-[900px] object-contain"
                    />
                  </div>
                  
                  {/* Content Layer (above watermark) */}
                  <div className="relative z-10">
                  {/* Certification Statement */}
                  <div className="text-center mb-6">
                    <p className="text-sm text-slate-600 mb-3">
                      {currentLanguage === 'it' 
                        ? 'Con il presente certificato si attesta che' 
                        : 'This certificate attests that'}
                    </p>
                    <h3 className="text-2xl font-bold text-slate-800">{companyName}</h3>
                    <p className="text-sm text-slate-500 mt-1">{projectName}</p>
                  </div>
                  
                  {/* CO2 Amount Statement */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 mb-6 text-center">
                    <p className="text-sm text-slate-600 mb-2">
                      {currentLanguage === 'it' 
                        ? 'ha compensato emissioni di gas serra pari a' 
                        : 'has offset greenhouse gas emissions equivalent to'}
                    </p>
                    <div className="text-3xl font-bold text-blue-700">1 {currentLanguage === 'it' ? 'Tonnellata' : 'Tonne'} CO₂</div>
                    <p className="text-xs text-slate-500 mt-2">
                      {currentLanguage === 'it' 
                        ? `attraverso il progetto ${projectType} verificato secondo i criteri dello standard EUFD2025-001` 
                        : `through the ${projectType} project verified according to EUFD2025-001 standard criteria`}
                    </p>
                  </div>
                  
                  {/* Explanation Text */}
                  <div className="text-xs text-slate-700 leading-relaxed mb-4 text-justify">
                    {currentLanguage === 'it' 
                      ? `Questo credito di carbonio è stato emesso in conformità con lo standard EUFD2025-001 e rappresenta la rimozione o l'evitamento verificato di 1 tonnellata di CO₂ equivalente dall'atmosfera. Il credito è stato generato attraverso attività di ${projectType.toLowerCase()} certificate secondo le metodologie ISO 14064-1:2018 e ISO 14067:2018. La verifica è stata eseguita da Suolo e Salute S.r.l., organismo di controllo accreditato.`
                      : `This carbon credit has been issued in accordance with the EUFD2025-001 standard and represents the verified removal or avoidance of 1 tonne of CO₂ equivalent from the atmosphere. The credit was generated through certified ${projectType.toLowerCase()} activities according to ISO 14064-1:2018 and ISO 14067:2018 methodologies. Verification was performed by Suolo e Salute S.r.l., an accredited control body.`}
                  </div>
                  
                  {/* Appreciation Statement */}
                  <div className="text-xs text-slate-600 leading-relaxed mb-6 text-center italic border-t border-b border-slate-200 py-3">
                    {currentLanguage === 'it' 
                      ? 'Grazie per il vostro impegno concreto nella riduzione delle emissioni di CO₂. Il vostro contributo è parte essenziale della transizione verso un futuro più sostenibile.'
                      : 'Thank you for your concrete commitment to reducing CO₂ emissions. Your contribution is an essential part of the transition towards a more sustainable future.'}
                  </div>
                  
                  {/* Details Table - Transparent to show watermark */}
                  <div className="border border-slate-200/50 rounded-lg overflow-hidden mb-6">
                    <table className="w-full text-sm">
                      <tbody>
                        <tr className="border-b border-slate-100/50">
                          <td className="px-4 py-2 text-slate-500 w-1/3">{currentLanguage === 'it' ? 'ID Credito' : 'Credit ID'}</td>
                          <td className="px-4 py-2 font-mono font-medium text-slate-700">{certificateId}</td>
                        </tr>
                        <tr className="border-b border-slate-100/50">
                          <td className="px-4 py-2 text-slate-500">{currentLanguage === 'it' ? 'Numero' : 'Number'}</td>
                          <td className="px-4 py-2 text-slate-700">
                            {currentLanguage === 'it' 
                              ? `${selectedCreditNumber} di ${totalCertificates} certificati annuali` 
                              : `${selectedCreditNumber} of ${totalCertificates} annual certificates`}
                          </td>
                        </tr>
                        <tr className="border-b border-slate-100/50">
                          <td className="px-4 py-2 text-slate-500">{currentLanguage === 'it' ? 'Progetto' : 'Project'}</td>
                          <td className="px-4 py-2 font-mono text-slate-700">{projectCode}</td>
                        </tr>
                        <tr className="border-b border-slate-100/50">
                          <td className="px-4 py-2 text-slate-500">{currentLanguage === 'it' ? 'Tipo' : 'Type'}</td>
                          <td className="px-4 py-2 text-slate-700">{projectType}</td>
                        </tr>
                        <tr className="border-b border-slate-100/50">
                          <td className="px-4 py-2 text-slate-500">{currentLanguage === 'it' ? 'Data Emissione' : 'Issue Date'}</td>
                          <td className="px-4 py-2 text-slate-700">{issueDate}</td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2 text-slate-500">{currentLanguage === 'it' ? 'Stato' : 'Status'}</td>
                          <td className="px-4 py-2">
                            {(auditData?.project?.status === 'certified' || auditData?.project?.status === 'verified' || auditData?.certificationStatus?.status === 'completed') ? (
                              <span className="inline-flex items-center text-emerald-600">
                                <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                                {currentLanguage === 'it' ? 'Verificato e Firmato' : 'Verified & Signed'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-amber-600">
                                <Clock className="w-3.5 h-3.5 mr-1.5" />
                                {currentLanguage === 'it' ? 'In Verifica' : 'Pending Verification'}
                              </span>
                            )}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  
                  {/* Signature Section - Only show for certified projects */}
                  {(auditData?.project?.status === 'certified' || auditData?.project?.status === 'verified' || auditData?.certificationStatus?.status === 'completed') ? (
                    <div className="grid grid-cols-2 gap-8 mb-6">
                      <div className="text-center">
                        <div className="border-b border-slate-300 pb-2 mb-2">
                          <span className="text-sm italic text-slate-600">Marco Loi</span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {currentLanguage === 'it' ? 'Direttore Operativo' : 'Director of Operations'}
                        </div>
                        <div className="text-xs text-slate-400 mb-2">Fagri Digital S.r.l.</div>
                        <table className="mx-auto" style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px' }}>
                          <tbody>
                            <tr><td className="text-center px-2 pt-1" style={{ fontSize: '10px', color: '#60a5fa' }}>DIGITAL FINGERPRINT</td></tr>
                            <tr><td className="text-center px-2 font-mono" style={{ fontSize: '11px', color: '#2563eb' }}>FAGRI-DF-2025-12-ML847293</td></tr>
                            <tr><td className="text-center px-2 pt-1" style={{ fontSize: '10px', color: '#60a5fa' }}>BLOCKCHAIN HASH</td></tr>
                            <tr><td className="text-center px-2 font-mono" style={{ fontSize: '11px', color: '#2563eb' }}>0x8f4e...7a2b</td></tr>
                            <tr><td className="text-center px-2 pt-1" style={{ fontSize: '10px', color: '#60a5fa' }}>TIMESTAMP</td></tr>
                            <tr><td className="text-center px-2 pb-2 font-mono" style={{ fontSize: '10px', color: '#2563eb' }}>2025-12-27 14:32:45 UTC</td></tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="text-center">
                        <div className="border-b border-slate-300 pb-2 mb-2">
                          <span className="text-sm italic text-slate-600">Suolo e Salute S.r.l.</span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {currentLanguage === 'it' ? 'Conformità EUFD2025-001' : 'EUFD2025-001 Compliance'}
                        </div>
                        <div className="text-xs text-slate-400 mb-2">IT-BIO-004</div>
                        <table className="mx-auto" style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px' }}>
                          <tbody>
                            <tr><td className="text-center px-2 pt-1" style={{ fontSize: '10px', color: '#60a5fa' }}>INSPECTOR DIGITAL FINGERPRINT</td></tr>
                            <tr><td className="text-center px-2 font-mono" style={{ fontSize: '11px', color: '#2563eb' }}>FAGRI-DF-2025-12-IN582716</td></tr>
                            <tr><td className="text-center px-2 pt-1" style={{ fontSize: '10px', color: '#60a5fa' }}>BLOCKCHAIN HASH</td></tr>
                            <tr><td className="text-center px-2 font-mono" style={{ fontSize: '11px', color: '#2563eb' }}>0x3c9d...5e1f</td></tr>
                            <tr><td className="text-center px-2 pt-1" style={{ fontSize: '10px', color: '#60a5fa' }}>TIMESTAMP</td></tr>
                            <tr><td className="text-center px-2 pb-2 font-mono" style={{ fontSize: '10px', color: '#2563eb' }}>2025-12-27 14:28:12 UTC</td></tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 mb-6 border border-amber-200 bg-amber-50 rounded-lg">
                      <Clock className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                      <p className="text-amber-700 font-medium">
                        {currentLanguage === 'it' ? 'Certificato in Attesa di Verifica' : 'Certificate Pending Verification'}
                      </p>
                      <p className="text-amber-600 text-sm mt-1">
                        {currentLanguage === 'it' 
                          ? 'Le firme digitali saranno disponibili dopo la certificazione' 
                          : 'Digital signatures will be available after certification'}
                      </p>
                    </div>
                  )}
                  
                  {/* Blockchain Verification with QR Code */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                        <Shield className="w-3.5 h-3.5" />
                        <span>{currentLanguage === 'it' ? 'Verificato su G8Chain Blockchain' : 'Verified on G8Chain Blockchain'}</span>
                      </div>
                      <div className="font-mono text-xs text-slate-400">{certificateId}</div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {currentLanguage === 'it' 
                          ? 'Scansiona il codice QR per verificare questo certificato sul blockchain explorer' 
                          : 'Scan the QR code to verify this certificate on the blockchain explorer'}
                      </p>
                    </div>
                    {creditQRCode && (
                      <div className="ml-4">
                        <img 
                          src={creditQRCode} 
                          alt="Blockchain verification QR code" 
                          className="w-16 h-16 border border-slate-200 rounded"
                        />
                      </div>
                    )}
                  </div>
                  
                  {/* Protected by ALPHAG8 Footer */}
                  <div className="text-center pt-4 mt-4 border-t border-slate-100">
                    <span className="text-[9px] text-slate-400">Protected by ALPHAG8 Digital Solutions Switzerland</span>
                  </div>
                  </div>
                </div>
              </div>
              {/* Footer Actions - Outside ref so buttons don't appear in PNG */}
              <div className="bg-slate-50 px-8 py-4 border-t border-slate-200 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowCO2CreditModal(false)} data-testid="btn-close-credit-modal">
                  {currentLanguage === 'it' ? 'Chiudi' : 'Close'}
                </Button>
                {(auditData?.project?.status === 'certified' || auditData?.project?.status === 'verified' || auditData?.certificationStatus?.status === 'completed') && (
                  <Button 
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={downloadCO2CertificateAsPNG}
                    data-testid="btn-download-credit-png"
                  >
                    <Download className="w-4 h-4" />
                    {currentLanguage === 'it' ? 'Scarica PNG' : 'Download PNG'}
                  </Button>
                )}
              </div>
            </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
