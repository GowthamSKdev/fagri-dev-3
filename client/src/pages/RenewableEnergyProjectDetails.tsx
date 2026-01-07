import { useState, useEffect, useRef } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/Layout';

const CERTIFICATION_ROLES = ['admin', 'certification_director', 'certification_manager', 'certification_inspector'];
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  ArrowLeft,
  FileText,
  Upload,
  Calculator,
  Leaf,
  Euro,
  CheckCircle,
  CheckCircle2,
  AlertCircle,
  Download,
  Edit,
  Save,
  X,
  FileSignature,
  Plus,
  TrendingUp,
  BarChart,
  Info,
  Eye,
  PenTool,
  Calendar,
  MapPin,
  Zap,
  Camera,
  Clock,
  Shield,
  Award,
  Building,
  Lock
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatLocalDateTime, formatLocalDate } from '@/lib/utils';
import CleanCertificateView from '@/components/CleanCertificateView';
import { ObjectUploader } from '@/components/ObjectUploader';
import { ProjectContractView } from '@/components/ProjectContractView';
import { ContractSignatureModal } from '@/components/ContractSignatureModal';
import type { UploadResult } from '@uppy/core';
import type { ProjectContract, Company, MitigationAssessment } from '@shared/schema';
import { parseEuropeanNumber } from '@shared/europeanNumbers';
import solarPanelsImagePath from '/solar-panels-hero.jpg';

// PERFORMANCE: Plant type labels moved outside component to avoid re-creation on every render
const PLANT_TYPE_LABELS = {
  'eolico': { it: 'EOLICO (Windkraft)', en: 'WIND POWER' },
  'solare_fotovoltaico': { it: 'FOTOVOLTAICO', en: 'SOLAR PHOTOVOLTAIC' },
  'idroelettrico': { it: 'IDROELETTRICO', en: 'HYDROELECTRIC' },
  'biomasse': { it: 'BIOMASSE', en: 'BIOMASS' },
  'geotermico': { it: 'GEOTERMICO', en: 'GEOTHERMAL' },
  'marino': { it: 'ENERGIA MARINA', en: 'MARINE ENERGY' },
  'idrogeno': { it: 'IDROGENO', en: 'HYDROGEN' }
} as const;

// PERFORMANCE: Helper function to get plant type label (FIXED TRANSLATION BUG)
const getPlantTypeLabel = (plantType: string, language: 'it' | 'en', short = false) => {
  const key = plantType as keyof typeof PLANT_TYPE_LABELS;
  const labels = PLANT_TYPE_LABELS[key];
  
  // Debug logging for translation issues
  if (plantType === 'geotermico' && language === 'en') {
    console.log(`🌍 TRANSLATION DEBUG: plantType="${plantType}", language="${language}", short=${short}, labels=`, labels);
  }
  
  if (!labels) {
    console.warn(`⚠️ Plant type "${plantType}" not found in PLANT_TYPE_LABELS`);
    return plantType?.toUpperCase() || '';
  }
  
  if (short) {
    // For short version, use consistent translations
    const shortLabels = {
      'eolico': { it: 'Eolico', en: 'Wind' },
      'solare_fotovoltaico': { it: 'Fotovoltaico', en: 'Solar Photovoltaic' },
      'idroelettrico': { it: 'Idroelettrico', en: 'Hydroelectric' },
      'biomasse': { it: 'Biomasse', en: 'Biomass' },
      'geotermico': { it: 'Geotermico', en: 'Geothermal' },
      'marino': { it: 'Energia Marina', en: 'Marine Energy' },
      'idrogeno': { it: 'Idrogeno', en: 'Hydrogen' }
    };
    const result = shortLabels[key] ? shortLabels[key][language] : plantType;
    
    // Extra debug for geothermal
    if (plantType === 'geotermico' && language === 'en') {
      console.log(`🌍 SHORT LABEL RESULT: "${result}"`);
    }
    
    return result;
  }
  
  const result = labels[language];
  
  // Extra debug for geothermal
  if (plantType === 'geotermico' && language === 'en') {
    console.log(`🌍 FULL LABEL RESULT: "${result}"`);
  }
  
  return result;
};

interface ProjectDocument {
  id: string;
  name: string;
  type: 'technical_specification' | 'environmental_impact' | 'cost_analysis' | 'permits' | 'other';
  uploadedAt: string;
  url?: string;
  required: boolean;
  status: 'pending' | 'uploaded' | 'verified' | 'rejected';
}

// Project Documents Tab Component
function ProjectDocumentsTab({ projectUuid, currentLanguage }: { projectUuid: string; currentLanguage: 'it' | 'en' }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedDocType, setSelectedDocType] = useState('photo_documentation');
  const [uploadDescription, setUploadDescription] = useState('');
  
  // 🚀 HOTFIX: Use refs to capture latest state values for ObjectUploader callbacks
  const docTypeRef = useRef(selectedDocType);
  const descRef = useRef(uploadDescription);
  
  // Keep refs synchronized with state
  useEffect(() => {
    docTypeRef.current = selectedDocType;
  }, [selectedDocType]);
  
  useEffect(() => {
    descRef.current = uploadDescription;
  }, [uploadDescription]);
  
  // Document type options (EUFD2025-001 compliant)
  const documentTypes = [
    { value: 'photo_documentation', label: currentLanguage === 'it' ? 'Documentazione Fotografica' : 'Photo Documentation' },
    { value: 'technical_specs', label: currentLanguage === 'it' ? 'Specifiche Tecniche' : 'Technical Specifications' },
    { value: 'environmental_assessment', label: currentLanguage === 'it' ? 'Valutazione Ambientale' : 'Environmental Assessment' },
    { value: 'cost_analysis', label: currentLanguage === 'it' ? 'Analisi dei Costi' : 'Cost Analysis' },
    { value: 'permits', label: currentLanguage === 'it' ? 'Permessi e Autorizzazioni' : 'Permits and Authorizations' },
    { value: 'id_document', label: currentLanguage === 'it' ? 'Documento d\'identità del firmatario' : 'ID Document of Signatory' },
    { value: 'bank_transfer', label: currentLanguage === 'it' ? 'Copia del bonifico bancario per le spese di elaborazione' : 'Bank Transfer Copy for Processing Fees' },
    { value: 'other', label: currentLanguage === 'it' ? 'Altro' : 'Other' },
  ];
  
  // Fetch project documents
  const { data: documents = [], isLoading } = useQuery<any[]>({
    queryKey: [`/api/renewable-energy-projects/${projectUuid}/documents`],
    enabled: !!projectUuid,
  });
  
  // Delete document mutation
  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const response = await fetch(`/api/renewable-energy-projects/${projectUuid}/document/${documentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to delete document');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/renewable-energy-projects/${projectUuid}/documents`] });
      toast({
        title: currentLanguage === 'it' ? '✅ Documento eliminato' : '✅ Document deleted',
        description: currentLanguage === 'it' ? 'Il documento è stato eliminato con successo' : 'Document has been deleted successfully',
      });
    },
    onError: () => {
      toast({
        title: currentLanguage === 'it' ? '❌ Errore' : '❌ Error',
        description: currentLanguage === 'it' ? 'Impossibile eliminare il documento' : 'Failed to delete document',
        variant: 'destructive',
      });
    },
  });
  
  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };
  
  // Format date with correct timezone (Swiss time)
  const formatDate = (dateString: string) => {
    return formatLocalDateTime(dateString);
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <FileText className="w-5 h-5 mr-2" />
          {currentLanguage === 'it' ? 'Documenti Progetto' : 'Project Documents'}
        </CardTitle>
        <CardDescription>
          {currentLanguage === 'it' 
            ? 'Gestione documenti per audit e certificazione EUFD2025-001'
            : 'Document management for audit and EUFD2025-001 certification'
          }
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Required Documents Notice */}
        <div className="mb-6 p-4 bg-amber-50 border-2 border-amber-400 rounded-lg">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-bold text-red-700 mb-2 text-lg">
                {currentLanguage === 'it' ? '📋 Documenti Obbligatori' : '📋 Required Documents'}
              </h4>
              <p className="text-sm text-amber-800 mb-3">
                {currentLanguage === 'it' 
                  ? 'I seguenti documenti devono essere caricati per completare la certificazione:'
                  : 'The following documents must be uploaded to complete the certification:'
                }
              </p>
              <ul className="space-y-2 text-sm text-amber-900">
                <li className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold">•</span>
                  <span>
                    <strong>{currentLanguage === 'it' ? 'Documento d\'identità' : 'ID Document'}:</strong>{' '}
                    {currentLanguage === 'it' 
                      ? 'del titolare/legale rappresentante dell\'azienda'
                      : 'of the owner/legal representative of the company'
                    }
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-600 font-bold">•</span>
                  <span>
                    <strong>{currentLanguage === 'it' ? 'Ricevuta di pagamento' : 'Payment receipt'}:</strong>{' '}
                    {currentLanguage === 'it' 
                      ? 'per le spese di elaborazione (bonifico bancario)'
                      : 'for processing fees (bank transfer)'
                    }
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Upload Section */}
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="space-y-4">
            <div>
              <Label>{currentLanguage === 'it' ? 'Tipo Documento' : 'Document Type'}</Label>
              <select
                value={selectedDocType}
                onChange={(e) => setSelectedDocType(e.target.value)}
                className="w-full mt-1 px-3 py-2 border rounded-md"
              >
                {documentTypes.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <Label>{currentLanguage === 'it' ? 'Descrizione (opzionale)' : 'Description (optional)'}</Label>
              <Input
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                placeholder={currentLanguage === 'it' ? 'Aggiungi una descrizione...' : 'Add a description...'}
                className="mt-1"
              />
            </div>
            
            <ObjectUploader
              maxNumberOfFiles={5}
              maxFileSize={104857600} // 100MB for documents
              onGetUploadParameters={async (file) => {
                const response = await fetch('/api/objects/upload', {
                  method: 'POST',
                  credentials: 'include',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    filename: file.name,
                  }),
                });
                if (!response.ok) throw new Error('Failed to get upload URL');
                const data = await response.json();
                return {
                  method: 'PUT' as const,
                  url: data.uploadURL,
                  storagePath: data.storagePath,
                };
              }}
              onComplete={async (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
                if (result.successful && result.successful.length > 0) {
                  // Save each uploaded document to database
                  for (const file of result.successful) {
                    const storagePath = (file as any).meta?.storagePath || (file as any).uploadURL;
                    
                    const response = await fetch(`/api/renewable-energy-projects/${projectUuid}/document`, {
                      method: 'POST',
                      credentials: 'include',
                      headers: {
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({
                        fileName: file.name,
                        filePath: storagePath,
                        fileSize: file.size || 0,
                        mimeType: file.type || 'application/octet-stream',
                        documentType: docTypeRef.current,
                        documentCategory: 'audit',
                        description: descRef.current,
                      }),
                    });
                    if (!response.ok) throw new Error('Failed to save document');
                  }
                  
                  // Clear form after upload
                  setUploadDescription('');
                  setSelectedDocType('photo_documentation'); // Reset to default
                  
                  // Refresh documents list
                  queryClient.invalidateQueries({ queryKey: [`/api/renewable-energy-projects/${projectUuid}/documents`] });
                  
                  toast({
                    title: currentLanguage === 'it' ? '✅ Documenti caricati' : '✅ Documents uploaded',
                    description: currentLanguage === 'it' 
                      ? `${result.successful.length} documento(i) caricato(i) con successo`
                      : `${result.successful.length} document(s) uploaded successfully`,
                  });
                }
              }}
              buttonClassName="w-full"
            >
              <Upload className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Carica Documenti' : 'Upload Documents'}
            </ObjectUploader>
          </div>
        </div>
        
        {/* Documents List */}
        <div className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">
              {currentLanguage === 'it' ? 'Caricamento documenti...' : 'Loading documents...'}
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {currentLanguage === 'it' ? 'Nessun documento caricato' : 'No documents uploaded'}
            </div>
          ) : (
            documents.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                <div className="flex items-center space-x-3 flex-1">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                    doc.status === 'verified' ? 'bg-green-100 text-green-600' :
                    doc.status === 'rejected' ? 'bg-red-100 text-red-600' :
                    'bg-blue-100 text-blue-600'
                  }`}>
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium">{doc.fileName}</h4>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span>{documentTypes.find(t => t.value === doc.documentType)?.label || doc.documentType}</span>
                      <span>{formatFileSize(doc.fileSize)}</span>
                      <span>{formatDate(doc.createdAt)}</span>
                    </div>
                    {doc.description && (
                      <p className="text-sm text-gray-500 mt-1">{doc.description}</p>
                    )}
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="text-xs text-gray-500">
                        {currentLanguage === 'it' ? 'Caricato da:' : 'Uploaded by:'} {doc.uploadedByName}
                      </span>
                      {doc.status === 'verified' && (
                        <Badge variant="default" className="text-xs">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Verificato' : 'Verified'}
                        </Badge>
                      )}
                      {doc.status === 'rejected' && (
                        <Badge variant="destructive" className="text-xs">
                          <X className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Rifiutato' : 'Rejected'}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      try {
                        // IMPROVED: Validate filePath exists
                        if (!doc.filePath || doc.filePath.trim() === '') {
                          toast({
                            title: currentLanguage === 'it' ? 'Errore' : 'Error',
                            description: currentLanguage === 'it' 
                              ? 'Percorso del documento non trovato. Riprova o contatta il supporto.'
                              : 'Document path not found. Please try again or contact support.',
                            variant: 'destructive'
                          });
                          return;
                        }

                        // View button - opens in new tab for inline viewing
                        const viewUrl = doc.filePath.startsWith('/objects/') 
                          ? `${doc.filePath}?view=inline`
                          : doc.filePath;
                        
                        console.log('Opening document:', { fileName: doc.fileName, viewUrl });
                        
                        const newWindow = window.open(viewUrl, '_blank');
                        
                        // Check if popup was blocked
                        if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
                          toast({
                            title: currentLanguage === 'it' ? 'Popup Bloccato' : 'Popup Blocked',
                            description: currentLanguage === 'it' 
                              ? 'Il browser ha bloccato l\'apertura del documento. Abilita i popup per questo sito.'
                              : 'Browser blocked the document popup. Please enable popups for this site.',
                            variant: 'destructive'
                          });
                        } else {
                          // Success feedback
                          toast({
                            title: currentLanguage === 'it' ? 'Documento Aperto' : 'Document Opened',
                            description: currentLanguage === 'it' 
                              ? 'Il documento si è aperto in una nuova scheda.'
                              : 'Document opened in a new tab.'
                          });
                        }
                      } catch (error) {
                        console.error('Document view error:', error);
                        toast({
                          title: currentLanguage === 'it' ? 'Errore di Visualizzazione' : 'View Error',
                          description: currentLanguage === 'it' 
                            ? 'Impossibile aprire il documento. Verifica la connessione e riprova.'
                            : 'Unable to open document. Check your connection and try again.',
                          variant: 'destructive'
                        });
                      }
                    }}
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      // Download button - forces download
                      const downloadUrl = doc.filePath.startsWith('/objects/') 
                        ? doc.filePath 
                        : doc.filePath;
                      
                      const link = document.createElement('a');
                      link.href = downloadUrl;
                      link.download = doc.fileName || 'document';
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                    }}
                  >
                    <Download className="w-4 h-4 mr-1" />
                    {currentLanguage === 'it' ? 'Scarica' : 'Download'}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      if (confirm(currentLanguage === 'it' 
                        ? 'Sei sicuro di voler eliminare questo documento?' 
                        : 'Are you sure you want to delete this document?')) {
                        deleteDocumentMutation.mutate(doc.id);
                      }
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// UUID validation helper
const isValidUUID = (uuid: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

export default function RenewableEnergyProjectDetails() {
  const params = useParams();
  const projectId = params.id || params.projectId; // Support both :id and :projectId routes
  const companyId = params.companyId;
  const [, navigate] = useLocation();
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const canAccessCertification = CERTIFICATION_ROLES.includes(user?.role ?? '');
  
  const [activeTab, setActiveTab] = useState('overview');
  
  // Check URL parameters for initial tab on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get('tab');
    if (tabParam && ['overview', 'contracts', 'documents', 'costs', 'certificates', 'timeline'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, []);
  const [isEditing, setIsEditing] = useState(false);
  const [editedProject, setEditedProject] = useState<any>({});
  const [signingContract, setSigningContract] = useState<any>(null);
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [isGeneratingContract, setIsGeneratingContract] = useState<string | null>(null); // Track which contract is being generated
  
  // Certificate preview modal states
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewCertificate, setPreviewCertificate] = useState<any>(null);
  
  // Interactive satellite map modal states
  const [showSatelliteModal, setShowSatelliteModal] = useState(false);
  const [satelliteModalType, setSatelliteModalType] = useState<'close' | 'wide'>('close');
  
  
  // State for historical production data - moved to main component level
  const [historicalProduction, setHistoricalProduction] = useState({
    2024: '',
    2023: '',
    2022: '',
    2021: '',
    2020: ''
  });

  // Fetch project details
  const { data: project, isLoading, error } = useQuery<any>({
    queryKey: [`/api/renewable-energy-projects/${projectId}`],
    enabled: !!projectId,
  });

  // Extract companyId from URL or project
  const companyIdForQuery = companyId || project?.companyId;

  // Load company data for Timeline
  const companyQuery = useQuery<Company>({
    queryKey: [`/api/companies/${companyIdForQuery}`],
    enabled: !!companyIdForQuery
  });

  // Load mitigation assessment for Timeline status
  const { data: mitigationData } = useQuery<MitigationAssessment>({
    queryKey: [`/api/companies/${companyIdForQuery}/mitigation-assessment`],
    enabled: !!companyIdForQuery
  });

  // Fetch project contracts
  const contractsQuery = useQuery<ProjectContract[]>({
    queryKey: [`/api/projects/${projectId}/contracts`],
    enabled: !!projectId,
  });
  const contractsRaw = contractsQuery.data || [];
  const contractsLoading = contractsQuery.isLoading;
  const refetchContracts = contractsQuery.refetch;
  
  // Use contracts directly from API
  const contracts = contractsRaw;

  // Fetch Phase 1 validation status
  const { data: phase1Validation, isLoading: validationLoading, refetch: refetchValidation } = useQuery<any>({
    queryKey: [`/api/renewable-energy-projects/${projectId}/validate-phase1`],
    enabled: !!projectId,
  });

  // Handle signing a contract - generates it first if needed (ADMIN PERMISSION ENABLED)
  const handleSignDocument = async (contractType: string) => {
    // Prevent double-clicks
    if (isGeneratingContract) {
      toast({
        title: currentLanguage === 'it' ? ' Operazione in corso' : ' Operation in progress',
        description: currentLanguage === 'it' 
          ? 'Attendere il completamento dell\'operazione precedente' 
          : 'Please wait for the previous operation to complete',
      });
      return;
    }

    try {
      setIsGeneratingContract(contractType); // Set loading state
      // Check if contract already exists
      const existingContract = getContractByType(contractType);
      
      // SMART STATUS DETECTION - Resume where user left off
      if (existingContract) {
        const status = existingContract.status;
        
        if (status === 'fully_signed') {
          // Already complete - show success message
          toast({
            title: currentLanguage === 'it' ? '✅ Documento già completato' : '✅ Document already completed',
            description: currentLanguage === 'it' 
              ? 'Questo documento è già stato firmato da entrambe le parti e registrato su blockchain' 
              : 'This document has already been signed by both parties and registered on blockchain',
          });
          return;
        }
        
        if (status === 'customer_signed') {
          // Customer signed, waiting for witness - RESUME PROCESS
          toast({
            title: currentLanguage === 'it' ? ' Attesa firma testimone' : ' Waiting for witness signature', 
            description: currentLanguage === 'it' 
              ? 'Il documento è già stato firmato dal cliente. Procedendo con la firma del testimone FAGRI.'
              : 'Document already signed by customer. Proceeding with FAGRI witness signature.',
            className: 'bg-yellow-50 border-yellow-200',
          });
          
          // Directly open witness signature modal - RESUME PROCESS
          setSigningContract(existingContract);
          setShowSignatureModal(true);
          return;
        }
        
        if (status === 'pending') {
          // Normal flow - customer needs to sign first
          setSigningContract(existingContract);
          setShowSignatureModal(true);
          return;
        }
      }

      // No existing contract - generate new one with ROLE-BASED ROUTING
      toast({
        title: currentLanguage === 'it' ? 'Generazione documento...' : 'Generating document...',
        description: currentLanguage === 'it' 
          ? 'Il documento viene generato, attendere prego' 
          : 'The document is being generated, please wait',
      });
      
      // ADMIN PERMISSION INTEGRATION: Use role-aware API routing
      const generatedContract = await apiRequest('POST', `/api/projects/${projectId}/generate-single-contract`, { 
        contractType,
        // Add permission context for role-based validation
        _permissionContext: {
          projectType: 'renewable',
          action: 'contract',
          projectId: projectId,
          companyId: project?.companyId
        }
      }) as any;
      
      // Refresh contracts list to include the new one
      await refetchContracts();
      await refetchValidation();
      
      toast({
        title: currentLanguage === 'it' ? 'Documento generato' : 'Document generated',
        description: currentLanguage === 'it' 
          ? 'Ora puoi procedere con la firma digitale' 
          : 'You can now proceed with digital signature',
      });
      
      // Open signature modal with the generated contract
      setSigningContract(generatedContract);
      setShowSignatureModal(true);
      
    } catch (error) {
      console.error('Error in sign document process:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'No message',
        stack: error instanceof Error ? error.stack : 'No stack',
        errorObject: error
      });
      
      // Enhanced error handling for permission issues
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const isPermissionError = errorMessage.includes('Unauthorized') || errorMessage.includes('401');
      
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: isPermissionError
          ? (currentLanguage === 'it' 
              ? 'Permessi insufficienti per generare il documento' 
              : 'Insufficient permissions to generate document')
          : (currentLanguage === 'it'
              ? 'Impossibile processare il documento'
              : 'Failed to process document'),
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingContract(null); // Clear loading state
    }
  };

  // Handle signature completion
  const handleSignComplete = async () => {
    // Close modal
    setShowSignatureModal(false);
    setSigningContract(null);
    
    // Refresh contracts to show updated signature status
    await refetchContracts();
    await refetchValidation();
    
    toast({
      title: currentLanguage === 'it' ? 'Firma completata!' : 'Signature completed!',
      description: currentLanguage === 'it' 
        ? 'Il documento è stato firmato con successo e registrato su blockchain' 
        : 'Document has been successfully signed and registered on blockchain',
    });
  };

  // REGENERATE CONTRACT - Allows user to regenerate unsigned contracts with latest template
  const handleRegenerateContract = async (contractType: string) => {
    const existingContract = getContractByType(contractType);
    
    // Safety check - can only regenerate unsigned contracts
    if (!existingContract) {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Nessun contratto da rigenerare' 
          : 'No contract to regenerate',
        variant: 'destructive',
      });
      return;
    }
    
    if (existingContract.customerSignedAt || existingContract.status === 'fully_signed') {
      toast({
        title: currentLanguage === 'it' ? '🚫 Non permesso' : '🚫 Not allowed',
        description: currentLanguage === 'it' 
          ? 'Impossibile rigenerare un contratto già firmato' 
          : 'Cannot regenerate a signed contract',
        variant: 'destructive',
      });
      return;
    }
    
    try {
      setIsGeneratingContract(contractType);
      
      toast({
        title: currentLanguage === 'it' ? '🔄 Rigenerazione...' : '🔄 Regenerating...',
        description: currentLanguage === 'it' 
          ? 'Il contratto viene rigenerato con il template aggiornato' 
          : 'Contract is being regenerated with updated template',
      });
      
      // Delete old contract
      const deleteResponse = await fetch(`/api/project-contracts/${existingContract.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      
      if (!deleteResponse.ok) {
        throw new Error('Failed to delete old contract');
      }
      
      // Generate new contract
      await apiRequest('POST', `/api/projects/${projectId}/generate-single-contract`, { 
        contractType,
        _permissionContext: {
          projectType: 'renewable',
          action: 'contract',
          projectId: projectId,
          companyId: project?.companyId
        }
      });
      
      // Refresh contracts list
      await refetchContracts();
      await refetchValidation();
      
      toast({
        title: currentLanguage === 'it' ? '✅ Contratto rigenerato' : '✅ Contract regenerated',
        description: currentLanguage === 'it' 
          ? 'Il contratto è stato rigenerato con successo con il template aggiornato' 
          : 'Contract has been successfully regenerated with updated template',
      });
      
    } catch (error) {
      console.error('Regeneration error:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Impossibile rigenerare il contratto' 
          : 'Failed to regenerate contract',
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingContract(null);
    }
  };

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: async (updates: any) => {
      const response = await fetch(`/api/renewable-energy-projects/${projectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update project');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: currentLanguage === 'it' ? "Progetto aggiornato" : "Project updated",
        description: currentLanguage === 'it' ? "Le modifiche sono state salvate con successo" : "Changes have been saved successfully",
      });
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: [`/api/renewable-energy-projects/${projectId}`] });
    },
    onError: (error: any) => {
      toast({
        title: currentLanguage === 'it' ? "Errore" : "Error",
        description: error.message || (currentLanguage === 'it' ? "Impossibile aggiornare il progetto" : "Failed to update project"),
        variant: "destructive",
      });
    }
  });

  // Helper function to get border color based on signature status
  const getDocumentBorderClass = (contractType: string) => {
    // Use same logic as getDocumentStatus - find by templateType directly
    const contract = contracts.find((c: any) => c.templateType === contractType);
    
    if (!contract) return "border border-gray-300";
    
    // Check for 'fully_signed' status OR both signatures present → GREEN
    if (contract.status === 'fully_signed' || (contract.customerSignedAt && contract.fagriSignedAt)) {
      return "border-2 border-green-500 shadow-sm";
    }
    // Partially signed (only customer) → YELLOW
    if (contract.customerSignedAt) {
      return "border-2 border-yellow-500 shadow-sm";
    }
    // Not signed → GRAY
    return "border border-gray-300";
  };

  // Helper function to get document status
  const getDocumentStatus = (contractType: string) => {
    // NO MAPPING NEEDED - templateType from API is already the contract_type
    const contract = contracts.find((c: any) => c.templateType === contractType);
    
    if (!contract) return 'pending';
    
    // Check for 'fully_signed' status OR both signatures present
    if (contract.status === 'fully_signed' || (contract.customerSignedAt && contract.fagriSignedAt)) {
      return 'signed';
    }
    if (contract.customerSignedAt) return 'partial';
    return 'generated'; // Contract exists but not signed
  };

  // NEW: Get detailed signature status for visual indicators
  const getSignatureStatus = (contractType: string) => {
    const contract = contracts.find((c: any) => c.templateType === contractType);
    
    if (!contract) {
      return { customerSigned: false, witnessSigned: false };
    }
    
    return {
      customerSigned: !!contract.customerSignedAt,
      witnessSigned: !!contract.witnessSignedAt
    };
  };

  // Helper function to get contract by template type
  const getContractByType = (contractType: string) => {
    // NO MAPPING NEEDED - templateType from API is already the contract_type
    return contracts.find((c: any) => c.templateType === contractType);
  };

  // UNIVERSAL SAFE CONTRACT OPENER - prevents undefined UUID errors
  const handleSafeContractOpen = (contractType: string, action: 'view' | 'download' = 'view') => {
    try {
      const contract = getContractByType(contractType);
      
      // CRITICAL: Validate contract exists
      if (!contract) {
        toast({
          title: currentLanguage === 'it' ? 'Errore' : 'Error',
          description: currentLanguage === 'it' 
            ? 'Contratto non trovato. Riprova.'
            : 'Contract not found. Please try again.',
          variant: 'destructive'
        });
        return;
      }
      
      // CRITICAL: Validate contract ID
      if (!contract.id || contract.id === 'undefined') {
        toast({
          title: currentLanguage === 'it' ? 'Errore ID' : 'ID Error',
          description: currentLanguage === 'it' 
            ? 'ID del contratto non valido. Riprova o contatta il supporto.'
            : 'Invalid contract ID. Please try again or contact support.',
          variant: 'destructive'
        });
        return;
      }
      
      console.log('Opening contract safely:', { contractId: contract.id, type: contractType, action });
      window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
      
      toast({
        title: currentLanguage === 'it' ? 'Documento Aperto' : 'Document Opened',
        description: currentLanguage === 'it' 
          ? 'Il contratto si è aperto in una nuova scheda.'
          : 'Contract opened in a new tab.'
      });
    } catch (error) {
      console.error('Safe contract open error:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore Apertura' : 'Open Error',
        description: currentLanguage === 'it' 
          ? 'Impossibile aprire il contratto. Riprova.'
          : 'Unable to open contract. Please try again.',
        variant: 'destructive'
      });
    }
  };

  // Handle viewing a contract - Generate if not exists (ADMIN PERMISSION ENABLED)
  const handleViewContract = async (contractType: string) => {
    try {
      // First check if contract exists
      const contract = getContractByType(contractType);
      
      if (contract && contract.id) {
        // Contract exists, open it
        const cacheBuster = new Date().getTime();
        window.open(`/api/project-contracts/${contract.id}/pdf?t=${cacheBuster}`, '_blank');
      } else {
        // Contract doesn't exist, generate it first with ROLE-BASED ROUTING
        const newContract = await apiRequest('POST', `/api/projects/${projectId}/generate-single-contract`, { 
          contractType: contractType,
          // Add permission context for role-based validation
          _permissionContext: {
            projectType: 'renewable',
            action: 'contract',
            projectId: projectId,
            companyId: project?.companyId
          }
        }) as any;
        
        // Open the newly generated contract - FIXED: Direct access to parsed JSON
        const contractId = newContract?.id;
        
        if (!contractId) {
          toast({
            title: currentLanguage === 'it' ? 'Errore Generazione' : 'Generation Error',
            description: currentLanguage === 'it' 
              ? 'Impossibile generare il contratto. Riprova.'
              : 'Unable to generate contract. Please try again.',
            variant: 'destructive'
          });
          return;
        }
        
        // Open contract immediately - no setTimeout needed
        window.open(`/api/project-contracts/${contractId}/pdf`, '_blank');
        
        // Refetch contracts to update UI
        queryClient.invalidateQueries({ queryKey: [`/api/renewable-energy-projects/${projectId}/contracts`] });
        
        toast({
          title: currentLanguage === 'it' ? 'Documento generato' : 'Document generated',
          description: currentLanguage === 'it' 
            ? 'Il documento è stato creato e verrà aperto a breve' 
            : 'The document has been created and will open shortly',
          variant: 'default'
        });
      }
    } catch (error) {
      console.error('Error handling contract view:', error);
      console.error('Contract view error details:', {
        message: error instanceof Error ? error.message : 'No message',
        stack: error instanceof Error ? error.stack : 'No stack',
        errorObject: error
      });
      
      // Enhanced error handling for permission issues
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const isPermissionError = errorMessage.includes('Unauthorized') || errorMessage.includes('401');
      
      toast({
        title: isPermissionError 
          ? (currentLanguage === 'it' ? 'Accesso negato' : 'Access denied')
          : (currentLanguage === 'it' ? 'Errore temporaneo' : 'Temporary error'),
        description: isPermissionError
          ? (currentLanguage === 'it' 
              ? 'Permessi insufficienti per accedere al documento' 
              : 'Insufficient permissions to access document')
          : (currentLanguage === 'it' 
              ? 'Il sistema sta preparando i documenti. Riprova tra qualche secondo.' 
              : 'The system is preparing documents. Please try again in a few seconds.'),
        variant: 'destructive'
      });
    }
  };

  // Documents available for third-party audit (on request)
  const requiredDocuments: ProjectDocument[] = [
    {
      id: 'building_permits',
      name: currentLanguage === 'it' 
        ? 'Permesso di Costruzione (data, tipo, autorità emittente)' 
        : 'Building Permit (date, type, issuing authority)',
      type: 'permits',
      uploadedAt: '',
      required: false, // Available on request
      status: 'pending'
    },
    {
      id: 'testing_commissioning',
      name: currentLanguage === 'it' 
        ? 'Certificato di Collaudo e Messa in Servizio' 
        : 'Testing and Commissioning Certificate',
      type: 'technical_specification',
      uploadedAt: '',
      required: false, // Available on request
      status: 'pending'
    },
    {
      id: 'energy_production',
      name: currentLanguage === 'it' 
        ? 'Storico Produzione Energetica (ultimi 5 anni)' 
        : 'Energy Production History (last 5 years)',
      type: 'cost_analysis',
      uploadedAt: '',
      required: false, // Available on request
      status: 'pending'
    },
    {
      id: 'photos',
      name: currentLanguage === 'it' 
        ? 'Documentazione Fotografica dell\'Impianto' 
        : 'Photographic Documentation of Plant',
      type: 'environmental_impact',
      uploadedAt: '',
      required: false, // Available on request
      status: 'pending'
    }
  ];

  // EUFD2025-001 Zertifizierungskosten - Oneri Istruttori (KW-basiert)
  const calculateCertificationCosts = (powerKw: number) => {
    let pricePerKw = 0;
    
    if (powerKw <= 1000) {
      pricePerKw = 10.00; // €10,00/kw bis 1.000 kw
    } else if (powerKw <= 10000) {
      pricePerKw = 5.00;  // €5,00/kw von 1.001 bis 10.000 kw
    } else if (powerKw <= 100000) {
      pricePerKw = 2.50;  // €2,50/kw von 10.001 bis 100.000 kw
    } else {
      pricePerKw = 0.50;  // €0,50/kw über 100.000 kw
    }
    
    const netAmount = powerKw * pricePerKw;
    const vatAmount = netAmount * 0.22; // 22% IVA
    const totalAmount = netAmount + vatAmount;
    
    return {
      pricePerKw,
      netAmount,
      vatAmount,
      totalAmount,
      powerKw
    };
  };

  // EUFD2025-001 konforme CO2-Berechnung
  const calculateCO2Savings = (plantType: string, powerKw: number, durationYears: number) => {
    // EUFD2025-001 Prospetto D.1 - OFFIZIELLE Energieproduktion pro kW (Seite 26)
    // QUELLE: STANDARD DI FAGRI DIGITAL (3).pdf - Allegato D
    const eufd2025ProductionPerKw: Record<string, number> = {
      // Italian designations (as stored in DB)
      'eolico': 4000,              // EOLICO: 4.000 kWh/kW/Jahr
      'solare_fotovoltaico': 1500, // FOTOVOLTAICO: 1.500 kWh/kW/Jahr  
      'idroelettrico': 8000,       // IDROELETTRICO: 8.000 kWh/kW/Jahr
      'biomasse': 8000,            // A BIOMASSA: 8.000 kWh/kW/Jahr ⚠️ KORREKT!
      'geotermico': 2250,          // GEOTERMICO: 2.250 kWh/kW/Jahr
      'marino': 8000,              // ENERGIA MARINA: 8.000 kWh/kW/Jahr
      'idrogeno': 8000             // A IDROGENO: 8.000 kWh/kW/Jahr
    };

    // Standard EUFD2025-001: Fester Multiplikator für alle Anlagentypen
    const CO2_FACTOR = 0.53; // kg CO₂/kWh (fest laut Standard)

    // FORMEL 1: Jährliche Energieproduktion = Leistung × Produktion pro kW
    const productionPerKw = eufd2025ProductionPerKw[plantType] || 0;
    if (productionPerKw === 0) {
      console.error(`WARNUNG: Anlagentyp "${plantType}" nicht in EUFD2025-001 gefunden!`);
    }
    const annualProduction = powerKw * productionPerKw; // kWh/Jahr
    
    // FORMEL 2: Gesamtproduktion = Jährliche Produktion × Projektdauer
    const totalProduction = annualProduction * durationYears; // kWh Gesamt

    // Schritt 2: Gesamt-CO2 berechnet (vor Abzügen)
    const gesamt_CO2_berechnet = (totalProduction * CO2_FACTOR) / 1000; // Tonnen CO₂

    // Schritt 3: 2% Sicherheitsfaktor anwenden
    const wert_nach_sicherheit = gesamt_CO2_berechnet * (1 - 0.02);

    // Schritt 4: 5% für Fondo di Garanzia abziehen
    const fondo_garanzia = wert_nach_sicherheit * 0.05;

    // Schritt 5: Finaler zertifizierbarer Wert
    const gesamt_CO2_zertifizierbar = wert_nach_sicherheit - fondo_garanzia;

    return {
      annualProduction: Math.round(annualProduction),
      totalProduction: Math.round(totalProduction),
      gesamt_CO2_berechnet: Math.round(gesamt_CO2_berechnet * 100) / 100, // 2 Dezimalstellen
      wert_nach_sicherheit: Math.round(wert_nach_sicherheit * 100) / 100,
      fondo_garanzia: Math.round(fondo_garanzia * 100) / 100,
      gesamt_CO2_zertifizierbar: Math.round(gesamt_CO2_zertifizierbar * 100) / 100,
      certificatesPotential: Math.floor(gesamt_CO2_zertifizierbar), // 1 Zertifikat pro Tonne CO₂
      co2Factor: CO2_FACTOR,
      productionPerKw
    };
  };

  // Costs are managed separately by Fagri - no automatic calculation

  const handleSave = () => {
    updateProjectMutation.mutate(editedProject);
  };

  const handleCancel = () => {
    setEditedProject(project || {});
    setIsEditing(false);
  };

  useEffect(() => {
    if (project) {
      setEditedProject(project);
    }
  }, [project]);

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
        </div>
      </Layout>
    );
  }

  if (!project) {
    // Check if error is 401 Unauthorized (session expired)
    const isUnauthorized = error && (error as any).message?.includes('Unauthorized');
    
    return (
      <Layout>
        <div className="text-center py-16">
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {isUnauthorized 
              ? (currentLanguage === 'it' ? 'Sessione scaduta' : 'Session expired')
              : (currentLanguage === 'it' ? 'Progetto non trovato' : 'Project not found')
            }
          </h3>
          <p className="text-gray-600 mb-4">
            {isUnauthorized
              ? (currentLanguage === 'it' 
                  ? 'La tua sessione è scaduta. Effettua nuovamente il login per continuare.'
                  : 'Your session has expired. Please log in again to continue.')
              : (currentLanguage === 'it'
                  ? 'Il progetto richiesto non è stato trovato o non hai i permessi per accedervi.'
                  : 'The requested project was not found or you do not have permission to access it.')
            }
          </p>
          <Button onClick={() => navigate(isUnauthorized ? '/login' : '/')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {isUnauthorized 
              ? (currentLanguage === 'it' ? 'Vai al Login' : 'Go to Login')
              : (currentLanguage === 'it' ? 'Indietro' : 'Back')
            }
          </Button>
        </div>
      </Layout>
    );
  }

  // companyId is already extracted from useParams()

  const co2Data = calculateCO2Savings(project.plantType, Number(project.plantPowerKw), project.projectDurationYears);

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50">
        {/* Header with solar panels image */}
        <div className="relative -mx-8 -mt-8 mb-8">
          <div className="h-48 bg-cover bg-center relative" style={{ backgroundImage: `url(${solarPanelsImagePath})` }}>
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 to-black/60 pointer-events-none" />
            
            <div className="absolute top-4 left-8" style={{ zIndex: 30 }}>
              <Button 
                onClick={() => {
                  // Check for certification navigation parameter
                  const urlParams = new URLSearchParams(window.location.search);
                  const fromParam = urlParams.get('from');
                  const managerIdParam = urlParams.get('managerId');
                  const inspectorIdParam = urlParams.get('inspectorId');
                  
                  let targetUrl: string;
                  
                  if (fromParam === 'director-dashboard') {
                    targetUrl = '/director';
                  } else if (fromParam === 'director-manager' && managerIdParam) {
                    targetUrl = `/director/managers/${managerIdParam}`;
                  } else if (fromParam === 'director-inspector' && inspectorIdParam) {
                    targetUrl = `/director/inspectors/${inspectorIdParam}/projects`;
                  } else if (fromParam === 'inspector-dashboard') {
                    targetUrl = '/inspector';
                  } else {
                    // Default: Navigate back to company dashboard if we have companyId
                    const targetCompanyId = project?.companyId;
                    if (targetCompanyId && isValidUUID(targetCompanyId)) {
                      targetUrl = `/companies/${targetCompanyId}`;
                    } else {
                      targetUrl = '/admin/dashboard';
                      console.warn('Could not find valid company ID, returning to admin dashboard');
                    }
                  }
                  
                  navigate(targetUrl);
                }} 
                variant="outline" 
                className="bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 hover:border-white/60 shadow-lg hover:shadow-xl transition-all duration-300 text-white hover:text-blue-600 flex items-center justify-center"
                style={{ 
                  minHeight: '48px', 
                  minWidth: '180px',
                  padding: '12px 24px'
                }}>
                <ArrowLeft className="w-5 h-5 mr-2" />
                {currentLanguage === 'it' ? 'Torna ai Progetti' : 'Back to Projects'}
              </Button>
            </div>

            <div className="absolute bottom-0 left-0 right-0 p-8" style={{ zIndex: 20 }}>
              <div className="flex justify-between items-end">
                <div>
                  <h1 className="text-3xl font-bold text-white mb-2">
                    {project.projectName || (currentLanguage === 'it' ? 'Progetto Energia Rinnovabile' : 'Renewable Energy Project')}
                  </h1>
                  <div className="flex items-center gap-4 text-white/90">
                    <span className="flex items-center gap-2">
                      <Zap className="w-5 h-5" />
                      {getPlantTypeLabel(project.plantType, currentLanguage, true)}
                    </span>
                    <span className="flex items-center gap-2">
                      <MapPin className="w-5 h-5" />
                      {project.location || project.siteLocation}
                    </span>
                    <span className="flex items-center gap-2">
                      <Calendar className="w-5 h-5" />
                      {project.plantPowerKw} kW
                    </span>
                  </div>
                  <p className="text-white/70 text-sm font-mono mt-2">{project.projectId}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={
                    project.status === 'approved' ? 'bg-green-500 text-white' :
                    project.status === 'under_review' ? 'bg-blue-500 text-white' :
                    project.status === 'submitted' ? 'bg-yellow-500 text-white' :
                    'bg-gray-500 text-white'
                  }>
                    {project.status === 'approved' ? (currentLanguage === 'it' ? 'Approvato' : 'Approved') :
                     project.status === 'under_review' ? (currentLanguage === 'it' ? 'In Revisione' : 'Under Review') :
                     project.status === 'submitted' ? (currentLanguage === 'it' ? 'Inviato' : 'Submitted') :
                     (currentLanguage === 'it' ? 'Bozza' : 'Draft')}
                  </Badge>
                  
                  {/* 💰 ECHTE RECHNUNG MIT BRIEFKOPF - Navigate to Real Invoice System */}
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="bg-blue-500/20 text-white border-blue-300/30 hover:bg-blue-500/30" 
                    disabled={!project?.id}
                    onClick={() => {
                      if (project?.id) {
                        // Navigate to the REAL invoice system with letterhead using UUID
                        navigate(`/project-invoice/${project.id}?returnTab=overview`);
                      } else {
                        console.error('❌ RE Button: Missing project ID');
                      }
                    }}
                    data-testid="button-invoice"
                  >
                    {currentLanguage === 'it' ? 'Fattura' : 'Invoice'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6">

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-6 bg-gray-100 p-1">
            <TabsTrigger 
              value="overview"
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-blue-500 hover:bg-gray-50"
            >
              {currentLanguage === 'it' ? 'Panoramica' : 'Overview'}
            </TabsTrigger>
            <TabsTrigger 
              value="contracts"
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-purple-600 hover:bg-gray-50"
            >
              <PenTool className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Contratti' : 'Contracts'}
            </TabsTrigger>
            <TabsTrigger 
              value="documents"
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-orange-500 hover:bg-gray-50"
            >
              {currentLanguage === 'it' ? 'Documenti' : 'Documents'}
            </TabsTrigger>
            <TabsTrigger 
              value="costs"
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-yellow-500 hover:bg-gray-50"
            >
              {currentLanguage === 'it' ? 'Costi' : 'Costs'}
            </TabsTrigger>
            <TabsTrigger 
              value="co2"
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-green-500 hover:bg-gray-50"
            >
              {currentLanguage === 'it' ? 'CO2 & Certificati' : 'CO2 & Certificates'}
            </TabsTrigger>
            <TabsTrigger 
              value="timeline"
              className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-purple-500 hover:bg-gray-50"
            >
              {currentLanguage === 'it' ? 'Timeline' : 'Timeline'}
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>{currentLanguage === 'it' ? 'Informazioni Progetto' : 'Project Information'}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Basic Project Info */}
                  <div className="space-y-4">
                    <div>
                      <Label>{currentLanguage === 'it' ? 'Tipo di Impianto' : 'Plant Type'}</Label>
                      {isEditing ? (
                        <Input
                          value={editedProject.plantType || ''}
                          onChange={(e) => setEditedProject({...editedProject, plantType: e.target.value})}
                        />
                      ) : (
                        <p className="text-sm text-gray-600">
                          {getPlantTypeLabel(project.plantType, currentLanguage, false)}
                        </p>
                      )}
                    </div>
                    <div>
                      <Label>{currentLanguage === 'it' ? 'Potenza (kW)' : 'Power (kW)'}</Label>
                      {isEditing ? (
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={editedProject.plantPowerKw || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            const parsedValue = parseEuropeanNumber(value) || 0;
                            setEditedProject({...editedProject, plantPowerKw: parsedValue});
                          }}
                        />
                      ) : (
                        <p className="text-sm text-gray-600">{project.plantPowerKw} kW</p>
                      )}
                    </div>
                    <div>
                      <Label>{currentLanguage === 'it' ? 'Durata Progetto (anni)' : 'Project Duration (years)'}</Label>
                      <p className="text-sm text-gray-600">{project.projectDurationYears || 'N/A'} {currentLanguage === 'it' ? 'anni' : 'years'}</p>
                    </div>
                  </div>

                  {/* Fagri Digital Team Responsibility */}
                  <div className="border-t pt-4">
                    <h4 className="font-medium mb-3 text-gray-800 flex items-center">
                      <Shield className="w-4 h-4 mr-2 text-indigo-600" />
                      {currentLanguage === 'it' ? 'Fagri Digital Team' : 'Fagri Digital Team'}
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs text-gray-500">{currentLanguage === 'it' ? 'Membro del Team' : 'Team Member'}</Label>
                        <p className="text-sm font-medium text-gray-700">
                          {(project as any)?.createdByName || (project as any)?.createdByFullName || 'N/A'}
                        </p>
                      </div>
                      <div className="mt-4">
                        <Label className="text-xs text-gray-500 block mb-2">{currentLanguage === 'it' ? 'Impronta Digitale' : 'Digital Fingerprint'}</Label>
                        <p className="text-xs font-mono text-indigo-600 bg-indigo-50 px-2 py-1 rounded border border-indigo-200 inline-block">
                          {(project as any)?.createdByFingerprint || (project as any)?.createdByDigitalFingerprint || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Location Details */}
                  <div className="border-t pt-4">
                    <h4 className="font-medium mb-3 text-gray-800">{currentLanguage === 'it' ? 'Dati di Ubicazione' : 'Location Details'}</h4>
                    <div className="space-y-4">
                      {/* Main Location */}
                      <div>
                        <Label>{currentLanguage === 'it' ? 'Ubicazione' : 'Location'}</Label>
                        {isEditing ? (
                          <Input
                            value={editedProject.siteLocation || ''}
                            onChange={(e) => setEditedProject({...editedProject, siteLocation: e.target.value})}
                          />
                        ) : (
                          <p className="text-sm text-gray-600">
                            {project.siteLocation 
                              ? project.siteLocation.replace(/ [A-Z]{2},/, ',') // Remove province code from location
                              : 'N/A'
                            }
                          </p>
                        )}
                      </div>
                      
                      {/* Province and Region Side by Side */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Provincia' : 'Province'}</Label>
                          <p className="text-sm text-gray-600">
                            {project.siteProvince || 
                             (project.siteLocation && project.siteLocation.includes(' LI,') ? 'Livorno' : 
                              project.siteLocation && project.siteLocation.includes(' MI,') ? 'Milano' :
                              project.siteLocation && project.siteLocation.includes(' RM,') ? 'Roma' :
                              project.siteLocation && project.siteLocation.includes(' FI,') ? 'Firenze' :
                              project.siteLocation && project.siteLocation.includes(' NA,') ? 'Napoli' :
                              project.siteLocation && project.siteLocation.includes(' TO,') ? 'Torino' : 'N/A')
                            }
                          </p>
                        </div>
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Regione' : 'Region'}</Label>
                          <p className="text-sm text-gray-600">
                            {project.siteRegion || 
                             (project.siteLocation && project.siteLocation.includes('Piombino') ? 'Toscana' :
                              project.siteLocation && project.siteLocation.includes('Milano') ? 'Lombardia' :
                              project.siteLocation && project.siteLocation.includes('Roma') ? 'Lazio' :
                              project.siteLocation && project.siteLocation.includes('Firenze') ? 'Toscana' :
                              project.siteLocation && project.siteLocation.includes('Napoli') ? 'Campania' :
                              project.siteLocation && project.siteLocation.includes('Torino') ? 'Piemonte' : 'N/A')
                            }
                          </p>
                        </div>
                      </div>
                      
                      {/* Coordinates Side by Side */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Latitudine' : 'Latitude'}</Label>
                          <p className="text-xs text-gray-500 font-mono">
                            {project.siteLatitude 
                              ? `${parseFloat(project.siteLatitude).toFixed(6)}°N`
                              : 'N/A'
                            }
                          </p>
                        </div>
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Longitudine' : 'Longitude'}</Label>
                          <p className="text-xs text-gray-500 font-mono">
                            {project.siteLongitude 
                              ? `${parseFloat(project.siteLongitude).toFixed(6)}°E`
                              : 'N/A'
                            }
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Satellite Images for Certification - EUFD2025-001 Compliance */}
                  {project?.siteLatitude && project?.siteLongitude && (
                    <div className="border-t pt-4">
                      <h4 className="font-medium mb-3 text-gray-800 flex items-center">
                        <Camera className="w-4 h-4 mr-2" />
                        {currentLanguage === 'it' ? 'Immagini Satellitari per Certificazione' : 'Satellite Images for Certification'}
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Vista Ravvicinata - INTERACTIVE */}
                        <div>
                          <Label className="text-xs text-gray-500">
                            {currentLanguage === 'it' ? 'Vista Ravvicinata' : 'Near View'}
                          </Label>
                          <div 
                            className="mt-1 border rounded-lg overflow-hidden bg-gray-50 cursor-pointer hover:shadow-lg hover:border-blue-300 transition-all duration-200"
                            onClick={() => {
                              setSatelliteModalType('close');
                              setShowSatelliteModal(true);
                            }}
                            title={currentLanguage === 'it' ? 'Clicca per visualizzazione interattiva' : 'Click for interactive view'}
                          >
                            <img 
                              src={`/api/screenshot?lat=${project.siteLatitude}&lng=${project.siteLongitude}&zoom=16&size=800x600&marker=true`}
                              alt={currentLanguage === 'it' ? 'Vista satellitare ravvicinata' : 'Detailed satellite view'}
                              className="w-full h-32 object-cover transition-transform duration-200"
                              loading="lazy"
                            />
                          </div>
                          <p className="text-xs text-gray-400 mt-1">
                            {currentLanguage === 'it' ? 'Dettaglio ad alta risoluzione (16x zoom) - Clicca per interagire' : 'High resolution detail (16x zoom) - Click to interact'}
                          </p>
                        </div>

                        {/* Vista Panoramica - INTERACTIVE */}
                        <div>
                          <Label className="text-xs text-gray-500">
                            {currentLanguage === 'it' ? 'Vista Panoramica' : 'Panoramic View'}
                          </Label>
                          <div 
                            className="mt-1 border rounded-lg overflow-hidden bg-gray-50 cursor-pointer hover:shadow-lg hover:border-blue-300 transition-all duration-200"
                            onClick={() => {
                              setSatelliteModalType('wide');
                              setShowSatelliteModal(true);
                            }}
                            title={currentLanguage === 'it' ? 'Clicca per visualizzazione interattiva' : 'Click for interactive view'}
                          >
                            <img 
                              src={`/api/screenshot?lat=${project.siteLatitude}&lng=${project.siteLongitude}&zoom=6&size=800x600&marker=true`}
                              alt={currentLanguage === 'it' ? 'Vista satellitare panoramica' : 'Panoramic satellite view'}
                              className="w-full h-32 object-cover transition-transform duration-200"
                              loading="lazy"
                            />
                          </div>
                          <p className="text-xs text-gray-400 mt-1">
                            {currentLanguage === 'it' ? 'Contesto regionale - Clicca per mappa interattiva' : 'Regional context - Click for interactive map'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Technical Details */}
                  <div className="border-t pt-4">
                    <h4 className="font-medium mb-3 text-gray-800">{currentLanguage === 'it' ? 'Dati Tecnici' : 'Technical Details'}</h4>
                    <div className="space-y-3">
                      <div>
                        <Label>{currentLanguage === 'it' ? 'Data Connessione Rete' : 'Grid Connection Date'}</Label>
                        <p className="text-sm text-gray-600">
                          {project.gridConnectionDate 
                            ? formatLocalDate(project.gridConnectionDate)
                            : 'N/A'
                          }
                        </p>
                      </div>
                      <div>
                        <Label>{currentLanguage === 'it' ? 'Codice Progetto' : 'Project ID'}</Label>
                        <p className="text-sm text-blue-600 font-mono">{project.projectId}</p>
                      </div>
                      <div>
                        <Label>{currentLanguage === 'it' ? 'Standard di Conformità' : 'Compliance Standard'}</Label>
                        <p className="text-sm text-gray-600">{project.eufdComplianceVersion || 'EUFD2025-001'}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{currentLanguage === 'it' ? 'Stato Progetto' : 'Project Status'}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-5 h-5 text-green-500" />
                    <span className="text-sm">{currentLanguage === 'it' ? 'Progetto creato' : 'Project created'}</span>
                  </div>
                  
                  {/* Certificate Status */}
                  <div className="p-3 border rounded-lg space-y-2">
                    <div className="flex items-start gap-2">
                      {project?.paymentStatus === 'paid' ? (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-800">
                              {currentLanguage === 'it' ? 'Certificato di Conformità EUFD2025-001' : 'EUFD2025-001 Conformity Certificate'}
                            </p>
                            <p className="text-xs text-green-600 mt-1">
                              {currentLanguage === 'it' ? '✓ Certificato attivo e verificato blockchain' : '✓ Active and blockchain-verified certificate'}
                            </p>
                            {/* Certificate Action Buttons */}
                            <div className="flex items-center space-x-2 mt-3">
                              <Button 
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    // For paid projects, get FINAL certificate data (not preview)
                                    const isPaid = project?.paymentStatus === 'paid';
                                    const endpoint = isPaid 
                                      ? `/api/renewable-energy-projects/${project?.id}/corporate-certificate`  
                                      : `/api/renewable-energy-projects/${project?.id}/certificate/preview`;
                                    
                                    console.log(`🔍 [DEBUG] Project payment status: ${project?.paymentStatus}, using endpoint: ${endpoint}`);
                                    
                                    const response = await fetch(endpoint, {
                                      method: 'GET',
                                      credentials: 'include',
                                      headers: {
                                        'Content-Type': 'application/json',
                                      }
                                    });
                                    
                                    if (response.ok) {
                                      const certificateData = await response.json();
                                      console.log('🔍 [DEBUG] Certificate data for View Details (paid=' + isPaid + '):', certificateData);
                                      
                                      // For corporate certificate endpoint, extract the certificate object
                                      const finalCertificate = certificateData.certificate || certificateData;
                                      
                                      // Show the full certificate modal
                                      setPreviewCertificate(finalCertificate);
                                      setShowPreviewModal(true);
                                    } else {
                                      const errorData = await response.json();
                                      console.error('Certificate fetch error:', errorData);
                                      toast({
                                        title: currentLanguage === 'it' ? 'Errore Certificato' : 'Certificate Error',
                                        description: currentLanguage === 'it' 
                                          ? 'Impossibile caricare certificato. Riprova.'
                                          : 'Failed to load certificate. Please try again.',
                                        variant: 'destructive'
                                      });
                                    }
                                  } catch (error) {
                                    console.error('Certificate fetch error:', error);
                                    toast({
                                      title: currentLanguage === 'it' ? 'Errore Certificato' : 'Certificate Error',
                                      description: currentLanguage === 'it' 
                                        ? 'Impossibile caricare certificato. Riprova.'
                                        : 'Failed to load certificate. Please try again.',
                                      variant: 'destructive'
                                    });
                                  }
                                }}
                                className="text-xs bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700"
                              >
                                <Eye className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Visualizza Certificato' : 'View Certificate'}
                              </Button>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-5 h-5 text-gray-400 mt-0.5" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-800">
                              {currentLanguage === 'it' ? 'Bozza Certificato di Conformità' : 'Draft Conformity Certificate'}
                            </p>
                            <p className="text-xs text-gray-600 mt-1">
                              {currentLanguage === 'it' ? 'Il certificato avrà la filigrana "BOZZA" fino al pagamento' : 'Certificate will have "DRAFT" watermark until payment'}
                            </p>
                          </div>
                          {/* Preview Certificate Button - Show for draft certificates */}
                          {project?.paymentStatus !== 'paid' && (
                            <Button 
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                try {
                                  console.log('🔍 [DEBUG] Preview Renewable Energy Certificate button clicked for project:', project?.id);
                                  const response = await fetch(`/api/renewable-energy-projects/${project?.id}/certificate/preview`, {
                                    method: 'GET',
                                    credentials: 'include',
                                    headers: {
                                      'Content-Type': 'application/json',
                                    }
                                  });
                                  
                                  console.log('🔍 [DEBUG] Renewable Energy Certificate Preview API response status:', response.status);
                                  
                                  if (response.ok) {
                                    const previewData = await response.json();
                                    console.log('🔍 [DEBUG] Preview data received:', previewData);
                                    setPreviewCertificate(previewData);
                                    setShowPreviewModal(true);
                                    toast({
                                      title: currentLanguage === 'it' ? '📄 Anteprima Certificato' : '📄 Certificate Preview',
                                      description: currentLanguage === 'it' 
                                        ? 'Anteprima del certificato di conformità generata con successo.'
                                        : 'Conformity certificate preview generated successfully.'
                                    });
                                  } else {
                                    const errorData = await response.json();
                                    console.error('🔍 [DEBUG] Preview API error:', errorData);
                                    toast({
                                      title: currentLanguage === 'it' ? '❌ Errore Anteprima' : '❌ Preview Error',
                                      description: currentLanguage === 'it' 
                                        ? 'Impossibile generare anteprima certificato. Riprova.'
                                        : 'Failed to generate certificate preview. Please try again.',
                                      variant: 'destructive'
                                    });
                                  }
                                } catch (error) {
                                  console.error('🔍 [DEBUG] Preview certificate error:', error);
                                  toast({
                                    title: currentLanguage === 'it' ? '❌ Errore Anteprima' : '❌ Preview Error',
                                    description: currentLanguage === 'it' 
                                      ? 'Impossibile generare anteprima certificato. Riprova.'
                                      : 'Failed to generate certificate preview. Please try again.',
                                    variant: 'destructive'
                                  });
                                }
                              }}
                              className="text-xs mt-2"
                            >
                              <FileText className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Visualizza Bozza' : 'Preview Draft'}
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  
                  {/* Contract Status Overview - FAGRI DIGITAL FINAL SYSTEM */}
                  {/* Always show contract status - use contracts as source of truth */}
                  {true && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <span className="text-sm font-medium text-amber-800">
                          {currentLanguage === 'it' ? 'Stato Contratti (9 Documenti)' : 'Contract Status (9 Documents)'}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 gap-2 text-xs">
                        {/* DICHIARAZIONE 1 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('dichiarazione-1') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 1 - Rispetto Periodo Temporale</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('dichiarazione-1'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 2 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('dichiarazione-2') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 2 - Osservanza Regolamenti e Standard</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('dichiarazione-2'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 3 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('dichiarazione-3') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 3 - Impegno Visite Ispettive</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('dichiarazione-3'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 4 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('dichiarazione-4') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 4 - Impegno Versamento Costi ODC</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('dichiarazione-4'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 5 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('dichiarazione-5') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 5 - Impegno Versamento Oneri Istruttori</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('dichiarazione-5'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 6 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('dichiarazione-6') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 6 - Titolarità dell'Impianto</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('dichiarazione-6'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* RICHIESTA 1 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('richiesta-1') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">RICHIESTA 1 - Ottenimento Certificazione Progetto</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('richiesta-1'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* RICHIESTA 2 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('richiesta-2') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">RICHIESTA 2 - Ottenimento Certificazione Carbon Credits</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('richiesta-2'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* RICHIESTA 3 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('richiesta-3') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">RICHIESTA 3 - Pubblicazione Carbon Credits su Registro</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('richiesta-3'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>

                        {/* CONTRATTO MANDATO */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('contratto-mandato') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">CONTRATTO - Mandato all'Incasso Carbon Credits</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {(() => { const status = getSignatureStatus('contratto-mandato'); return (<>{status.customerSigned && (<Badge className="text-xs bg-blue-100 text-blue-700">✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}</Badge>)}{status.witnessSigned && (<Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>)}{!status.customerSigned && !status.witnessSigned && (<Badge className="text-xs bg-amber-100 text-amber-700">{currentLanguage === 'it' ? 'Da firmare' : 'To sign'}</Badge>)}</>); })()}
                          </div>
                        </div>
                      </div>
                      
                      {/* Only show "go to contracts" text if there are unsigned contracts */}
                      {(getDocumentStatus('dichiarazione-1') !== 'signed' || 
                        getDocumentStatus('dichiarazione-2') !== 'signed' || 
                        getDocumentStatus('dichiarazione-3') !== 'signed' || 
                        getDocumentStatus('dichiarazione-4') !== 'signed' || 
                        getDocumentStatus('dichiarazione-5') !== 'signed' || 
                        getDocumentStatus('dichiarazione-6') !== 'signed' || 
                        getDocumentStatus('richiesta-1') !== 'signed' || 
                        getDocumentStatus('richiesta-2') !== 'signed' || 
                        getDocumentStatus('richiesta-3') !== 'signed' || 
                        getDocumentStatus('contratto-mandato') !== 'signed') && (
                        <div className="pt-2 border-t border-amber-200">
                          <p className="text-xs text-amber-700">
                            {currentLanguage === 'it' 
                              ? 'Vai alla scheda "Contratti" per firmare digitalmente i documenti mancanti.'
                              : 'Go to "Contracts" tab to digitally sign missing documents.'}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {/* Payment Status - shows when all contracts signed but not paid */}
                  {contracts && contracts.length >= 10 && project?.paymentStatus !== 'paid' && (
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-5 h-5 text-orange-500" />
                      <span className="text-sm">{currentLanguage === 'it' ? 'In attesa di pagamento' : 'Pending payment'}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Contracts Tab - Complete Document System (10 Documents) */}
          <TabsContent value="contracts" className="space-y-6">

            {/* Section 1: Dichiarazioni (6 Documents) - Always show UI even if no contracts */}
            <Card className="border-2 border-emerald-200">
                <CardHeader className="bg-gradient-to-r from-emerald-50 to-green-50">
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center">
                      <FileSignature className="w-5 h-5 mr-2 text-emerald-600" />
                      {currentLanguage === 'it' ? 'Dichiarazioni Obbligatorie EUFD2025-001' : 'Mandatory Declarations EUFD2025-001'}
                    </div>
                    <Badge className="bg-red-100 text-red-700">
                      {currentLanguage === 'it' ? 'OBBLIGATORIO' : 'REQUIRED'}
                    </Badge>
                  </CardTitle>
                <CardDescription>
                  {currentLanguage === 'it' 
                    ? 'Il titolare deve firmare digitalmente tutte le dichiarazioni per procedere con la certificazione'
                    : 'The owner must digitally sign all declarations to proceed with certification'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
                {/* Phase 1: Initial Declarations */}
                <div>
                  <div className="mb-4">
                    <h3 className="font-semibold text-lg">
                      {currentLanguage === 'it' ? 'Tutti i Documenti Obbligatori (9 in totale)' : 'All Required Documents (9 total)'}
                    </h3>
                  </div>
                  <div className="space-y-3">
                    {/* Declaration 1: Project Duration */}
                    <div className={`${getDocumentBorderClass('dichiarazione-1')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('dichiarazione-1') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('dichiarazione-1') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('dichiarazione-1') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('dichiarazione-1') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 1 - RISPETTO PERIODO TEMPORALE</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Rispetto del periodo temporale di 12 mesi dalla data della certificazione'
                                : 'Compliance with 12-month period from certification date'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('dichiarazione-1') === 'signed' ? (
                                <>
                                  <Badge className="bg-green-100 text-green-700 text-xs">
                                    ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs text-yellow-600">
                                     {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-xs"
                            onClick={() => handleViewContract('dichiarazione-1')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('dichiarazione-1') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => handleSafeContractOpen('dichiarazione-1', 'download')}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : getDocumentStatus('dichiarazione-1') === 'generated' ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-xs"
                                onClick={() => handleRegenerateContract('dichiarazione-1')}
                                disabled={isGeneratingContract !== null}
                                data-testid="button-regenerate-dichiarazione-1"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                              </Button>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                onClick={() => handleSignDocument('dichiarazione-1')}
                                disabled={isGeneratingContract !== null}
                              >
                                <FileSignature className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              onClick={() => handleSignDocument('dichiarazione-1')}
                              disabled={isGeneratingContract !== null}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 2: Standards (with UNI PdR - to be changed) */}
                    <div className={`${getDocumentBorderClass('dichiarazione-2')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('dichiarazione-2') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('dichiarazione-2') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('dichiarazione-2') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('dichiarazione-2') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 2 - RISPETTO OSSERVANZA REGOLAMENTI E STANDARD</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Osservanza di regolamenti, standard e prescrizioni di legge vigenti'
                                : 'Compliance with regulations, standards and current legal requirements'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('dichiarazione-2') === 'signed' ? (
                                <>
                                  <Badge className="bg-green-100 text-green-700 text-xs">
                                    ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs text-yellow-600">
                                     {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-xs"
                            onClick={() => handleViewContract('dichiarazione-2')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('dichiarazione-2') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('dichiarazione-2');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : getDocumentStatus('dichiarazione-2') === 'generated' ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-xs"
                                onClick={() => handleRegenerateContract('dichiarazione-2')}
                                disabled={isGeneratingContract !== null}
                                data-testid="button-regenerate-dichiarazione-2"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                              </Button>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                onClick={() => handleSignDocument('dichiarazione-2')}
                                disabled={isGeneratingContract !== null}
                              >
                                <FileSignature className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              onClick={() => handleSignDocument('dichiarazione-2')}
                              disabled={isGeneratingContract !== null}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 3: ODC Inspection Visits */}
                    <div className={`${getDocumentBorderClass('dichiarazione-3')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('dichiarazione-3') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('dichiarazione-3') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('dichiarazione-3') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('dichiarazione-3') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 3 - IMPEGNO VISITE ISPETTIVE</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno a sottoporsi alle visite ispettive dell\'ODC durante il periodo di validità'
                                : 'Commitment to undergo ODC inspection visits during validity period'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('dichiarazione-3') === 'signed' ? (
                                <>
                                  <Badge className="bg-green-100 text-green-700 text-xs">
                                    ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: Suolo e Salute (ODC)' : 'TO: Suolo e Salute (ODC)'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs text-yellow-600">
                                     {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: Suolo e Salute (ODC)' : 'TO: Suolo e Salute (ODC)'}
                                  </Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-xs"
                            onClick={() => handleViewContract('dichiarazione-3')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('dichiarazione-3') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('dichiarazione-3');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : getDocumentStatus('dichiarazione-3') === 'generated' ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-xs"
                                onClick={() => handleRegenerateContract('dichiarazione-3')}
                                disabled={isGeneratingContract !== null}
                                data-testid="button-regenerate-dichiarazione-3"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                              </Button>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                onClick={() => handleSignDocument('dichiarazione-3')}
                                disabled={isGeneratingContract !== null}
                              >
                                <FileSignature className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              onClick={() => handleSignDocument('dichiarazione-3')}
                              disabled={isGeneratingContract !== null}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 4: ODC Costs */}
                    <div className={`${getDocumentBorderClass('dichiarazione-4')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('dichiarazione-4') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('dichiarazione-4') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('dichiarazione-4') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('dichiarazione-4') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <Euro className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 4 - IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al versamento dei costi e competenze previste dall\'ODC'
                                : 'Commitment to pay costs and fees required by ODC'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('dichiarazione-4') === 'signed' ? (
                                <>
                                  <Badge className="bg-green-100 text-green-700 text-xs">
                                    ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: Suolo e Salute (ODC)' : 'TO: Suolo e Salute (ODC)'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs text-yellow-600">
                                     {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: Suolo e Salute (ODC)' : 'TO: Suolo e Salute (ODC)'}
                                  </Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-xs"
                            onClick={() => handleViewContract('dichiarazione-4')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('dichiarazione-4') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('dichiarazione-4');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : getDocumentStatus('dichiarazione-4') === 'generated' ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-xs"
                                onClick={() => handleRegenerateContract('dichiarazione-4')}
                                disabled={isGeneratingContract !== null}
                                data-testid="button-regenerate-dichiarazione-4"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                              </Button>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                onClick={() => handleSignDocument('dichiarazione-4')}
                                disabled={isGeneratingContract !== null}
                              >
                                <FileSignature className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              onClick={() => handleSignDocument('dichiarazione-4')}
                              disabled={isGeneratingContract !== null}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 5: FAGRI Oneri */}
                    <div className={`${getDocumentBorderClass('dichiarazione-5')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('dichiarazione-5') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('dichiarazione-5') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('dichiarazione-5') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('dichiarazione-5') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <Euro className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 5 - IMPEGNO VERSAMENTO ONERI ISTRUTTORI</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al versamento degli oneri di istruttoria a FAGRI DIGITAL per la certificazione'
                                : 'Commitment to pay processing fees to FAGRI DIGITAL for certification'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('dichiarazione-5') === 'signed' ? (
                                <>
                                  <Badge className="bg-green-100 text-green-700 text-xs">
                                    ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs text-yellow-600">
                                     {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-xs"
                            onClick={() => handleViewContract('dichiarazione-5')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('dichiarazione-5') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('dichiarazione-5');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : getDocumentStatus('dichiarazione-5') === 'generated' ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-xs"
                                onClick={() => handleRegenerateContract('dichiarazione-5')}
                                disabled={isGeneratingContract !== null}
                                data-testid="button-regenerate-dichiarazione-5"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                              </Button>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                onClick={() => handleSignDocument('dichiarazione-5')}
                                disabled={isGeneratingContract !== null}
                              >
                                <FileSignature className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              onClick={() => handleSignDocument('dichiarazione-5')}
                              disabled={isGeneratingContract !== null}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 6: Titolarità dell'Impianto */}
                    <div className={`${getDocumentBorderClass('dichiarazione-6')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('dichiarazione-6') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('dichiarazione-6') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('dichiarazione-6') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('dichiarazione-6') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <Building className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 6 - TITOLARITA' DELL'IMPIANTO</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Dichiarazione di possesso e utilizzo dell\'impianto di energia da fonti rinnovabili'
                                : 'Declaration of ownership and use of renewable energy plant'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('dichiarazione-6') === 'signed' ? (
                                <>
                                  <Badge className="bg-green-100 text-green-700 text-xs">
                                    ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              ) : (
                                <>
                                  <span className="text-xs text-yellow-600">
                                     {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                                  </span>
                                  <Badge variant="outline" className="text-xs bg-blue-50">
                                    {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                                  </Badge>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            className="text-xs"
                            onClick={() => handleViewContract('dichiarazione-6')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('dichiarazione-6') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('dichiarazione-6');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : getDocumentStatus('dichiarazione-6') === 'generated' ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="text-xs"
                                onClick={() => handleRegenerateContract('dichiarazione-6')}
                                disabled={isGeneratingContract !== null}
                                data-testid="button-regenerate-dichiarazione-6"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                              </Button>
                              <Button 
                                size="sm" 
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                onClick={() => handleSignDocument('dichiarazione-6')}
                                disabled={isGeneratingContract !== null}
                              >
                                <FileSignature className="w-3 h-3 mr-1" />
                                {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                              </Button>
                            </>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              onClick={() => handleSignDocument('dichiarazione-6')}
                              disabled={isGeneratingContract !== null}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 2 REMOVED - All 10 documents now consolidated into single phase before payment */}
              </CardContent>
            </Card>

            {/* Section 2: Richieste (3 Documents) - Always show UI even if no contracts */}
            <Card className="border-2 border-indigo-200">
              <CardHeader className="bg-gradient-to-r from-indigo-50 to-blue-50">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <FileText className="w-5 h-5 mr-2 text-indigo-600" />
                    {currentLanguage === 'it' ? 'Richieste Formali' : 'Formal Requests'}
                  </div>
                  <Badge className="bg-indigo-100 text-indigo-700">
                    {currentLanguage === 'it' ? 'RICHIESTE' : 'REQUESTS'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {currentLanguage === 'it' 
                    ? 'Richieste formali per certificazione conformità, carbon credits e pubblicazione registro'
                    : 'Formal requests for conformity certification, carbon credits and registry publication'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                {/* Richiesta 1: FAGRI Conformity */}
                <div className={`${getDocumentBorderClass('richiesta-1')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mt-1">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">RICHIESTA 1 - OTTENIMENTO CERTIFICAZIONE PROGETTO DA FONTI RINNOVABILI</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Richiesta ottenimento Certificazione di Conformità ai sensi del Reg. UE 2024/3012'
                            : 'Request for Conformity Certification pursuant to Reg. EU 2024/3012'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('richiesta-1') === 'signed' ? (
                            <>
                              <Badge className="bg-green-100 text-green-700 text-xs">
                                ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                              </Badge>
                              <Badge variant="outline" className="text-xs bg-indigo-50">
                                {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                              </Badge>
                            </>
                          ) : (
                            <>
                              <span className="text-xs text-yellow-600">
                                 {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                              </span>
                              <Badge variant="outline" className="text-xs bg-indigo-50">
                                {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        onClick={() => handleViewContract('richiesta-1')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('richiesta-1') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('richiesta-1');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : getDocumentStatus('richiesta-1') === 'generated' ? (
                        <>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="text-xs"
                            onClick={() => handleRegenerateContract('richiesta-1')}
                            disabled={isGeneratingContract !== null}
                            data-testid="button-regenerate-richiesta-1"
                          >
                            <FileText className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                          </Button>
                          <Button 
                            size="sm" 
                            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                            onClick={() => handleSignDocument('richiesta-1')}
                            disabled={isGeneratingContract !== null}
                          >
                            <FileSignature className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Firma' : 'Sign'}
                          </Button>
                        </>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                          onClick={() => handleSignDocument('richiesta-1')}
                          disabled={isGeneratingContract !== null}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma' : 'Sign'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Richiesta 2: ODC Carbon Credits */}
                <div className={`${getDocumentBorderClass('richiesta-2')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mt-1">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">RICHIESTA 2 - OTTENIMENTO CERTIFICAZIONE CARBON CREDITS</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Richiesta ottenimento Certificazione Carbon Credits ai sensi del Reg. UE 2024/3012'
                            : 'Request for Carbon Credits Certification pursuant to Reg. EU 2024/3012'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('richiesta-2') === 'signed' ? (
                            <>
                              <Badge className="bg-green-100 text-green-700 text-xs">
                                ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                              </Badge>
                              <Badge variant="outline" className="text-xs bg-indigo-50">
                                {currentLanguage === 'it' ? 'A: Suolo e Salute' : 'TO: Suolo e Salute'}
                              </Badge>
                            </>
                          ) : (
                            <>
                              <span className="text-xs text-yellow-600">
                                 {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                              </span>
                              <Badge variant="outline" className="text-xs bg-indigo-50">
                                {currentLanguage === 'it' ? 'A: Suolo e Salute' : 'TO: Suolo e Salute'}
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        onClick={() => handleViewContract('richiesta-2')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('richiesta-2') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('richiesta-2');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : getDocumentStatus('richiesta-2') === 'generated' ? (
                        <>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="text-xs"
                            onClick={() => handleRegenerateContract('richiesta-2')}
                            disabled={isGeneratingContract !== null}
                            data-testid="button-regenerate-richiesta-2"
                          >
                            <FileText className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                          </Button>
                          <Button 
                            size="sm" 
                            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                            onClick={() => handleSignDocument('richiesta-2')}
                            disabled={isGeneratingContract !== null}
                          >
                            <FileSignature className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Firma' : 'Sign'}
                          </Button>
                        </>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                          onClick={() => handleSignDocument('richiesta-2')}
                          disabled={isGeneratingContract !== null}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma' : 'Sign'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Richiesta 3: Registry Publication */}
                <div className={`${getDocumentBorderClass('richiesta-3')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mt-1">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">RICHIESTA 3 - PUBBLICAZIONE CARBON CREDITS SU REGISTRO</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Richiesta pubblicazione carbon credits certificati su Registro Pubblico ai sensi del Reg. UE 2024/3012'
                            : 'Request for publication of certified carbon credits on Public Registry pursuant to Reg. EU 2024/3012'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('richiesta-3') === 'signed' ? (
                            <>
                              <Badge className="bg-green-100 text-green-700 text-xs">
                                ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                              </Badge>
                              <Badge variant="outline" className="text-xs bg-indigo-50">
                                {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                              </Badge>
                            </>
                          ) : (
                            <>
                              <span className="text-xs text-yellow-600">
                                 {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                              </span>
                              <Badge variant="outline" className="text-xs bg-indigo-50">
                                {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        onClick={() => handleViewContract('richiesta-3')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('richiesta-3') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('richiesta-3');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : getDocumentStatus('richiesta-3') === 'generated' ? (
                        <>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="text-xs"
                            onClick={() => handleRegenerateContract('richiesta-3')}
                            disabled={isGeneratingContract !== null}
                            data-testid="button-regenerate-richiesta-3"
                          >
                            <FileText className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                          </Button>
                          <Button 
                            size="sm" 
                            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                            onClick={() => handleSignDocument('richiesta-3')}
                            disabled={isGeneratingContract !== null}
                          >
                            <FileSignature className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Firma' : 'Sign'}
                          </Button>
                        </>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                          onClick={() => handleSignDocument('richiesta-3')}
                          disabled={isGeneratingContract !== null}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma' : 'Sign'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Section 3: Contratto di Mandato - Always show UI even if no contracts */}
            <Card className="border-2 border-purple-200">
              <CardHeader className="bg-gradient-to-r from-purple-50 to-pink-50">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <FileSignature className="w-5 h-5 mr-2 text-purple-600" />
                    {currentLanguage === 'it' ? 'Contratto di Mandato all\'Incasso' : 'Sales Mandate Contract'}
                  </div>
                  <Badge className="bg-purple-100 text-purple-700">
                    {currentLanguage === 'it' ? 'CONTRATTO' : 'CONTRACT'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {currentLanguage === 'it' 
                    ? 'Mandato a FAGRI DIGITAL per la vendita dei Carbon Credits con commissione del 10%'
                    : 'Mandate to FAGRI DIGITAL for Carbon Credits sales with 10% commission'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className={`${getDocumentBorderClass('contratto-mandato')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mt-1">
                        <Euro className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">CONTRATTO DI MANDATO ALL'INCASSO</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Contratto per conferire mandato a FAGRI per la vendita dei carbon credits'
                            : 'Contract to grant mandate to FAGRI for carbon credits sales'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('contratto-mandato') === 'signed' ? (
                            <>
                              <Badge className="bg-green-100 text-green-700 text-xs">
                                ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                              </Badge>
                              <Badge variant="outline" className="text-xs bg-purple-50">
                                {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                              </Badge>
                              <Badge variant="outline" className="text-xs bg-purple-50">
                                {currentLanguage === 'it' ? ' 10% Commissione' : ' 10% Commission'}
                              </Badge>
                            </>
                          ) : (
                            <>
                              <span className="text-xs text-yellow-600">
                                 {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                              </span>
                              <Badge variant="outline" className="text-xs bg-purple-50">
                                {currentLanguage === 'it' ? 'A: FAGRI DIGITAL SRL' : 'TO: FAGRI DIGITAL SRL'}
                              </Badge>
                              <Badge variant="outline" className="text-xs bg-purple-50">
                                {currentLanguage === 'it' ? ' 10% Commissione' : ' 10% Commission'}
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        onClick={() => handleViewContract('contratto-mandato')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('contratto-mandato') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('contratto-mandato');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : getDocumentStatus('contratto-mandato') === 'generated' ? (
                        <>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="text-xs"
                            onClick={() => handleRegenerateContract('contratto-mandato')}
                            disabled={isGeneratingContract !== null}
                            data-testid="button-regenerate-contratto-mandato"
                          >
                            <FileText className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Rigenera' : 'Regenerate'}
                          </Button>
                          <Button 
                            size="sm" 
                            className="bg-purple-600 hover:bg-purple-700 text-white text-xs"
                            onClick={() => handleSignDocument('contratto-mandato')}
                            disabled={isGeneratingContract !== null}
                          >
                            <FileSignature className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Firma Contratto' : 'Sign Contract'}
                          </Button>
                        </>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-purple-600 hover:bg-purple-700 text-white text-xs"
                          onClick={() => handleSignDocument('contratto-mandato')}
                          disabled={isGeneratingContract !== null}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma Contratto' : 'Sign Contract'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Info Box - Always show */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-700">
                  <p className="font-semibold mb-1">
                    {currentLanguage === 'it' ? 'Processo di Certificazione:' : 'Certification Process:'}
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-xs">
                    <li className="text-green-700 font-medium">
                      {currentLanguage === 'it' 
                        ? 'Fase 1: Firma TUTTI i documenti disponibili (Dichiarazioni + Richieste + Contratto)' 
                        : 'Phase 1: Sign ALL available documents (Declarations + Requests + Contract)'}
                    </li>
                    <li className="text-indigo-700 font-medium">
                      {currentLanguage === 'it' 
                        ? 'Anteprima: Visualizza bozza del certificato di conformità prima del pagamento' 
                        : 'Preview: View draft conformity certificate before payment'}
                    </li>
                    <li className="text-blue-700 font-medium">
                      {currentLanguage === 'it' 
                        ? 'Pagamento: Effettua il pagamento per attivare la certificazione definitiva' 
                        : 'Payment: Make payment to activate final certification'}
                    </li>
                    <li className="text-purple-700 font-medium">
                      {currentLanguage === 'it' 
                        ? 'Certificazione: Dopo il pagamento, certificato finale con firme digitali blockchain' 
                        : 'Certification: After payment, final certificate with blockchain digital signatures'}
                    </li>
                  </ul>
                  <p className="text-xs text-green-600 font-semibold mt-2">
                    {currentLanguage === 'it' 
                      ? 'Processo conforme allo standard EUFD2025-001' 
                      : 'Process compliant with EUFD2025-001 standard'}
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Documents Tab */}
          <TabsContent value="documents" className="space-y-6">
            <ProjectDocumentsTab 
              projectUuid={project?.id || ''}
              currentLanguage={currentLanguage}
            />
          </TabsContent>

          {/* Costs Tab - EUFD2025-001 Zertifizierungskosten */}
          <TabsContent value="costs" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Calculator className="w-5 h-5 mr-2" />
                    {currentLanguage === 'it' ? 'Costi di Certificazione (Oneri Istruttori)' : 'Certification Costs (Oneri Istruttori)'}
                  </CardTitle>
                  <CardDescription>
                    {currentLanguage === 'it' 
                      ? 'Costi calcolati automaticamente secondo EUFD2025-001 basati sulla potenza dell\'impianto'
                      : 'Costs automatically calculated according to EUFD2025-001 based on plant power'
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(() => {
                    const certCosts = calculateCertificationCosts(Number(project.plantPowerKw || 0));
                    return (
                      <>
                        {/* Cost Calculation Display */}
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                          <h4 className="font-semibold text-blue-800 mb-3">
                            {currentLanguage === 'it' ? 'Calcolo Automatico:' : 'Automatic Calculation:'}
                          </h4>
                          <div className="space-y-2 text-sm text-blue-700">
                            <div className="flex justify-between">
                              <span>{currentLanguage === 'it' ? 'Potenza impianto:' : 'Plant power:'}</span>
                              <strong>{certCosts.powerKw} kW</strong>
                            </div>
                            <div className="flex justify-between">
                              <span>{currentLanguage === 'it' ? 'Tariffa applicabile:' : 'Applicable rate:'}</span>
                              <strong>€{certCosts.pricePerKw.toFixed(2)}/kW</strong>
                            </div>
                            <div className="border-t border-blue-300 pt-2 flex justify-between">
                              <span className="font-medium">{currentLanguage === 'it' ? 'Subtotale:' : 'Subtotal:'}</span>
                              <strong>€{certCosts.netAmount.toFixed(2)}</strong>
                            </div>
                            <div className="flex justify-between">
                              <span>{currentLanguage === 'it' ? 'IVA (22%):' : 'VAT (22%):'}</span>
                              <strong>€{certCosts.vatAmount.toFixed(2)}</strong>
                            </div>
                            <div className="border-t border-blue-300 pt-2 flex justify-between font-semibold text-lg">
                              <span>{currentLanguage === 'it' ? 'Totale:' : 'Total:'}</span>
                              <span className="text-blue-900">€{certCosts.totalAmount.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                        
                        {/* Rate Schedule Table */}
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h5 className="font-medium text-gray-800 mb-3">
                            {currentLanguage === 'it' ? 'Tabella Tariffe EUFD2025-001:' : 'EUFD2025-001 Rate Schedule:'}
                          </h5>
                          <div className="text-xs space-y-2">
                            <div className="flex justify-between py-1 border-b">
                              <span>{currentLanguage === 'it' ? 'Fino a 1.000 kW' : 'Up to 1,000 kW'}</span>
                              <strong>€10.00/kW + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1 border-b">
                              <span>{currentLanguage === 'it' ? '1.001 - 10.000 kW' : '1,001 - 10,000 kW'}</span>
                              <strong>€5.00/kW + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1 border-b">
                              <span>{currentLanguage === 'it' ? '10.001 - 100.000 kW' : '10,001 - 100,000 kW'}</span>
                              <strong>€2.50/kW + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1">
                              <span>{currentLanguage === 'it' ? 'Oltre 100.000 kW' : 'Over 100,000 kW'}</span>
                              <strong>€0.50/kW + IVA 22%</strong>
                            </div>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Euro className="w-5 h-5 mr-2" />
                    {currentLanguage === 'it' ? 'Gestione Pagamenti' : 'Payment Management'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                    <div className="flex items-center space-x-2 mb-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <h4 className="font-semibold text-green-800">
                        {currentLanguage === 'it' ? 'Calcolo Automatico Attivo' : 'Automatic Calculation Active'}
                      </h4>
                    </div>
                    <p className="text-sm text-green-700">
                      {currentLanguage === 'it' 
                        ? 'I costi di certificazione vengono calcolati automaticamente in base alla potenza dell\'impianto secondo le tariffe EUFD2025-001.'
                        : 'Certification costs are automatically calculated based on plant power according to EUFD2025-001 rates.'
                      }
                    </p>
                  </div>

                  {/* Blockchain & Digital ID Costs - MARKETING VISIBILITY */}
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <div className="flex items-center space-x-2 mb-3">
                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <h4 className="font-semibold text-blue-800">
                        {currentLanguage === 'it' ? 'Blockchain & Digital ID' : 'Blockchain & Digital ID'}
                      </h4>
                    </div>
                    <div className="text-sm text-blue-700 space-y-2">
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? 'Registrazione Blockchain (unica):' : 'Blockchain Registration (one-time):'}</span>
                        <span>€12.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? 'Utilizzo mensile 12 mesi (€2.50 × 12):' : 'Monthly usage 12 months (€2.50 × 12):'}</span>
                        <span>€30.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? 'IVA (22%):' : 'VAT (22%):'}</span>
                        <span>€9.24</span>
                      </div>
                      <div className="border-t border-blue-300 pt-2 flex justify-between font-semibold">
                        <span>{currentLanguage === 'it' ? 'Subtotale Blockchain:' : 'Blockchain Subtotal:'}</span>
                        <span className="text-blue-900">€51.24</span>
                      </div>
                    </div>
                    
                    {/* Fagri Digital Marketing Gift */}
                    <div className="mt-3 p-3 bg-green-100 rounded-lg border border-green-300">
                      <div className="flex items-center space-x-2 mb-1">
                        <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                        </svg>
                        <span className="font-semibold text-green-800 text-sm">
                          {currentLanguage === 'it' ? '🎁 FAGRI DIGITAL REGALO' : '🎁 FAGRI DIGITAL GIFT'}
                        </span>
                      </div>
                      <div className="text-xs text-green-700 flex justify-between">
                        <span>{currentLanguage === 'it' ? 'Costi coperti da Fagri Digital per membri Filiera Agricola Italiana' : 'Costs covered by Fagri Digital for Filiera Agricola Italiana members'}</span>
                        <span className="font-bold text-green-600">
                          <span className="line-through text-gray-500">€51.24</span> → €0.00
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                    <div className="flex items-center space-x-2 mb-2">
                      <AlertCircle className="w-5 h-5 text-yellow-600" />
                      <h4 className="font-semibold text-yellow-800">
                        {currentLanguage === 'it' ? 'Fatturazione Separata' : 'Separate Billing'}
                      </h4>
                    </div>
                    <p className="text-sm text-yellow-700">
                      {currentLanguage === 'it' 
                        ? 'I costi sono esclusivamente per project and corporation KYC and pre-certification. La registrazione aziendale è gratuita. Eventuali analisi aggiuntive future potrebbero comportare costi separati se necessarie.'
                        : 'Costs are exclusively for project and corporation KYC and pre-certification. Company registration is free. Any additional future analyses may incur separate costs if required.'
                      }
                    </p>
                  </div>

                  {/* Invoice Management */}
                  <div className="border-t pt-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-gray-800">
                        {currentLanguage === 'it' ? 'Fatturazione' : 'Invoicing'}
                      </h4>
                    </div>
                    <div className="flex gap-3">
                      {/* Invoice Button */}
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="bg-blue-500/20 text-blue-700 border-blue-300 hover:bg-blue-500/30" 
                        disabled={!project?.id}
                        onClick={() => {
                          if (project?.id) {
                            navigate(`/project-invoice/${project.id}?returnTab=costs`);
                          } else {
                            console.error('❌ RE Button: Missing project ID');
                          }
                        }}
                        data-testid="button-invoice-costs"
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        {currentLanguage === 'it' ? 'Visualizza Fattura' : 'View Invoice'}
                      </Button>
                    </div>
                    <p className="text-xs text-gray-600 mt-2">
                      {currentLanguage === 'it' 
                        ? 'Visualizza la fattura professionale con intestazione. Carica la ricevuta di pagamento nel tab "Documenti".'
                        : 'View the professional invoice with letterhead. Upload payment receipt in the "Documents" tab.'
                      }
                    </p>
                  </div>

                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* CO2 Tab */}
          <TabsContent value="co2" className="space-y-6">
            {/* Ex Ante (Planned) and Ex Post (Actual) Production Data */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Ex Ante - Planned Production */}
              <Card className="border-blue-200">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-indigo-50">
                  <CardTitle className="flex items-center text-blue-800">
                    <TrendingUp className="w-5 h-5 mr-2" />
                    {currentLanguage === 'it' ? 'Produzione Pianificata (Ex Ante)' : 'Planned Production (Ex Ante)'}
                  </CardTitle>
                  <CardDescription>
                    {currentLanguage === 'it' 
                      ? 'Dati di produzione energetica previsti per il contratto' 
                      : 'Expected energy production data for the contract'
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                  <div className="space-y-3">
                    {/* Formel-Box für Transparenz */}
                    <div className="p-3 bg-yellow-50 border border-yellow-300 rounded-lg">
                      <h5 className="font-semibold text-yellow-800 mb-2 text-sm">
                        {currentLanguage === 'it' ? '📐 FORMULE EUFD2025-001:' : '📐 EUFD2025-001 FORMULAS:'}
                      </h5>
                      <div className="text-xs space-y-1 font-mono text-yellow-700">
                        <div>1. {currentLanguage === 'it' ? 'Produzione annuale' : 'Annual production'} = {project.plantPowerKw} kW × {co2Data.productionPerKw.toLocaleString()} kWh/kW = {co2Data.annualProduction.toLocaleString()} kWh</div>
                        <div>2. {currentLanguage === 'it' ? 'Produzione totale' : 'Total production'} = {co2Data.annualProduction.toLocaleString()} kWh × {project.projectDurationYears} {currentLanguage === 'it' ? 'anni' : 'years'} = {co2Data.totalProduction.toLocaleString()} kWh</div>
                        <div>3. CO₂ = {co2Data.totalProduction.toLocaleString()} kWh × 0.53 kg/kWh ÷ 1000 = {co2Data.gesamt_CO2_berechnet.toFixed(2)} t</div>
                      </div>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium">
                        {currentLanguage === 'it' ? 'Durata del progetto:' : 'Project duration:'}
                      </span>
                      <span className="font-bold text-blue-700">{project.projectDurationYears} {currentLanguage === 'it' ? 'anni' : 'years'}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium">
                        {currentLanguage === 'it' ? 'Produzione annuale pianificata:' : 'Planned annual production:'}
                      </span>
                      <span className="font-bold text-blue-700">{co2Data.annualProduction.toLocaleString()} kWh</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <span className="text-sm font-medium">
                        {currentLanguage === 'it' ? 'Produzione totale pianificata:' : 'Total planned production:'}
                      </span>
                      <span className="font-bold text-blue-800">{co2Data.totalProduction.toLocaleString()} kWh</span>
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                    <p className="text-xs text-green-700 font-semibold">
                      ✅ {currentLanguage === 'it' 
                        ? 'Fonte: EUFD2025-001 Prospetto D.1 - Allegato D (Pagina 26)' 
                        : 'Source: EUFD2025-001 Table D.1 - Annex D (Page 26)'
                      }
                    </p>
                    <p className="text-xs text-green-600 mt-1">
                      {currentLanguage === 'it' 
                        ? `${getPlantTypeLabel(project.plantType, currentLanguage, true)}: ${co2Data.productionPerKw.toLocaleString()} kWh/kW/anno (valore ufficiale certificato)` 
                        : `${getPlantTypeLabel(project.plantType, currentLanguage, true)}: ${co2Data.productionPerKw.toLocaleString()} kWh/kW/year (official certified value)`
                      }
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Historical Production Monitoring */}
              <Card className="border-green-200">
                <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50">
                  <CardTitle className="flex items-center text-green-800">
                    <BarChart className="w-5 h-5 mr-2" />
                    {currentLanguage === 'it' ? 'Monitoraggio Storico Produzione' : 'Production History Monitoring'}
                  </CardTitle>
                  <CardDescription>
                    {currentLanguage === 'it' 
                      ? 'Dati storici di produzione per il monitoraggio della stabilità dell\'impianto' 
                      : 'Historical production data for plant stability monitoring'
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="space-y-3">
                    {/* Input fields for last 5 years only */}
                    {[2024, 2023, 2022, 2021, 2020].map((year) => (
                      <div key={year} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <div className="flex-1">
                          <label className="text-sm font-medium text-gray-700">
                            {year}
                          </label>
                        </div>
                        <div className="flex-1">
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder={currentLanguage === 'it' ? "kWh prodotti" : "kWh produced"}
                            value={historicalProduction[year as keyof typeof historicalProduction]}
                            onChange={(e) => setHistoricalProduction(prev => ({
                              ...prev,
                              [year]: e.target.value
                            }))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
                          />
                        </div>
                        <div className="flex items-center space-x-2">
                          <Info className="w-4 h-4 text-blue-500" />
                          <span className="text-xs text-blue-600">
                            {currentLanguage === 'it' ? 'Informativo' : 'Informational'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="mt-4 space-y-3">
                    <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <p className="text-xs text-blue-700">
                        <Info className="w-4 h-4 inline mr-1" />
                        {currentLanguage === 'it' 
                          ? 'Scopo: Questi dati hanno carattere puramente informativo per monitorare la stabilità produttiva dell\'impianto' 
                          : 'Purpose: This data has purely informational character to monitor the production stability of the plant'
                        }
                      </p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <p className="text-xs text-gray-600">
                        <AlertCircle className="w-4 h-4 inline mr-1" />
                        {currentLanguage === 'it' 
                          ? 'Importante: Questi dati non influenzano il calcolo dei futuri Carbon Credits potenziali. Il calcolo CO₂ usa sempre il fattore 0.53 kg/kWh secondo EUFD2025-001' 
                          : 'Important: This data does not influence the calculation of future potential Carbon Credits. CO₂ calculation always uses the 0.53 kg/kWh factor according to EUFD2025-001'
                        }
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Existing CO2 calculation cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Leaf className="w-5 h-5 mr-2" />
                    {currentLanguage === 'it' ? 'Risparmi CO₂' : 'CO₂ Savings'}
                  </CardTitle>
                  <CardDescription>
                    {currentLanguage === 'it' 
                      ? 'Calcolo secondo lo standard EUFD2025-001' 
                      : 'Calculated according to EUFD2025-001 standard'
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Energieproduktion */}
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg">
                    <h4 className="font-semibold text-blue-800 mb-3">
                      {currentLanguage === 'it' ? 'Produzione di Energia' : 'Energy Production'}
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="text-center">
                        <div className="text-lg font-bold text-blue-700">
                          {co2Data.annualProduction.toLocaleString()} kWh
                        </div>
                        <p className="text-blue-600">{currentLanguage === 'it' ? 'All\'anno' : 'Per Year'}</p>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-bold text-blue-700">
                          {co2Data.totalProduction.toLocaleString()} kWh
                        </div>
                        <p className="text-blue-600">
                          {currentLanguage === 'it' ? `Durata totale (${project.projectDurationYears} anni)` : `Total Runtime (${project.projectDurationYears} years)`}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* CO2-Berechnung */}
                  <div className="bg-gradient-to-r from-emerald-50 to-green-50 p-4 rounded-lg">
                    <h4 className="font-semibold text-emerald-800 mb-3">
                      {currentLanguage === 'it' ? 'Calcolo CO₂ (EUFD2025-001)' : 'CO₂ Calculation (EUFD2025-001)'}
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? 'Fattore CO₂:' : 'CO₂ Factor:'}</span>
                        <span className="font-medium">{co2Data.co2Factor} kg CO₂/kWh</span>
                      </div>
                      <div className="flex justify-between border-t pt-2">
                        <span className="font-medium">{currentLanguage === 'it' ? 'CO₂ evitata all\'anno:' : 'CO₂ avoided per year:'}</span>
                        <span className="font-bold text-emerald-700">
                          {(co2Data.gesamt_CO2_berechnet / project.projectDurationYears).toFixed(2)} t CO₂
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">{currentLanguage === 'it' ? 'CO₂ evitata totale:' : 'Total CO₂ avoided:'}</span>
                        <span className="font-bold text-emerald-700">
                          {co2Data.gesamt_CO2_berechnet.toFixed(2)} t CO₂
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* EUFD2025-001 Abzüge */}
                  <div className="bg-yellow-50 p-4 rounded-lg">
                    <h4 className="font-semibold text-yellow-800 mb-3">
                      {currentLanguage === 'it' ? 'Detrazioni Obbligatorie EUFD2025-001' : 'Mandatory Deductions per EUFD2025-001'}
                    </h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? '2% Fattore di sicurezza:' : '2% Safety factor:'}</span>
                        <span className="text-red-600">-{(co2Data.gesamt_CO2_berechnet - co2Data.wert_nach_sicherheit).toFixed(2)} t</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? '5% Fondo di Garanzia:' : '5% Guarantee fund:'}</span>
                        <span className="text-red-600">-{co2Data.fondo_garanzia.toFixed(2)} t</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Calculator className="w-5 h-5 mr-2" />
                    {currentLanguage === 'it' ? 'Certificati CO₂' : 'CO₂ Certificates'}
                  </CardTitle>
                  <CardDescription>
                    {currentLanguage === 'it' 
                      ? 'Quantità di CO₂ certificabile dopo tutte le detrazioni' 
                      : 'Certifiable CO₂ amount after all deductions'
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Finaler zertifizierbarer Wert */}
                  <div className="bg-gradient-to-r from-green-50 to-emerald-50 p-4 rounded-lg text-center">
                    <div className="text-3xl font-bold text-green-700 mb-2">
                      {co2Data.gesamt_CO2_zertifizierbar.toFixed(2)} t
                    </div>
                    <p className="text-sm text-green-600 font-medium mb-3">
                      {currentLanguage === 'it' ? 'Quantità di CO₂ Certificabile (Durata Totale)' : 'Certifiable CO₂ Amount (Total Runtime)'}
                    </p>
                    
                    <div className="bg-white p-3 rounded-lg">
                      <div className="text-lg font-semibold text-green-800">
                        {(co2Data.gesamt_CO2_zertifizierbar / project.projectDurationYears).toFixed(2)} t CO₂
                      </div>
                      <p className="text-xs text-green-600">
                        {currentLanguage === 'it' ? 'Certificabile all\'anno' : 'Certifiable per year'}
                      </p>
                    </div>
                  </div>

                  {/* Zertifikats-Anzahl */}
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-700 mb-1">
                      {co2Data.certificatesPotential}
                    </div>
                    <p className="text-sm text-blue-600 font-medium">
                      {currentLanguage === 'it' ? 'Certificati CO₂ (Totale)' : 'CO₂ Certificates (Total)'}
                    </p>
                    <p className="text-xs text-blue-500 mt-1">
                      {currentLanguage === 'it' 
                        ? '1 Certificato = 1 Tonnellata CO₂' 
                        : '1 Certificate = 1 Ton CO₂'
                      }
                    </p>
                  </div>

                  {/* Berechnungsdetails mit beiden Abzügen */}
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h4 className="font-semibold text-gray-800 mb-2 text-sm">
                      {currentLanguage === 'it' ? 'Dettagli di Calcolo EUFD2025-001:' : 'EUFD2025-001 Calculation Details:'}
                    </h4>
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>{currentLanguage === 'it' ? 'CO₂ totale calcolata:' : 'Total calculated CO₂:'}</span>
                        <span className="font-medium">{co2Data.gesamt_CO2_berechnet.toFixed(2)} t</span>
                      </div>
                      <div className="flex justify-between text-red-600">
                        <span>{currentLanguage === 'it' ? '- 2% Fattore di sicurezza:' : '- 2% Safety factor:'}</span>
                        <span>-{(co2Data.gesamt_CO2_berechnet - co2Data.wert_nach_sicherheit).toFixed(2)} t</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="pl-2">{currentLanguage === 'it' ? '= Dopo fattore sicurezza:' : '= After safety factor:'}</span>
                        <span>{co2Data.wert_nach_sicherheit.toFixed(2)} t</span>
                      </div>
                      <div className="flex justify-between text-red-600">
                        <span>{currentLanguage === 'it' ? '- 5% Fondo di Garanzia:' : '- 5% Guarantee Fund:'}</span>
                        <span>-{co2Data.fondo_garanzia.toFixed(2)} t</span>
                      </div>
                      <div className="flex justify-between font-bold border-t pt-2 text-green-700">
                        <span>{currentLanguage === 'it' ? '= LIBERAMENTE DISPONIBILE:' : '= FREELY AVAILABLE:'}</span>
                        <span>{co2Data.gesamt_CO2_zertifizierbar.toFixed(2)} t</span>
                      </div>
                    </div>
                    <div className="mt-3 p-2 bg-blue-100 rounded">
                      <p className="text-xs text-blue-800">
                        {currentLanguage === 'it' 
                          ? `Certificati potenziali (non vincolanti): ${Math.floor(co2Data.wert_nach_sicherheit).toLocaleString()} (di cui ${Math.floor(co2Data.fondo_garanzia).toLocaleString()} vincolati nel Fondo di Garanzia)`
                          : `Potential certificates (non-binding): ${Math.floor(co2Data.wert_nach_sicherheit).toLocaleString()} (of which ${Math.floor(co2Data.fondo_garanzia).toLocaleString()} locked in Guarantee Fund)`
                        }
                      </p>
                    </div>
                  </div>

                  <div className="bg-blue-50 p-3 rounded-lg">
                    <p className="text-xs text-blue-700">
                      {currentLanguage === 'it' 
                        ? 'I certificati saranno emessi dopo la verifica e il monitoraggio EUFD2025-001.'
                        : 'Certificates will be issued after successful EUFD2025-001 verification and monitoring.'
                      }
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Timeline Tab */}
          <TabsContent value="timeline" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl font-bold text-slate-900">
                  {currentLanguage === 'it' ? 'Timeline del Progetto' : 'Project Timeline'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                
                {/* PHASE 1: COMPANY REGISTRATION & KYC */}
                <div className="relative pl-8 pb-8 border-l-2 border-emerald-600">
                  <div className="absolute -left-3 top-0 w-6 h-6 bg-emerald-600 rounded-full flex items-center justify-center">
                    <CheckCircle className="w-4 h-4 text-white" />
                  </div>
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-300">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-bold text-blue-900 text-lg mb-1">
                          {currentLanguage === 'it' ? 'Fase 1: Registrazione Azienda & KYC' : 'Phase 1: Company Registration & KYC'}
                        </h3>
                        <p className="text-sm text-blue-700 mb-2">
                          {currentLanguage === 'it' 
                            ? 'Accreditamento aziendale e verifica identità'
                            : 'Company accreditation and identity verification'}
                        </p>
                        <div className="flex items-center gap-2 text-sm">
                          <Badge className="bg-emerald-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'CERTIFICATO' : 'CERTIFIED'}
                          </Badge>
                          <span className="text-blue-700">•</span>
                          <span className="text-xs text-blue-600 font-mono">
                            {formatLocalDate(companyQuery.data?.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 2: ASSET REGISTRATION */}
                <div className={`relative pl-8 pb-8 border-l-2 ${companyQuery.data?.assetsLocked ? 'border-emerald-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    companyQuery.data?.assetsLocked ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {companyQuery.data?.assetsLocked ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    companyQuery.data?.assetsLocked 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          companyQuery.data?.assetsLocked ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 2: Registrazione Patrimonio' : 'Phase 2: Asset Registration'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          companyQuery.data?.assetsLocked ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Registrazione di tutti i beni aziendali (Terreni, Fabbricati, Veicoli)'
                            : 'Recording and registration of all company assets (Land, Buildings, Vehicles)'}
                        </p>
                        {companyQuery.data?.assetsLocked ? (
                          <div className="flex items-center gap-2 text-sm">
                            <Badge className="bg-emerald-600 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'COMPLETATO' : 'COMPLETED'}
                            </Badge>
                            <span className="text-blue-700">•</span>
                            <span className="text-xs text-blue-600 font-mono">
                              {formatLocalDate(companyQuery.data?.updatedAt)}
                            </span>
                          </div>
                        ) : (
                          <Badge className="bg-amber-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'IN ATTESA' : 'PENDING'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 3: MITIGATION ASSESSMENT */}
                <div className={`relative pl-8 pb-8 border-l-2 ${mitigationData?.status === 'completed' ? 'border-emerald-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    mitigationData?.status === 'completed' ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {mitigationData?.status === 'completed' ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    mitigationData?.status === 'completed' 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          mitigationData?.status === 'completed' ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 3: Valutazione di Mitigazione' : 'Phase 3: Mitigation Assessment'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          mitigationData?.status === 'completed' ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Valutazione delle misure di compensazione e riduzione CO2'
                            : 'Assessment of compensation measures and CO2 reduction'}
                        </p>
                        {mitigationData?.status === 'completed' ? (
                          <div className="flex items-center gap-2 text-sm">
                            <Badge className="bg-emerald-600 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'COMPLETATO' : 'COMPLETED'}
                            </Badge>
                            <span className="text-blue-700">•</span>
                            <span className="text-xs text-blue-600 font-mono">
                              {formatLocalDate((mitigationData as any)?.updatedAt || (mitigationData as any)?.completedAt)}
                            </span>
                          </div>
                        ) : (
                          <Badge className="bg-amber-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'IN ATTESA' : 'PENDING'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 4: BLOCKCHAIN CERTIFICATION */}
                <div className={`relative pl-8 pb-8 border-l-2 ${(companyQuery.data as any)?.status === 'blockchain_certified' ? 'border-emerald-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    (companyQuery.data as any)?.status === 'blockchain_certified' ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {(companyQuery.data as any)?.status === 'blockchain_certified' ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className="p-4 rounded-lg border bg-blue-50 border-blue-300">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-bold text-lg mb-1 text-blue-900">
                          {currentLanguage === 'it' ? 'Fase 4: Certificazione Blockchain' : 'Phase 4: Blockchain Certification'}
                        </h3>
                        <p className="text-sm mb-2 text-blue-700">
                          {currentLanguage === 'it' 
                            ? 'Report Blockchain G8Chain-verificato su patrimonio e mitigazione'
                            : 'G8Chain-verified blockchain report on assets and mitigation'}
                        </p>
                        {(companyQuery.data as any)?.status === 'blockchain_certified' ? (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm">
                              <Badge className="bg-emerald-600 text-white font-mono text-xs">
                                {currentLanguage === 'it' ? 'VERIFICATO' : 'VERIFIED'}
                              </Badge>
                              <span className="text-blue-700">•</span>
                              <span className="text-blue-700 font-medium text-xs">G8Chain</span>
                              <span className="text-blue-700">•</span>
                              <span className="text-xs text-blue-600 font-mono">
                                {(() => {
                                  const cert = (companyQuery.data as any)?.unifiedCertificate;
                                  const blockchainTimestamp = cert?.createdAt || cert?.issuedAt || (companyQuery.data as any)?.verifiedAt;
                                  if (blockchainTimestamp) {
                                    return formatLocalDate(blockchainTimestamp);
                                  }
                                  return '';
                                })()}
                              </span>
                            </div>
                            <Button 
                              size="sm"
                              variant="outline"
                              className="bg-white border-blue-400 text-blue-700 hover:bg-blue-50"
                              onClick={() => {
                                window.history.pushState({}, '', `/companies/${project?.companyId}`);
                                window.dispatchEvent(new PopStateEvent('popstate'));
                              }}
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Mostra Certificato Blockchain' : 'Show Blockchain Certificate'}
                            </Button>
                          </div>
                        ) : (
                          <Badge className="bg-amber-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'IN ATTESA' : 'PENDING'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 5: CONTRACT SIGNATURES */}
                {(() => {
                  // ✅ CRITICAL FIX: Check if ALL contracts are fully_signed, not just if contracts exist
                  const allContractsSigned = contractsQuery.data && 
                    contractsQuery.data.length > 0 && 
                    contractsQuery.data.every((c: any) => c.status === 'fully_signed');
                  const signedCount = contractsQuery.data?.filter((c: any) => c.status === 'fully_signed').length || 0;
                  const totalCount = contractsQuery.data?.length || 0;
                  
                  return (
                    <div className={`relative pl-8 pb-8 border-l-2 ${allContractsSigned ? 'border-emerald-600' : 'border-slate-300'}`}>
                      <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                        allContractsSigned ? 'bg-emerald-600' : 'bg-slate-400'
                      }`}>
                        {allContractsSigned ? (
                          <CheckCircle className="w-4 h-4 text-white" />
                        ) : (
                          <Clock className="w-4 h-4 text-white" />
                        )}
                      </div>
                      <div className={`p-4 rounded-lg border ${
                        allContractsSigned
                          ? 'bg-blue-50 border-blue-300' 
                          : 'bg-amber-50 border-amber-300'
                      }`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h3 className={`font-bold text-lg mb-1 ${
                              allContractsSigned ? 'text-blue-900' : 'text-amber-900'
                            }`}>
                              {currentLanguage === 'it' ? 'Fase 5: Contratti Firmati' : 'Phase 5: Contracts Signed'}
                            </h3>
                            <p className={`text-sm mb-2 ${
                              allContractsSigned ? 'text-blue-700' : 'text-amber-700'
                            }`}>
                              {currentLanguage === 'it' 
                                ? 'Tutti i contratti obbligatori firmati digitalmente'
                                : 'All mandatory contracts digitally signed'}
                            </p>
                            {allContractsSigned ? (
                              <div className="flex items-center gap-2 text-sm">
                                <Badge className="bg-emerald-600 text-white font-mono text-xs">
                                  {currentLanguage === 'it' ? 'COMPLETATO' : 'COMPLETED'}
                                </Badge>
                                <span className="text-blue-700">•</span>
                                <span className="text-blue-700 font-medium text-xs">
                                  {totalCount}/{totalCount} {currentLanguage === 'it' ? 'Contratti' : 'Contracts'}
                                </span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <Badge className="bg-amber-600 text-white font-mono text-xs">
                                  {currentLanguage === 'it' ? 'CONTRATTI IN ATTESA' : 'CONTRACTS PENDING'}
                                </Badge>
                                {totalCount > 0 && (
                                  <>
                                    <span className="text-amber-700">•</span>
                                    <span className="text-amber-700 font-medium text-xs">
                                      {signedCount}/{totalCount} {currentLanguage === 'it' ? 'Firmati' : 'Signed'}
                                    </span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* PHASE 6: PAYMENT & CONFORMITY CERTIFICATE */}
                <div className={`relative pl-8 pb-8 border-l-2 ${project?.paymentStatus === 'paid' ? 'border-emerald-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    project?.paymentStatus === 'paid' ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {project?.paymentStatus === 'paid' ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    project?.paymentStatus === 'paid' 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          project?.paymentStatus === 'paid' ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 6: Certificato di Conformità' : 'Phase 6: Conformity Certificate'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          project?.paymentStatus === 'paid' ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Certificato di conformità CO2 secondo EUFD2025-001'
                            : 'CO2 conformity certificate according to EUFD2025-001'}
                        </p>
                        {project?.paymentStatus === 'paid' ? (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm">
                              <Badge className="bg-emerald-600 text-white font-mono text-xs">
                                {currentLanguage === 'it' ? 'EMESSO' : 'ISSUED'}
                              </Badge>
                              <span className="text-blue-700">•</span>
                              <span className="text-xs text-blue-600 font-mono">
                                {formatLocalDate(project?.paymentConfirmedAt)}
                              </span>
                            </div>
                            <Button 
                              size="sm"
                              variant="outline"
                              className="bg-white border-blue-400 text-blue-700 hover:bg-blue-50"
                              onClick={() => setShowPreviewModal(true)}
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Mostra Certificato' : 'Show Certificate'}
                            </Button>
                          </div>
                        ) : (
                          <Badge className="bg-amber-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'IN ATTESA DI PAGAMENTO' : 'AWAITING PAYMENT'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 7: DOCUMENT REVIEW */}
                <div className={`relative pl-8 pb-8 border-l-2 ${project?.paymentStatus === 'paid' ? 'border-blue-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    project?.paymentStatus === 'paid' ? 'bg-blue-600 animate-pulse' : 'bg-slate-400'
                  }`}>
                    <Clock className="w-4 h-4 text-white" />
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    project?.paymentStatus === 'paid' 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          project?.paymentStatus === 'paid' ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 7: Revisione Documentazione' : 'Phase 7: Document Review Process'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          project?.paymentStatus === 'paid' ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Revisione preliminare Fagri Digital di tutti i documenti del progetto'
                            : 'Fagri Digital preliminary review of all project documents'}
                        </p>
                        {project?.paymentStatus === 'paid' ? (
                          <div className="space-y-2">
                            <Badge className="bg-blue-700 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'IN CORSO' : 'IN PROGRESS'}
                            </Badge>
                            <div className="bg-blue-100 border border-blue-200 p-3 rounded text-xs text-blue-900 space-y-1.5">
                              <p className="font-semibold">
                                {currentLanguage === 'it' ? 'Ti preghiamo di avere pazienza' : 'Please be patient'}
                              </p>
                              <p>
                                {currentLanguage === 'it' 
                                  ? 'A causa dell\'elevata domanda di servizi di certificazione CO2, sono previsti tempi di attesa.'
                                  : 'Due to high demand for CO2 certification services, waiting times are expected.'}
                              </p>
                              <p className="font-medium mt-2">
                                {currentLanguage === 'it' 
                                  ? 'Il tuo progetto è in lavorazione. Riceverai una notifica non appena la revisione preliminare sarà completata.'
                                  : 'Your project is being processed. You will receive a notification as soon as the preliminary review is completed.'}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <Badge className="bg-amber-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'DISPONIBILE DOPO IL PAGAMENTO' : 'AVAILABLE AFTER PAYMENT'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 8: FINAL CERTIFICATION */}
                <div className="relative pl-8">
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    project?.finalCertificateIssuedAt ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {project?.finalCertificateIssuedAt ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    project?.finalCertificateIssuedAt 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          project?.finalCertificateIssuedAt ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 8: Certificazione Finale' : 'Phase 8: Final Certification'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          project?.finalCertificateIssuedAt ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Certificazione finale da parte di Sole und Salute'
                            : 'Final certification by Sole and Salute'}
                        </p>
                        {project?.finalCertificateIssuedAt ? (
                          <div className="flex items-center gap-2 text-sm">
                            <Badge className="bg-emerald-600 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'CERTIFICATO' : 'CERTIFIED'}
                            </Badge>
                            <span className="text-blue-700">•</span>
                            <span className="text-xs text-blue-600 font-mono">
                              {formatLocalDate(project?.finalCertificateIssuedAt)}
                            </span>
                          </div>
                        ) : (
                          <Badge className="bg-amber-600 text-white font-mono text-xs">
                            {currentLanguage === 'it' ? 'DOPO REVISIONE DOCUMENTI' : 'AFTER DOCUMENT REVIEW'}
                          </Badge>
                        )}
                        
                        {/* Certification Button - only visible to certification staff */}
                        {canAccessCertification && (
                          <div className="mt-4 pt-3 border-t border-slate-200">
                            {project?.paymentStatus === 'paid' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="gap-2 border-blue-300 text-blue-700 hover:bg-blue-50"
                                onClick={() => {
                                  navigate(`/certification/${projectId}?type=renewable_energy`);
                                }}
                                data-testid="btn-certification-process"
                              >
                                <Award className="w-4 h-4" />
                                {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                              </Button>
                            ) : (
                              <div>
                                <button
                                  type="button"
                                  disabled
                                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium h-9 px-3 border-2 border-red-400 text-red-500 bg-white cursor-not-allowed"
                                  style={{ color: '#ef4444', borderColor: '#f87171' }}
                                  data-testid="btn-certification-process-locked"
                                >
                                  <Lock className="w-4 h-4" />
                                  {currentLanguage === 'it' ? 'Certificazione' : 'Certification'}
                                </button>
                                <p className="text-xs text-red-400 mt-1">
                                  {currentLanguage === 'it' 
                                    ? 'Disponibile dopo il pagamento' 
                                    : 'Available after payment'}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

              </CardContent>
            </Card>

            {/* Professional Footer */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  <span className="font-mono">Certification Process EUFD2025-001</span>
                </div>
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4" />
                  <span className="font-mono">ISO 14064-1:2018</span>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
        </div>
      </div>
      
      {/* Certificate Preview Modal */}
      <Dialog open={showPreviewModal} onOpenChange={setShowPreviewModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>
                {previewCertificate?.status === 'active' ? (
                  <div className="bg-gradient-to-br from-emerald-50 to-green-100 border-2 border-emerald-200 rounded-lg p-4 text-center">
                    <div className="text-lg font-bold text-emerald-800">
                      {currentLanguage === 'it' ? 'Certificato di Conformità' : 'Conformity Certificate'}
                    </div>
                    <div className="font-mono text-emerald-700 mt-2 text-sm font-semibold">
                      SYS-{previewCertificate.data?.blockchain?.hash?.substring(-8) || previewCertificate.data?.kyc?.certificateId?.split('-').slice(-1)[0] || Date.now().toString(16).substring(-6).toUpperCase()}
                    </div>
                  </div>
                ) : (
                  currentLanguage === 'it' ? 'Anteprima Certificato di Conformità' : 'Conformity Certificate Preview'
                )}
              </DialogTitle>
            </div>
          </DialogHeader>
          {previewCertificate && (
            <CleanCertificateView certificate={previewCertificate} currentLanguage={currentLanguage} />
          )}
        </DialogContent>
      </Dialog>

      {/* Contract Signature Modal */}
      <ContractSignatureModal
        isOpen={showSignatureModal}
        onClose={() => {
          setShowSignatureModal(false);
          setSigningContract(null);
          // Always refresh contracts when closing modal to ensure latest status
          refetchContracts();
          refetchValidation();
        }}
        contract={signingContract}
        companyId={companyId || ''}
        projectId={projectId}
        onSignComplete={handleSignComplete}
      />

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
                {project?.projectId}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          
          <div className="px-6 pb-2">
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                <span>{currentLanguage === 'it' ? 'Posizione:' : 'Location:'}</span>
                <span className="font-mono text-xs">
                  {project?.siteLatitude && project?.siteLongitude 
                    ? `${parseFloat(project.siteLatitude).toFixed(6)}°N, ${parseFloat(project.siteLongitude).toFixed(6)}°E`
                    : 'N/A'
                  }
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Zap className="w-4 h-4" />
                <span>{project?.powerKw} kW</span>
              </div>
            </div>
          </div>

          <div className="p-6 pt-4">
            {/* Interactive Map Container */}
            <div className="bg-gray-100 border-2 border-gray-200 rounded-lg overflow-hidden" style={{ height: '500px' }}>
              {project?.siteLatitude && project?.siteLongitude ? (
                <iframe
                  src={`https://maps.google.com/maps?q=${project.siteLatitude},${project.siteLongitude}&hl=${currentLanguage}&z=${satelliteModalType === 'close' ? '16' : '12'}&t=k&output=embed`}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={currentLanguage === 'it' ? 'Mappa Satellitare Interattiva' : 'Interactive Satellite Map'}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                  <div className="text-center">
                    <MapPin className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                    <p>{currentLanguage === 'it' ? 'Coordinate GPS non disponibili' : 'GPS coordinates not available'}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Map Controls - Clean Design */}
            <div className="mt-4 p-4 bg-gray-50 border border-gray-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Button
                    size="sm"
                    variant={satelliteModalType === 'close' ? 'default' : 'outline'}
                    onClick={() => setSatelliteModalType('close')}
                    className="text-xs px-4"
                  >
                    {currentLanguage === 'it' ? 'Vista Ravvicinata' : 'Close View'}
                  </Button>
                  <Button
                    size="sm"
                    variant={satelliteModalType === 'wide' ? 'default' : 'outline'}
                    onClick={() => setSatelliteModalType('wide')}
                    className="text-xs px-4"
                  >
                    {currentLanguage === 'it' ? 'Vista Panoramica' : 'Wide View'}
                  </Button>
                </div>
                <div className="text-xs text-gray-600">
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
      
    </Layout>
  );
}
