import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { 
  ArrowLeft, Calendar, MapPin, Leaf, FileText, Download, Upload, 
  Clock, CheckCircle, CheckCircle2, Database, Plus, Edit, Trash2,
  FileSpreadsheet, Save, X, Calculator, Globe, Award, Euro,
  AlertCircle, Info, Camera, HelpCircle, Lock,
  PenTool, Shield, Eye, FileSignature, Zap, BarChart3, AlertTriangle, TreeDeciduous
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Combobox, ComboboxOption } from '@/components/ui/combobox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { Layout } from '@/components/Layout';

const CERTIFICATION_ROLES = ['admin', 'certification_director', 'certification_manager', 'certification_inspector'];
import { ContractSignatureModal } from '@/components/ContractSignatureModal';
import { TreeDensityModal } from '@/components/TreeDensityModal';
import { ObjectUploader } from '@/components/ObjectUploader';
import type { UploadResult } from '@uppy/core';
import { Label } from '@/components/ui/label';
import type { CarbonFarmingProject, ProjectContract } from '@shared/schema';
import wheatFieldImagePath from '/wheat-field-hero.png';
import html2canvas from 'html2canvas';
import { TreeInputSection } from '@/components/TreeInputSection';
import { AddParcelsModal } from '@/components/AddParcelsModal';
import { InteractiveParcelMap } from '@/components/InteractiveParcelMap';
import CleanCertificateView from '@/components/CleanCertificateView';
import { ParcelDetailModal } from '@/components/ParcelDetailModal';
import { SimpleParcelImport } from '@/components/SimpleParcelImport';
import { PlantDensityEditDialog } from '@/components/PlantDensityEditDialog';
import { formatLocalDate } from '@/lib/utils';

// Helper: Format text like a normal letter (first letter uppercase, rest lowercase)
const formatAsProperCase = (text: string | null | undefined): string => {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
};

// ❌ REMOVED: GeocodeParcelsButton - replaced with Asset-level GPS system

// Project Documents Tab Component (EXACT COPY FROM RENEWABLE ENERGY)
function ProjectDocumentsTab({ projectId, project, currentLanguage }: { projectId: string; project?: any; currentLanguage: 'it' | 'en' }) {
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
    queryKey: [`/api/carbon-farming-projects/${project?.projectId || projectId}/documents`],
    enabled: !!projectId,
  });
  
  // Delete document mutation
  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const response = await fetch(`/api/carbon-farming-projects/${project?.projectId || projectId}/document/${documentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to delete document');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming-projects/${project?.projectId || projectId}/documents`] });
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
  
  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString(currentLanguage === 'it' ? 'it-IT' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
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
              onGetUploadParameters={async () => {
                const response = await fetch('/api/objects/upload', {
                  method: 'POST',
                  credentials: 'include',
                });
                if (!response.ok) throw new Error('Failed to get upload URL');
                const data = await response.json();
                return {
                  method: 'PUT' as const,
                  url: data.uploadURL,
                };
              }}
              onComplete={async (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
                if (result.successful && result.successful.length > 0) {
                  // Save each uploaded document to database
                  for (const file of result.successful) {
                    const uploadURL = (file as any).uploadURL;
                    const response = await fetch(`/api/carbon-farming-projects/${project?.projectId || projectId}/document`, {
                      method: 'POST',
                      credentials: 'include',
                      headers: {
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({
                        fileName: file.name,
                        filePath: uploadURL,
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
                  queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming-projects/${project?.projectId || projectId}/documents`] });
                  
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
                  {(() => {
                    const fileExt = doc.fileName.split('.').pop()?.toLowerCase();
                    const canPreview = ['pdf', 'jpg', 'jpeg', 'png', 'gif', 'svg', 'txt', 'csv'].includes(fileExt || '');
                    
                    if (canPreview) {
                      return (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            try {
                              if (!doc.filePath || doc.filePath.trim() === '') {
                                toast({
                                  title: currentLanguage === 'it' ? 'Errore' : 'Error',
                                  description: currentLanguage === 'it' 
                                    ? 'Percorso del documento non trovato.'
                                    : 'Document path not found.',
                                  variant: 'destructive'
                                });
                                return;
                              }

                              const viewUrl = doc.filePath.startsWith('/objects/') 
                                ? `${doc.filePath}?view=inline`
                                : doc.filePath;
                              
                              console.log('Opening document for preview:', { fileName: doc.fileName, viewUrl });
                              window.open(viewUrl, '_blank');
                              
                            } catch (error) {
                              console.error('Document view error:', error);
                              toast({
                                title: currentLanguage === 'it' ? 'Errore di Visualizzazione' : 'View Error',
                                description: currentLanguage === 'it' 
                                  ? 'Impossibile aprire il documento.'
                                  : 'Unable to open document.',
                                variant: 'destructive'
                              });
                            }
                          }}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                        </Button>
                      );
                    } else {
                      return (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            toast({
                              title: currentLanguage === 'it' ? 'Anteprima Non Disponibile' : 'Preview Not Available',
                              description: currentLanguage === 'it' 
                                ? `I file .${fileExt} non possono essere visualizzati nel browser. Usa il pulsante "Scarica".`
                                : `Files of type .${fileExt} cannot be previewed in browser. Use "Download" button.`,
                              variant: 'default'
                            });
                          }}
                        >
                          <Eye className="w-4 h-4 mr-1 opacity-50" />
                          {currentLanguage === 'it' ? 'Anteprima N/A' : 'Preview N/A'}
                        </Button>
                      );
                    }
                  })()}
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



// EUFD Catalog: Dual import until full migration complete
import { getCO2BaseRate, getCropLabel, isPerPlantCrop, getCO2RateAndUnit, DEFAULT_CROP_CATALOG } from '@shared/EUFD-FINAL-NOV-2025';
import { needsReview } from '@shared/eufd-catalog-resolver';
import { getStandardPlantDensity } from '@shared/standardPlantDensities';

// ✅ DEFENSIVE WRAPPER: Schützt vor undefined/null crop types  
function safeCO2BaseRate(cropType: string | undefined | null): number {
  if (!cropType || cropType === 'undefined' || cropType === 'null' || cropType === '-' || cropType.trim() === '') {
    console.warn(`⚠️ UNDEFINED/EMPTY CROP TYPE "${cropType}" detected, using 'frumento' fallback`);
    return getCO2BaseRate('frumento'); // Safe fallback
  }
  
  // ✅ SPECIAL HANDLING: Map alternative crop names to standard catalog + Semantic Mapping
  const cropMapping: Record<string, string> = {
    'frutteto': 'frutteto',
    'pesco': 'frutteto',  // Pfirsichbaum → frutteto
    'seminativo': 'frumento',     // 🗺️ Arable land → Wheat (most common grain)
    'seminativi': 'frumento',     // 🗺️ Plural form
    'terra arabile': 'frumento',  // 🗺️ Italian: arable land
    'terreno agricolo': 'frumento', // 🗺️ Italian: agricultural land
    'grano': 'frumento',
    'prato_naturale': 'prato_pascolo',  // Natural meadow → Pasture (closest EUFD match)
    'prato naturale': 'prato_pascolo'   // With space variant
  };
  
  const mappedCrop = cropMapping[cropType.toLowerCase()] || cropType;
  
  try {
    return getCO2BaseRate(mappedCrop);
  } catch (error) {
    console.warn(`⚠️ UNKNOWN CROP TYPE '${cropType}' → '${mappedCrop}', using 'frumento' fallback`);
    return getCO2BaseRate('frumento'); // Safe fallback
  }
}
import { useCropCatalogCompat } from '@/utils/cropCatalogCompat';


// ✅ SINGLE SOURCE OF TRUTH: Essential crops from shared catalog
function getEssentialCropsFromCatalog() {
  const essentialKeys = ['frumento', 'mais', 'orzo', 'oliveto', 'vigneto'];
  return essentialKeys.map(key => ({
    key,
    labels: { it: getCropLabel(key, 'it'), en: getCropLabel(key, 'en') },
    baseRateTons: getCO2BaseRate(key),
    unit: isPerPlantCrop(key) ? 'per_plant' : 'per_ha'
  }));
}

function convertCropsToComboboxOptions(
  crops: Array<{ key: string; labels: { it: string; en: string }; baseRateTons: number; unit: string }>,
  currentLanguage: 'it' | 'en'
): ComboboxOption[] {
  return crops.map(crop => {
    const category = crop.key.includes('vigneto') || crop.key.includes('oliveto') || crop.key.includes('nocciolo')
      ? 'Arboree'
      : crop.key.includes('prato') || crop.key.includes('bosco')
      ? 'Agroforestali'
      : 'Erbacee';
    
    const unit = crop.unit === 'per_plant' || crop.unit === 'plant' ? 'plant' : 'ha';
    const description = `${crop.baseRateTons} t CO₂/${unit} · ${category}`;
    
    return {
      value: crop.key,
      label: crop.labels[currentLanguage] || crop.labels.it,
      description,
      category
    };
  });
}

interface Parcel {
  id: string;
  foglio: string;
  particella: string;
  subalterno?: string;
  comune: string;
  provincia: string;
  superficie: number;
  cultivationType: string;
  contractType: 'ownership' | 'rent' | 'lease' | 'other';
  startDate: string;
  assetId?: string;
  notes?: string;
  annualCO2: number;
  // carbonCredits removed - no financial calculations per user requirements
  // GPS Coordinates for mapping functionality
  gpsLat?: number;
  gpsLon?: number;
  latitude?: number;
  longitude?: number;
}

export default function CarbonFarmingProjectDetails() {
  const params = useParams();
  // Support both route formats: /:id and /:projectId
  const projectId = params.id || params.projectId;
  // companyId kann aus URL kommen:
  // 1. Route parameter (bei /companies/:companyId/carbon-farming/:projectId)
  // 2. Query parameter (bei /carbon-farming/:projectId?companyId=xxx)
  // 3. Später aus dem Projekt geholt
  const urlSearchParams = new URLSearchParams(window.location.search);
  const companyIdFromUrl = params.companyId || urlSearchParams.get('companyId');
  const [, navigate] = useLocation();
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth(); // Authentication state for parcel-details query
  
  const canAccessCertification = CERTIFICATION_ROLES.includes(user?.role ?? '');
  
  // ✅ SURFACE AREA FORMATTER: Replace "000000" with proper locale-aware formatting
  const formatSurfaceArea = (value: number | string | null | undefined): string => {
    if (value == null || value === '' || value === '0' || Number(value) === 0) {
      return '—';
    }
    const numValue = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(numValue)) {
      return '—';
    }
    return new Intl.NumberFormat(currentLanguage === 'it' ? 'it-IT' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4
    }).format(numValue);
  };

  // Helper function for rendering signature status badges
  const renderSignatureBadges = (statusKey: string) => {
    const status = getSignatureStatus(statusKey as any);
    if (status.customerSigned || status.witnessSigned) {
      return (
        <>
          {status.customerSigned && (
            <Badge className="text-xs bg-blue-100 text-blue-700">
              ✓ {currentLanguage === 'it' ? 'Cliente' : 'Client'}
            </Badge>
          )}
          {status.witnessSigned && (
            <Badge className="text-xs bg-emerald-100 text-emerald-700">✓ Team</Badge>
          )}
        </>
      );
    }
    return (
      <Badge className="text-xs bg-amber-100 text-amber-700">
        {currentLanguage === 'it' ? 'Da firmare' : 'To sign'}
      </Badge>
    );
  };
  
  // ✅ MIKRO-SCHRITT 5: Crop Catalog API Integration
  const cropCatalog = useCropCatalogCompat();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [showParcelForm, setShowParcelForm] = useState(false);
  const [showAssetSelector, setShowAssetSelector] = useState(false);
  const [selectedContract, setSelectedContract] = useState<any>(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [editingParcel, setEditingParcel] = useState<Parcel | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedParcelForAudit, setSelectedParcelForAudit] = useState<any>(null);
  const [parcelModalActiveTab, setParcelModalActiveTab] = useState('details');
  const [isExportingPNG, setIsExportingPNG] = useState(false);
  const [isImportingExcel, setIsImportingExcel] = useState(false);
  const [duplicateAnalysis, setDuplicateAnalysis] = useState<any>(null);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const auditModalContentRef = useRef<HTMLDivElement>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showTreeDensityModal, setShowTreeDensityModal] = useState(false);
  const [showPlantDensityModal, setShowPlantDensityModal] = useState(false);
  const [plantDensityEditCrop, setPlantDensityEditCrop] = useState<string | null>(null);
  const [customDensity, setCustomDensity] = useState(400);
  const [spacingX, setSpacingX] = useState(5);
  const [spacingY, setSpacingY] = useState(5);
  const [useSpacing, setUseSpacing] = useState(false);
  const [isSavingDensity, setIsSavingDensity] = useState(false);
  const [showNewParcelModal, setShowNewParcelModal] = useState(false);
  const [selectedParcelForModal, setSelectedParcelForModal] = useState<any>(null);
  const [editingPlantDensityRow, setEditingPlantDensityRow] = useState<any>(null);
  
  // Delete confirmation dialog states
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [parcelToDelete, setParcelToDelete] = useState<string | null>(null);
  
  // Certificate preview modal states
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewCertificate, setPreviewCertificate] = useState<any>(null);
  
  // Blockchain certificate modal states
  const [showBlockchainModal, setShowBlockchainModal] = useState(false);
  const [showCertificatePreview, setShowCertificatePreview] = useState(false);
  
  // ❌ REMOVED: GPS Modal state variables - replaced with Asset-level GPS system
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailModalSection, setDetailModalSection] = useState<'safety' | 'fund' | 'all'>('all');
  const [cropFilter, setCropFilter] = useState<string | null>(null);
  const [pendingImportData, setPendingImportData] = useState<any>(null);
  const [showAddParcelsModal, setShowAddParcelsModal] = useState(false);
  
  // Interactive satellite map modal states (matching Renewable Energy)
  const [showSatelliteModal, setShowSatelliteModal] = useState(false);
  const [satelliteModalType, setSatelliteModalType] = useState<'close' | 'wide'>('close');
  
  const [treeCrops, setTreeCrops] = useState<any[]>([]);
  const [signatureModalData, setSignatureModalData] = useState<{
    isOpen: boolean;
    contractId: string;
    contractType: string;
    skipCustomerSignature?: boolean;
  }>({
    isOpen: false,
    contractId: '',
    contractType: '',
    skipCustomerSignature: false
  });
  const [formData, setFormData] = useState({
    foglio: '', particella: '', subalterno: '', comune: '', provincia: '',
    superficie: 0, cultivationType: 'frumento', notes: '', plantCount: 0,
    assetId: null as string | null
  });
  
  // Contract handling loading states
  const [isContractLoading, setIsContractLoading] = useState(false);
  



  // Load project data
  const { data: project, isLoading, isError, error } = useQuery<CarbonFarmingProject & { paymentStatus?: string }>({
    queryKey: [`/api/carbon-farming-projects/${projectId}`],
    retry: 1 // ✅ FIXED: Prevent infinite retries
  });

  // REMOVED: Eliminated duplicate contract query to fix 13-contract display issue
  
  // Get companyId from URL or project
  const companyId = companyIdFromUrl || project?.companyId;

  // Load company data for Timeline
  const companyQuery = useQuery({
    queryKey: [`/api/companies/${companyId}`],
    enabled: !!companyId
  });

  // Phase 1 validation (COPIED FROM RENEWABLE ENERGY)
  const { data: phase1Validation } = useQuery<{
    phase1Valid: boolean;
    signedContracts: number;
    totalPhase1Contracts: number;
    missingContracts?: { templateId: string; templateName: string }[];
  }>({
    queryKey: [`/api/carbon-farming-projects/${projectId}/validation`],
    enabled: !!projectId,
  });

  // 🚗 OLD PARCELS QUERY - DISABLED (SimpleParcelImport has its own query now)
  const { data: dbParcels = [], isLoading: parcelDataLoading, refetch: refetchParcels } = useQuery<any[]>({
    queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'],
    queryFn: async () => {
      const response = await fetch(`/api/carbon-farming-projects/${projectId}/parcels?t=${Date.now()}`, {
        credentials: 'include',
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) {
        console.error(`❌ Parcels API failed: ${response.status} ${response.statusText}`);
        throw new Error(`Failed to fetch parcels: ${response.statusText}`);
      }
      const parcels = await response.json();
      console.log(`✅ Loaded ${parcels.length} parcels for project ${projectId}`);
      return parcels;
    },
    enabled: false  // ✅ DISABLED: SimpleParcelImport component manages its own data now
  });

  // REMOVED REDUNDANT QUERY: Use parcels data as single source of truth for Excel info

  // Load company assets for asset selector
  const { data: companyAssets } = useQuery({
    queryKey: [`/api/companies/${companyId}/assets`],
    enabled: !!companyId
  });

  // Load mitigation assessment for Timeline status
  const { data: mitigationData } = useQuery({
    queryKey: [`/api/companies/${companyId}/mitigation-assessment`],
    enabled: !!companyId
  });

  // Load audit information for Excel imports
  const { data: auditInfo } = useQuery<{
    success: boolean;
    auditBatches: Array<{
      id: string;
      fileName: string;
      fileSize: number;
      uploadDate: string;
      digitalFingerprint: string;
      rowCount: number;
      parcelCount: number;
      status: string;
      hasErrors: boolean;
    }>;
  }>({
    queryKey: [`/api/carbon-farming-projects/${projectId}/audit-info`],
    enabled: !!projectId
  });

  // ✅ NEW: Load Import-Rows to calculate total surface area for Costs Tab
  const { data: importRowsData } = useQuery<{
    success: boolean;
    rows: Array<{
      id: string;
      surfaceHa: number;
      co2Absorption: number;
      cropKey: string;
      cropName: string;
      foglio: string;
      particella: string;
      comune: string;
      provincia: string;
      rowNumber: number;  // ✅ CRITICAL: Excel row number for audit traceability
      exclusionReason: string | null;  // ✅ CRITICAL: Shows if row is excluded (TARE, etc.)
      recognitionConfidence: number;  // ✅ Recognition confidence score
      plantCount?: number;  // ✅ Plant count for per-plant crops (optional)
    }>;
  }>({
    queryKey: [`/api/carbon-farming/import-rows/${projectId}`],
    enabled: !!projectId
  });
  
  // Extract rows array from response
  const importRows = importRowsData?.rows || [];

  // Extract terreni from company assets
  const availableTerreni = (companyAssets as any)?.terreni || [];
  
  // Initialize plant density values when modal opens - USE ACTUAL DATABASE VALUES!
  useEffect(() => {
    if (plantDensityEditCrop && showPlantDensityModal && importRows.length > 0) {
      // ✅ CALCULATE ACTUAL DENSITY from database (same logic as crop summary table)
      const cropsRows = importRows.filter(row => row.cropKey === plantDensityEditCrop);
      if (cropsRows.length > 0) {
        const totalPlants = cropsRows.reduce((sum, row) => sum + (Number(row.plantCount) || 0), 0);
        const totalSurface = cropsRows.reduce((sum, row) => sum + (Number(row.surfaceHa) || 0), 0);
        
        if (totalSurface > 0) {
          // Use ACTUAL density from database
          const actualDensity = Math.round(totalPlants / totalSurface);
          setCustomDensity(actualDensity);
        } else {
          // Fallback to standard if no surface data
          const standardDensity = getStandardPlantDensity(plantDensityEditCrop);
          if (standardDensity) {
            setCustomDensity(standardDensity.plantsPerHa);
          }
        }
      }
      
      // Always load standard spacing values (not calculated from density)
      const standardDensity = getStandardPlantDensity(plantDensityEditCrop);
      if (standardDensity) {
        setSpacingX(standardDensity.spacingX);
        setSpacingY(standardDensity.spacingY);
      }
      
      setUseSpacing(false);
    }
  }, [plantDensityEditCrop, showPlantDensityModal, importRows]);

  // ✅ CRITICAL: Extract transformation logic to reusable function
  // This ensures modal ALWAYS gets fresh data in same format
  const transformParcelForUI = (p: any) => {
    // ✅ CRITICAL FIX: Legacy pipe-separated notes format is DEPRECATED
    // Old format: notes = "comune|provincia|actualNotes"
    // New format: comune, provincia, notes are SEPARATE database fields
    const legacyNotes = (p.notes && p.notes.includes('|')) ? p.notes.split('|') : null;
    
    const co2Rate = safeCO2BaseRate(p.cropType);
    const annualCO2 = p.annualCO2Absorption || (p.surfaceHa * co2Rate); // EUFD2025-001 Standard
    
    // 🔍 DEBUG: Log raw parcel data to see what API sends
    console.log('🔍 [transformParcelForUI] Raw parcel data:', {
      id: p.id,
      foglio_direct: p.foglio,
      particella_direct: p.particella,
      subalterno_direct: p.subalterno,
      cadastral_obj: p.cadastral,
      cadastralReference: p.cadastralReference,
      fullObject: p
    });
    
    return {
      id: p.id.toString(),
      foglio: p.foglio || p.cadastral?.foglio || p.cadastralReference?.match(/F\.(\d+)/)?.[1] || '1',
      particella: p.particella || p.cadastral?.particella || p.parcelNumber?.toString() || p.cadastralReference?.match(/P\.(\d+)/)?.[1] || '1',
      subalterno: p.subalterno || p.cadastral?.subalterno || p.cadastralReference?.match(/S\.(\d+)/)?.[1] || '',
      // ✅ Use DB fields FIRST, fallback to legacy notes format only if needed
      comune: p.comune || p.cadastral?.comune || (legacyNotes?.[0]) || '',
      provincia: p.provincia || p.cadastral?.provincia || (legacyNotes?.[1]) || '',
      localita: p.localita || p.cadastral?.localita || '',
      superficie: Number(p.superficieCatastale || p.superficieUtile || p.surfaceHa) || 0, // Legacy alias
      // ✅ CRITICAL FIX: Modal needs BOTH cropType AND cultivationType fields!
      cropType: p.cropType || 'frumento',
      cultivationType: p.cropType || 'frumento',
      contractType: 'ownership' as const,
      startDate: p.plantingDate || new Date().toISOString().split('T')[0],
      assetId: p.assetId || null,
      googleMapsUrl: p.googleMapsUrl || '',
      // ✅ Use actual notes field, NOT legacy pipe-separated format
      notes: legacyNotes ? (legacyNotes[2] || '') : (p.notes || ''),
      annualCO2: Number(annualCO2) || 0,
      carbonCredits: Number(annualCO2) || 0,
      // ✅ PRESERVE ORIGINAL SURFACE FIELDS - Critical for hectare display (unit integrity)
      superficieCatastale: p.superficieCatastale,
      superficie_catastale: p.superficie_catastale,
      surfaceHa: p.surfaceHa,
      surface_ha: p.surface_ha,
      areaHa: p.areaHa
    };
  };

  useEffect(() => {
    if (dbParcels && dbParcels.length > 0) {
      // 🔍 DEBUG: Log first parcel to see what API sends
      console.log('🔍 [DEBUG] First parcel from API:', JSON.stringify(dbParcels[0], null, 2));
      
      const convertedParcels = dbParcels.map(transformParcelForUI);
      setParcels(convertedParcels);
    }
  }, [dbParcels]);

  // Save parcel mutation
  const saveParcelMutation = useMutation({
    mutationFn: async (parcelData: any) => {
      // ✅ FIX: Use correct backend endpoint /api/carbon-farming-parcels/:id
      const endpoint = parcelData.id 
        ? `/api/carbon-farming-parcels/${parcelData.id}`
        : `/api/carbon-farming-projects/${projectId}/parcels`;
      const method = parcelData.id ? 'PUT' : 'POST';
      return apiRequest(method, endpoint, parcelData);
    },
    // ✅ CRITICAL FIX: Use onSuccess for ONE targeted refetch, not triple invalidation!
    onSuccess: async () => {
      // Single refetch instead of 3x invalidateQueries to prevent multiple fetches
      await queryClient.refetchQueries({ 
        queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'],
        exact: true 
      });
      // Also refresh project totals separately
      await queryClient.refetchQueries({
        queryKey: [`/api/carbon-farming-projects/${projectId}`],
        exact: true
      });
    }
  });

  // Delete parcel mutation  
  const deleteParcelMutation = useMutation({
    mutationFn: async (parcelId: string) => {
      // ✅ FIX: Use correct backend endpoint /api/carbon-farming-parcels/:id
      return apiRequest('DELETE', `/api/carbon-farming-parcels/${parcelId}`);
    },
    onSuccess: () => {
      // ✅ COMPLETE CACHE INVALIDATION: Refresh ALL related data after deletion
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'] });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-farming-projects', projectId, 'parcel-details'] });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
      // ✅ Also invalidate any cost/certificate calculations
      queryClient.invalidateQueries({ queryKey: ['carbon-farming-projects', projectId] });
    }
  });

  const updatePlantDensityMutation = useMutation({
    mutationFn: async ({ rowId, data }: { rowId: string; data: any }) => {
      return apiRequest('PATCH', `/api/carbon-farming/rows/${rowId}/plant-density`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
      toast({
        title: currentLanguage === 'it' ? 'Successo' : 'Success',
        description: currentLanguage === 'it' ? 'Densità piante aggiornata' : 'Plant density updated'
      });
    },
    onError: (error) => {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: error instanceof Error ? error.message : 'Update failed',
        variant: 'destructive'
      });
    }
  });

  // ✅ FIXED: Calculate totals from Import-Rows (not from project fields which are outdated!)
  const totals = useMemo(() => {
    // If we have import rows, calculate from them (most accurate source)
    if (importRows && importRows.length > 0) {
      const totalSurface = importRows.reduce((sum, row) => sum + (row.surfaceHa || 0), 0);
      const totalCO2 = importRows.reduce((sum, row) => sum + (row.co2Absorption || 0), 0);
      
      return {
        totalSurface,
        totalUsableSurface: totalSurface,
        totalCO2,
        totalCredits: Math.round(totalCO2)
      };
    }
    
    // Fallback to project fields if no import rows (backward compatibility)
    return {
      totalSurface: parseFloat(project?.totalSurfaceHa || '0'),
      totalUsableSurface: parseFloat(project?.totalSurfaceHa || '0'),
      totalCO2: parseFloat(project?.annualCO2Absorption || '0'),
      totalCredits: Math.round(parseFloat(project?.annualCO2Absorption || '0'))
    };
  }, [importRows, project]);

  // Translations
  const t = {
    backToProjects: currentLanguage === 'it' ? 'Torna ai progetti' : 'Back to projects',
    projectInformation: currentLanguage === 'it' ? 'Informazioni Progetto' : 'Project Information',
    projectStatus: currentLanguage === 'it' ? 'Stato Progetto' : 'Project Status',
    cultivationType: currentLanguage === 'it' ? 'Tipo di Coltura' : 'Cultivation Type',
    duration: currentLanguage === 'it' ? 'Durata' : 'Duration',
    years: currentLanguage === 'it' ? 'anni' : 'years',
    location: currentLanguage === 'it' ? 'Località' : 'Location',
    description: currentLanguage === 'it' ? 'Descrizione' : 'Description',
    created: currentLanguage === 'it' ? 'Creato' : 'Created',
    lastModified: currentLanguage === 'it' ? 'Modificato' : 'Last Modified',
    documentsPending: currentLanguage === 'it' ? 'Documenti in attesa' : 'Documents pending',
    certificationPending: currentLanguage === 'it' ? 'Certificazione in attesa' : 'Certification pending',
    projectCreated: currentLanguage === 'it' ? 'Progetto creato' : 'Project created',
    parcelsRegistered: currentLanguage === 'it' ? 'Parcelle Registrate' : 'Registered Parcels',
    noParcelYet: currentLanguage === 'it' ? 'Nessuna Particella registrata' : 'No parcels registered yet',
    addParcel: currentLanguage === 'it' ? 'Aggiungi Parcella' : 'Add Parcel',
    editParcel: currentLanguage === 'it' ? 'Modifica Parcella' : 'Edit Parcel',
    deleteSuccess: currentLanguage === 'it' ? 'Parcella eliminata' : 'Parcel deleted',
    saveSuccess: currentLanguage === 'it' ? 'Parcella salvata' : 'Parcel saved',
    importSuccess: currentLanguage === 'it' ? 'Import completato' : 'Import completed',
    foglio: currentLanguage === 'it' ? 'Foglio' : 'Sheet',
    particella: currentLanguage === 'it' ? 'Particella' : 'Parcel',
    subalterno: currentLanguage === 'it' ? 'Subalterno' : 'Subordinate',
    comune: currentLanguage === 'it' ? 'Comune' : 'Municipality',
    provincia: currentLanguage === 'it' ? 'Provincia' : 'Province',
    superficie: currentLanguage === 'it' ? 'Superficie' : 'Surface',
    cropType: currentLanguage === 'it' ? 'Coltura' : 'Crop Type',
    co2PerYear: currentLanguage === 'it' ? 'CO₂/anno' : 'CO₂/year',
    creditsPerYear: currentLanguage === 'it' ? 'Crediti/anno' : 'Credits/year',
    selectCropType: currentLanguage === 'it' ? 'Seleziona coltura' : 'Select crop type',
    notes: currentLanguage === 'it' ? 'Note' : 'Notes',
    herbaceous: currentLanguage === 'it' ? 'Erbacee' : 'Herbaceous',
    arboreal: currentLanguage === 'it' ? 'Arboree' : 'Arboreal',
    agroforestry: currentLanguage === 'it' ? 'Agroforestali' : 'Agroforestry',
    documentsAvailable: currentLanguage === 'it' ? 'Documenti disponibili su richiesta per audit di terze parti EUFD2025-001' : 'Documents available on request for third-party audit per EUFD2025-001',
    contractsRental: currentLanguage === 'it' ? 'Contratti di proprietà/affitto' : 'Property/rental contracts',
    seedsCertificates: currentLanguage === 'it' ? 'Certificati sementi/piante' : 'Seeds/plants certificates',
    recentPhotos: currentLanguage === 'it' ? 'Foto recenti (ultimi 3 mesi)' : 'Recent photos (last 3 months)',
    cadastralDocs: currentLanguage === 'it' ? 'Documenti catastali' : 'Cadastral documents',
    pending: currentLanguage === 'it' ? 'In attesa' : 'Pending',
    uploadDocument: currentLanguage === 'it' ? 'Carica' : 'Upload',
    onRequest: currentLanguage === 'it' ? 'Su richiesta' : 'On request',
    automaticCalculation: currentLanguage === 'it' ? 'Calcolo Automatico' : 'Automatic Calculation',
    totalArea: currentLanguage === 'it' ? 'Superficie Totale' : 'Total Area',
    annualProduction: currentLanguage === 'it' ? 'Produzione annuale' : 'Annual production',
    totalProduction: currentLanguage === 'it' ? 'Produzione totale' : 'Total production',
    co2Avoided: currentLanguage === 'it' ? 'CO₂ evitata/anno' : 'CO₂ avoided per year',
    totalCO2Avoided: currentLanguage === 'it' ? 'CO₂ evitata totale' : 'Total CO₂ avoided',
    certifiableAmount: currentLanguage === 'it' ? 'Totale certificabile' : 'Certifiable CO₂ Amount',
    certificationCosts: currentLanguage === 'it' ? 'Costi di certificazione (Oneri Istruttori)' : 'Certification Costs',
    costsCalculated: currentLanguage === 'it' ? 'Costi calcolati automaticamente secondo EUFD2025-001 basati sulla superficie totale' : 'Costs automatically calculated according to EUFD2025-001 based on total area',
    baseFee: currentLanguage === 'it' ? 'Tariffa base' : 'Base fee',
    perHectare: currentLanguage === 'it' ? 'per ettaro' : 'per hectare',
    subtotal: currentLanguage === 'it' ? 'Subtotale' : 'Subtotal',
    vat: currentLanguage === 'it' ? 'IVA (22%)' : 'VAT (22%)',
    total: currentLanguage === 'it' ? 'Totale' : 'Total',
    paymentManagement: currentLanguage === 'it' ? 'Gestione Pagamenti' : 'Payment Management',
    blockchainDigitalGift: currentLanguage === 'it' ? 'Blockchain & Digital ID' : 'Blockchain & Digital ID',
    blockchainDesc: currentLanguage === 'it' ? 'Blockchain setup per trasparenza delle transazioni' : 'Blockchain setup for transaction transparency',
    digitalIdDesc: currentLanguage === 'it' ? 'ID digitale univoco per tracciabilità certificati' : 'Unique digital ID for certificate traceability',
    monthlyUsage: currentLanguage === 'it' ? 'Utilizzo mensile' : 'Monthly usage',
    fagriGift: currentLanguage === 'it' ? '🎁 FAGRI DIGITAL GIFT' : '🎁 FAGRI DIGITAL GIFT',
    fagriGiftDesc: currentLanguage === 'it' ? 'Blockchain setup coperto per i nuovi clienti' : 'Blockchain setup covered for new clients',
    separateBilling: currentLanguage === 'it' ? 'Fatturazione Separata' : 'Separate Billing',
    separateBillingDesc: currentLanguage === 'it' ? 'I costi di certificazione del progetto sono fatturati separatamente dai costi di configurazione dell\'azienda.' : 'Project certification costs are billed separately from company setup costs.',
    certificatesIssued: currentLanguage === 'it' ? 'Certificati emessi dopo il completamento con successo di EUFD2025-001 e monitoraggio' : 'Certificates issued after successful EUFD2025-001 verification and monitoring',
    importExcel: currentLanguage === 'it' ? 'Import Excel Massivo' : 'Bulk Excel Import',
    downloadTemplate: currentLanguage === 'it' ? 'Scarica Parcelle' : 'Download Parcels',
    uploadExcel: currentLanguage === 'it' ? 'Carica Excel' : 'Upload Excel',
    howItWorks: currentLanguage === 'it' ? 'Come funziona:' : 'How it works:',
    step1: currentLanguage === 'it' ? 'Scarica il template Excel' : 'Download the Excel template',
    step2: currentLanguage === 'it' ? 'Compila i dati delle Particelle' : 'Fill in parcel data',
    step3: currentLanguage === 'it' ? 'Carica il file compilato' : 'Upload the completed file',
    step4: currentLanguage === 'it' ? 'CO₂ calcolato automaticamente' : 'CO₂ calculated automatically',
    projectTimeline: currentLanguage === 'it' ? 'Timeline Progetto' : 'Project Timeline',
    documentUpload: currentLanguage === 'it' ? 'Caricamento documenti' : 'Document upload',
    inProgress: currentLanguage === 'it' ? 'In corso' : 'In progress',
    technicalReview: currentLanguage === 'it' ? 'Revisione tecnica' : 'Technical review',
    nextStep: currentLanguage === 'it' ? 'Prossimo passo' : 'Next step',
    approvalCertification: currentLanguage === 'it' ? 'Approvazione e certificazione' : 'Approval and certification',
    future: currentLanguage === 'it' ? 'Futuro' : 'Future'
  };

  const handleAddParcel = () => {
    setEditingParcel(null);
    setFormData({
      foglio: '', particella: '', subalterno: '', comune: '', provincia: '',
      superficie: 0, cultivationType: 'frumento', notes: '', plantCount: 0,
      assetId: null
    });
    setShowParcelForm(true);
  };

  const handleEditParcel = (parcel: Parcel) => {
    setEditingParcel(parcel);
    setFormData({
      foglio: parcel.foglio, particella: parcel.particella, subalterno: parcel.subalterno || '',
      comune: parcel.comune, provincia: parcel.provincia, superficie: parseFloat((parcel as any).surfaceHa || parcel.superficie?.toString() || '0'),
      cultivationType: parcel.cultivationType, notes: parcel.notes || '', plantCount: 0,
      assetId: parcel.assetId || null
    });
    setShowParcelForm(true);
  };

  // Automatic geocoding function
  const fetchGpsCoordinates = async (comune: string, provincia: string) => {
    if (!comune || !provincia) return;
    
    try {
      const response = await fetch('/api/geocode-parcel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comune, provincia })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.latitude && data.longitude) {
          // Note: GPS coordinates now come from referenced asset
          setFormData(prev => prev);
          toast({
            title: currentLanguage === 'it' ? '📍 GPS Trovato' : '📍 GPS Found',
            description: `${comune}, ${provincia}`,
            duration: 2000
          });
        }
      }
    } catch (error) {
      console.log('Geocoding attempt failed silently:', error);
    }
  };

  const handleSaveParcel = async () => {
    try {
      // ✅ TREE-SPECIFIC VALIDATION: Validate plant count for tree crops
      if (isPerPlantCrop(formData.cultivationType)) {
        if (!formData.plantCount || formData.plantCount <= 0) {
          toast({ 
            title: "❌ " + (currentLanguage === 'it' ? "Errore Validazione" : "Validation Error"),
            description: currentLanguage === 'it' 
              ? "Il numero di piante è obbligatorio per le colture arboree" 
              : "Plant count is required for tree crops",
            variant: "destructive" 
          });
          return;
        }
        
        // Additional validation: reasonable plant count limits
        if (formData.plantCount > 10000) {
          toast({ 
            title: "❌ " + (currentLanguage === 'it' ? "Errore Validazione" : "Validation Error"),
            description: currentLanguage === 'it' 
              ? "Il numero di piante sembra troppo alto (max 10.000)" 
              : "Plant count seems too high (max 10,000)",
            variant: "destructive" 
          });
          return;
        }
      }

      // ✅ SURFACE VALIDATION: Basic surface validation for all crops
      if (!formData.superficie || formData.superficie <= 0) {
        toast({ 
          title: "❌ " + (currentLanguage === 'it' ? "Errore Validazione" : "Validation Error"),
          description: currentLanguage === 'it' 
            ? "La superficie deve essere maggiore di 0" 
            : "Surface area must be greater than 0",
          variant: "destructive" 
        });
        return;
      }

      const co2Rate = safeCO2BaseRate(formData.cultivationType);
      
      // ✅ CO2 CALCULATION: Enhanced calculation logic for both crop types
      let annualCO2;
      if (isPerPlantCrop(formData.cultivationType)) {
        // For tree crops: Number of plants × CO2 per plant (in tonnes)
        annualCO2 = (formData.plantCount || 0) * co2Rate;
        console.log(`🌳 Tree crop CO2 calculation: ${formData.plantCount} plants × ${co2Rate} t/plant = ${annualCO2} t/year`);
      } else {
        // For hectare crops: Hectares × CO2 per hectare
        annualCO2 = formData.superficie * co2Rate;
        console.log(`🌾 Hectare crop CO2 calculation: ${formData.superficie} ha × ${co2Rate} t/ha = ${annualCO2} t/year`);
      }

      // ✅ EXTENDED PAYLOAD: Include plantCount as separate field + enhanced data
      const parcelData = {
        // ✅ CRITICAL FIX: Send cadastral fields as SEPARATE properties for database schema
        foglio: formData.foglio,
        particella: formData.particella,
        subalterno: formData.subalterno || undefined,
        comune: formData.comune,
        provincia: formData.provincia || undefined,
        // Legacy cadastral reference for backwards compatibility
        parcelNumber: formData.particella,
        cadastralReference: `F.${formData.foglio} P.${formData.particella}${formData.subalterno ? ' S.' + formData.subalterno : ''}`,
        cropType: formData.cultivationType,
        surfaceHa: formData.superficie,
        annualCO2Absorption: annualCO2,
        // ✅ TREE-SPECIFIC DATA: Add plantCount as separate field for tree crops
        plantCount: isPerPlantCrop(formData.cultivationType) ? formData.plantCount : null,
        // ✅ ENHANCED NOTES: Clean notes without duplication (comune/provincia now separate)
        notes: formData.notes || undefined,
        // ✅ ASSET REFERENCE: Link to asset instead of storing GPS directly
        assetId: formData.assetId,
        plantingDate: new Date().toISOString().split('T')[0],
        // ✅ CALCULATION METADATA: Store calculation type for transparency
        calculationType: isPerPlantCrop(formData.cultivationType) ? 'per_plant' : 'per_hectare',
        // ✅ CO2 RATE TRACKING: Store the rate used for calculations
        co2AbsorptionRate: co2Rate
      };

      console.log('💾 Saving parcel data:', parcelData);
      
      await saveParcelMutation.mutateAsync(parcelData);
      
      // ✅ SUCCESS FEEDBACK: Enhanced success message with calculation info
      const successMessage = isPerPlantCrop(formData.cultivationType) 
        ? `${formData.plantCount} ${currentLanguage === 'it' ? 'piante' : 'plants'} - ${annualCO2.toFixed(2)} t CO₂/anno`
        : `${formData.superficie} ha - ${annualCO2.toFixed(2)} t CO₂/anno`;
      
      toast({ 
        title: "✅ " + t.saveSuccess,
        description: successMessage,
        duration: 3000
      });
      
      setShowParcelForm(false);
      setEditingParcel(null);
      
      // ✅ FORM RESET: Reset plantCount for next entry
      setFormData(prev => ({
        ...prev,
        plantCount: 0
      }));
      
    } catch (error) {
      console.error('❌ Error saving parcel:', error);
      
      // ✅ ENHANCED ERROR HANDLING: Tree-specific error messages
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const isTreeCrop = isPerPlantCrop(formData.cultivationType);
      
      toast({ 
        title: "❌ " + (currentLanguage === 'it' ? "Errore Salvataggio" : "Save Error"),
        description: isTreeCrop && errorMessage.includes('plantCount') 
          ? (currentLanguage === 'it' 
              ? "Errore nel salvare i dati delle piante. Verifica il numero di piante." 
              : "Error saving plant data. Please verify plant count.")
          : (currentLanguage === 'it' 
              ? "Impossibile salvare la Particella. Riprova." 
              : "Unable to save parcel. Please try again."),
        variant: "destructive" 
      });
    }
  };

  const handleDeleteParcel = (id: string) => {
    // ✅ SAFETY: Open confirmation dialog instead of browser alert
    setParcelToDelete(id);
    setShowDeleteDialog(true);
  };

  const confirmDeleteParcel = async () => {
    if (!parcelToDelete) return;

    try {
      await deleteParcelMutation.mutateAsync(parcelToDelete);
      toast({ title: "🗑️ " + t.deleteSuccess });
      setShowDeleteDialog(false);
      setParcelToDelete(null);
    } catch (error) {
      toast({ title: "❌ " + (currentLanguage === 'it' ? "Errore" : "Error"), variant: "destructive" });
    }
  };

  // PNG Export function for audit evidence
  const handleExportAsPNG = async () => {
    if (!auditModalContentRef.current) return;
    
    setIsExportingPNG(true);
    
    // Show loading toast immediately
    toast({
      title: currentLanguage === 'it' ? "Creazione PNG iniziata" : "PNG Creation Started",
      description: currentLanguage === 'it' ? 
        "Sto processando l'immagine ad alta qualità..." : 
        "Processing high-quality image...",
    });
    
    try {
      // Add small delay to show the animation
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Capture the modal content as canvas
      const canvas = await html2canvas(auditModalContentRef.current, {
        scale: 2, // Higher quality
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true
      });
      
      // Add another small delay for better UX
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Convert to blob and download
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
          const filename = `Audit_Parcella_F${selectedParcelForAudit.parcel.foglio}_P${selectedParcelForAudit.parcel.particella}_${timestamp}.png`;
          
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          
          toast({
            title: currentLanguage === 'it' ? "Export completato con successo" : "Export completed successfully",
            description: currentLanguage === 'it' ? 
              `File salvato: ${filename}` : 
              `File saved: ${filename}`,
          });
        }
      }, 'image/png');
    } catch (error) {
      console.error('Error exporting PNG:', error);
      toast({
        title: currentLanguage === 'it' ? "Errore export" : "Export error",
        description: currentLanguage === 'it' ? 
          "Impossibile esportare l'immagine. Riprova." : 
          "Unable to export image. Please try again.",
        variant: "destructive",
      });
    } finally {
      // Add final delay to show success state
      setTimeout(() => {
        setIsExportingPNG(false);
      }, 800);
    }
  };

  const handleDuplicateForceImport = async () => {
    if (!duplicateAnalysis) return;
    
    setIsImportingExcel(true);
    try {
      const formData = duplicateAnalysis.formData;
      formData.append('forceDuplicateSkip', 'true');
      
      const response = await fetch('/api/import-excel', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const retryError = await response.json();
        throw new Error(retryError.details?.join(', ') || retryError.error || 'Failed to upload file');
      }
      
      const result = await response.json();
      
      toast({
        title: "✅ " + (currentLanguage === 'it' ? 'Import Parziale Completato' : 'Partial Import Completed'),
        description: currentLanguage === 'it' 
          ? `${result.newParcels || 0} nuove Particelle importate. ${duplicateAnalysis.duplicates.length} duplicati saltati.`
          : `${result.newParcels || 0} new parcels imported. ${duplicateAnalysis.duplicates.length} duplicates skipped.`,
      });
      
      await queryClient.invalidateQueries({ 
        queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'] 
      });
      await queryClient.invalidateQueries({ 
        queryKey: ['/api/carbon-farming-projects', projectId, 'parcel-details'] 
      });
      
      setShowDuplicateDialog(false);
      setDuplicateAnalysis(null);
      fileInputRef.current!.value = '';
      
    } catch (error) {
      toast({
        title: "❌ " + (currentLanguage === 'it' ? 'Errore Import' : 'Import Error'),
        description: error instanceof Error ? error.message : 'Import failed',
        variant: "destructive"
      });
    } finally {
      setIsImportingExcel(false);
    }
  };

  const handleDuplicateCancel = () => {
    setShowDuplicateDialog(false);
    setDuplicateAnalysis(null);
    setIsImportingExcel(false);
    fileInputRef.current!.value = '';
    
    toast({
      title: "❌ " + (currentLanguage === 'it' ? 'Import Annullato' : 'Import Cancelled'),
      description: currentLanguage === 'it' ? 'Import annullato per evitare duplicati.' : 'Import cancelled to avoid duplicates.',
      variant: "destructive"
    });
  };

  const handleTreeDensitySubmit = async (densities: Record<string, number>) => {
    try {
      setShowTreeDensityModal(false);
      
      if (!pendingImportData) {
        throw new Error('No pending import data');
      }
      
      // Update parcels with tree density and recalculate CO2
      const updatedParcels = pendingImportData.parcels.map((p: any) => {
        const parcelId = p.id || `${p.foglio}-${p.particella}`;
        const density = densities[parcelId];
        
        if (density) {
          // Tree-based crop with density provided
          const CO2_PER_TREE: Record<string, number> = {
            OLIVETO: 0.02,    // 20 kg = 0.02 t per tree
            FRUTTETO: 0.05,   // 50 kg per tree
            VIGNETO: 0.015,   // 15 kg per vine
            NOCCIOLO: 0.02,   // 20 kg per tree
            AGRUMETO: 0.03,   // 30 kg per tree
            MANDORLETO: 0.025, // 25 kg per tree
            CACAO: 0.03       // 30 kg per tree
          };
          
          const cropType = p.cropType?.toUpperCase();
          const co2PerTree = Object.entries(CO2_PER_TREE).find(([key]) => 
            cropType?.includes(key)
          )?.[1] || 0.02;
          
          const totalTrees = density * (p.surfaceHa || p.superficie);
          const annualCO2 = totalTrees * co2PerTree; // EUFD2025-001 Standard - NO REDUCTIONS
          
          return {
            ...p,
            treeDensity: density,
            totalTrees,
            annualCO2Absorption: annualCO2,
            co2Calculation: `${density} alberi/ha × ${p.surfaceHa || p.superficie} ha × ${co2PerTree} t/albero = ${annualCO2.toFixed(2)} t CO₂/anno`
          };
        }
        
        return p;
      });
      
      // Update parcels in database with tree density
      for (const parcel of updatedParcels) {
        if (parcel.treeDensity) {
          await apiRequest('PUT', `/api/carbon-farming-projects/${projectId}/parcels/${parcel.id}/tree-density`, {
            treeDensity: parcel.treeDensity,
            annualCO2: parcel.annualCO2Absorption
          });
        }
      }
      
      // Refresh data
      await queryClient.invalidateQueries({ 
        queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'] 
      });
      await queryClient.invalidateQueries({ 
        queryKey: ['/api/carbon-farming-projects', projectId, 'parcel-details'] 
      });
      // ✅ CRITICAL FIX: Invalidate project to refresh totalSurfaceHa
      await queryClient.invalidateQueries({ 
        queryKey: [`/api/carbon-farming-projects/${projectId}`] 
      });
      
      toast({
        title: "✅ " + (currentLanguage === 'it' ? 'Calcolo CO₂ Completato' : 'CO₂ Calculation Complete'),
        description: currentLanguage === 'it' 
          ? `Densità impianto applicata e CO₂ ricalcolato per ${Object.keys(densities).length} Particelle`
          : `Tree density applied and CO₂ recalculated for ${Object.keys(densities).length} parcels`,
      });
      
      // Clear pending data
      setPendingImportData(null);
      setTreeCrops([]);
      fileInputRef.current!.value = '';
      
    } catch (error) {
      console.error('Error applying tree density:', error);
      toast({
        title: "❌ " + (currentLanguage === 'it' ? 'Errore' : 'Error'),
        description: error instanceof Error ? error.message : 'Failed to apply tree density',
        variant: "destructive"
      });
    }
  };

  const handleExcelImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImportingExcel(true);
    try {
      const formData = new FormData();
      formData.append('excel', file);
      
      // Ensure we have a valid company ID
      if (!companyId) {
        toast({ 
          title: "❌ Error", 
          description: currentLanguage === 'it' ? "ID azienda mancante" : "Company ID missing",
          variant: "destructive" 
        });
        return;
      }
      
      formData.append('companyId', companyId);
      formData.append('projectId', projectId || ''); // Pass project ID for direct import

      const response = await fetch('/api/import-excel', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        
        // Handle duplicate detection with professional forensic dialog
        if (error.error === 'DUPLICATES_DETECTED') {
          setDuplicateAnalysis({...error, formData});
          setShowDuplicateDialog(true);
          setIsImportingExcel(false);
          return;
        }
        
        throw new Error(error.details?.join(', ') || error.error || 'Failed to upload file');
      }

      const result = await response.json();
      
      if (result.success) {
        // Check if there are tree crops that need density input
        const TREE_BASED_CROPS = ['OLIVETO', 'FRUTTETO', 'VIGNETO', 'NOCCIOLO', 'AGRUMETO', 'MANDORLETO', 'CACAO'];
        const treeCropsFound = result.parcels?.filter((p: any) => {
          const cropType = p.cropType?.toUpperCase();
          return TREE_BASED_CROPS.some(tc => cropType?.includes(tc));
        });
        
        if (treeCropsFound && treeCropsFound.length > 0) {
          // Store data and open tree density modal
          setPendingImportData(result);
          setTreeCrops(treeCropsFound.map((p: any) => ({
            parcelId: p.id || `${p.foglio}-${p.particella}`,
            cropType: p.cropType?.toUpperCase(),
            area: p.surfaceHa || p.superficie
          })));
          setShowTreeDensityModal(true);
          setIsImportingExcel(false);
          
          toast({
            title: "🌳 " + (currentLanguage === 'it' ? 'Densità Impianto Richiesta' : 'Tree Density Required'),
            description: currentLanguage === 'it' 
              ? `${treeCropsFound.length} Particelle con colture arboree richiedono la densità di impianto`
              : `${treeCropsFound.length} parcels with tree crops require planting density`,
          });
          return; // Don't complete import yet
        }
        
        // No tree crops, complete import normally
        await queryClient.invalidateQueries({ 
          queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'] 
        });
        await queryClient.invalidateQueries({ 
          queryKey: ['/api/carbon-farming-projects', projectId, 'parcel-details'] 
        });
        // ✅ CRITICAL FIX: Invalidate project to refresh totalSurfaceHa
        await queryClient.invalidateQueries({ 
          queryKey: [`/api/carbon-farming-projects/${projectId}`] 
        });
        
        toast({
          title: "✅ " + (currentLanguage === 'it' ? 'Importazione completata' : 'Import completed'),
          description: `${result.parcels?.length || 0} ${currentLanguage === 'it' ? 'Particelle importate con successo' : 'parcels imported successfully'}`,
        });
        
        // Show metadata if available
        if (result.metadata?.cuaa || result.metadata?.denominazione) {
          console.log('Excel metadata:', result.metadata);
        }
      } else {
        throw new Error(result.error || 'Import failed');
      }

      fileInputRef.current!.value = '';
    } catch (error) {
      console.error('Excel import error:', error);
      toast({ 
        title: "❌ " + (currentLanguage === 'it' ? "Errore import" : "Import error"), 
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: "destructive" 
      });
      fileInputRef.current!.value = '';
    } finally {
      setIsImportingExcel(false);
    }
  };

  const handleExcelExport = async () => {
    try {
      const response = await fetch(`/api/carbon-farming-projects/${projectId}/export-parcels`, {
        method: 'GET',
      });
      
      if (!response.ok) {
        throw new Error('Failed to export parcels');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Particelle_${project?.projectName?.replace(/[^a-zA-Z0-9]/g, '_') || 'progetto'}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      toast({
        title: "📥 " + (currentLanguage === 'it' ? 'Parcelle scaricate' : 'Parcels downloaded'),
        description: currentLanguage === 'it' ? `${parcels?.length || 82} Particelle esportate con successo in Excel` : `${parcels?.length || 82} parcels exported successfully to Excel`,
      });
    } catch (error) {
      console.error('Error downloading template:', error);
      toast({
        title: "❌ " + (currentLanguage === 'it' ? 'Errore' : 'Error'),
        description: currentLanguage === 'it' ? 'Impossibile scaricare il template' : 'Could not download template',
        variant: 'destructive',
      });
    }
  };

  // EUFD2025-001 Certification costs calculation - Real tariff from official document
  const calculateCertificationCosts = (totalHectares: number) => {
    // EUFD2025-001 certification rates from the official tariff table
    let costPerHectare = 10.00; // Default rate for smallest projects
    
    if (totalHectares <= 1000) {
      costPerHectare = 10.00; // €10,00/ha oltre iva al 22% - fino a 1.000 ettari
    } else if (totalHectares <= 10000) {
      costPerHectare = 5.00; // €5,00/ha oltre iva al 22% - da 1.001 a 10.000 ettari
    } else if (totalHectares <= 100000) {
      costPerHectare = 2.50; // €2,50/ha oltre iva al 22% - da 10.001 a 100.000 ettari
    } else if (totalHectares <= 1000000) {
      costPerHectare = 0.50; // €0,50/ha oltre iva al 22% - da 100.001 a 1.000.000 di ettari
    } else {
      costPerHectare = 0.25; // €0,25/ha oltre iva al 22% - oltre 1.000.000 di ettari
    }

    const netAmount = totalHectares * costPerHectare;
    const vatAmount = netAmount * 0.22; // 22% VAT as per tariff
    const totalAmount = netAmount + vatAmount;
    
    return { netAmount, vatAmount, totalAmount, costPerHectare };
  };

  const certificationCosts = calculateCertificationCosts(totals.totalSurface);

  // Contracts query
  const contractsQuery = useQuery({
    queryKey: [`/api/projects/${projectId}/contracts`],
    enabled: !!projectId,
  });

  // Get contract by type helper with Carbon Farming mappings
  const getContractByType = (contractType: string) => {
    if (!contractsQuery.data || !Array.isArray(contractsQuery.data)) return null;
    
    // Carbon Farming mapping including all 11 documents
    const typeMapping: { [key: string]: string } = {
      'cf-dichiarazione-1': 'dichiarazione_durata_progetto',
      'cf-dichiarazione-2': 'dichiarazione_standards',
      'cf-dichiarazione-3': 'dichiarazione_visite_odc',
      'cf-dichiarazione-4': 'dichiarazione_costi_odc',
      'cf-dichiarazione-5': 'dichiarazione_oneri_fagri',
      'cf-dichiarazione-6': 'dichiarazione_versamento_costi_odc',
      'cf-dichiarazione-7': 'dichiarazione_versamento_oneri',
      'cf-dichiarazione-8': 'dichiarazione_titolarita_terreni',
      'cf-richiesta-1': 'richiesta_conformita_fagri',
      'cf-richiesta-2': 'richiesta_carbon_credits_odc',
      'cf-richiesta-3': 'richiesta_pubblicazione_registro',
      'cf-mandato': 'contratto_mandato_incasso'
    };
    
    const backendType = typeMapping[contractType] || contractType;
    
    // Look for contract by mapped type
    const contract = contractsQuery.data.find((c: any) => {
      return c.templateType === backendType || 
             c.templateType === contractType ||
             c.contractType === contractType ||
             c.contractData?.templateType === contractType;
    });
    
    return contract || null;
  };

  // Document border class based on signature status (IDENTICAL TO RENEWABLE ENERGY)
  const getDocumentBorderClass = (contractType: string) => {
    const contracts = Array.isArray(contractsQuery.data) ? contractsQuery.data : [];
    const contract = contracts.find((c: any) => {
      // Match by template type in contractData
      if (c.contractData && typeof c.contractData === 'object') {
        return c.contractData.templateType === contractType;
      }
      return false;
    });
    
    if (!contract) return "border border-gray-300";
    
    // Fully signed (both customer and Fagri/Witness)
    const isFagriSigned = contract.fagriSignedAt || contract.witnessSignedAt;
    if (contract.customerSignedAt && isFagriSigned) {
      return "border-2 border-green-500 shadow-sm";
    }
    // Partially signed (only customer)
    if (contract.customerSignedAt) {
      return "border-2 border-yellow-500 shadow-sm";
    }
    // Not signed
    return "border border-gray-300";
  };

  // Document status based on signature status (IDENTICAL TO RENEWABLE ENERGY)
  const getDocumentStatus = (contractType: string) => {
    // Use the same mapping as getContractByType
    const typeMapping: { [key: string]: string } = {
      'cf-dichiarazione-1': 'dichiarazione_durata_progetto',
      'cf-dichiarazione-2': 'dichiarazione_standards',
      'cf-dichiarazione-3': 'dichiarazione_visite_odc',
      'cf-dichiarazione-4': 'dichiarazione_costi_odc',
      'cf-dichiarazione-5': 'dichiarazione_oneri_fagri',
      'cf-dichiarazione-6': 'dichiarazione_versamento_costi_odc',
      'cf-dichiarazione-7': 'dichiarazione_versamento_oneri',
      'cf-dichiarazione-8': 'dichiarazione_titolarita_terreni',
      'cf-richiesta-1': 'richiesta_conformita_fagri',
      'cf-richiesta-2': 'richiesta_carbon_credits_odc',
      'cf-richiesta-3': 'richiesta_pubblicazione_registro',
      'cf-mandato': 'contratto_mandato_incasso'
    };
    
    const backendType = typeMapping[contractType] || contractType;
    
    const contracts = Array.isArray(contractsQuery.data) ? contractsQuery.data : [];
    const contract = contracts.find((c: any) => {
      return c.templateType === backendType || c.templateType === contractType;
    });
    
    if (!contract) return 'pending';
    const isFagriSigned = contract.fagriSignedAt || contract.witnessSignedAt;
    if (contract.customerSignedAt && isFagriSigned) return 'signed';
    if (contract.customerSignedAt) return 'partial';
    return 'generated'; // Contract exists but not signed
  };

  // NEW: Get detailed signature status for visual indicators
  const getSignatureStatus = (contractType: string) => {
    const typeMapping: { [key: string]: string } = {
      'cf-dichiarazione-1': 'dichiarazione_durata_progetto',
      'cf-dichiarazione-2': 'dichiarazione_standards',
      'cf-dichiarazione-3': 'dichiarazione_visite_odc',
      'cf-dichiarazione-4': 'dichiarazione_costi_odc',
      'cf-dichiarazione-5': 'dichiarazione_oneri_fagri',
      'cf-dichiarazione-6': 'dichiarazione_versamento_costi_odc',
      'cf-dichiarazione-7': 'dichiarazione_versamento_oneri',
      'cf-dichiarazione-8': 'dichiarazione_titolarita_terreni',
      'cf-richiesta-1': 'richiesta_conformita_fagri',
      'cf-richiesta-2': 'richiesta_carbon_credits_odc',
      'cf-richiesta-3': 'richiesta_pubblicazione_registro',
      'cf-mandato': 'contratto_mandato_incasso'
    };
    
    const backendType = typeMapping[contractType] || contractType;
    const contracts = Array.isArray(contractsQuery.data) ? contractsQuery.data : [];
    const contract = contracts.find((c: any) => {
      return c.templateType === backendType || c.templateType === contractType;
    });
    
    if (!contract) {
      return { customerSigned: false, witnessSigned: false };
    }
    
    return {
      customerSigned: !!contract.customerSignedAt,
      witnessSigned: !!contract.witnessSignedAt
    };
  };

  // Smart Contract Status Detection - Professional UX like banks
  const handleSignDocument = async (contractType: string, contractId?: string) => {
    // Prevent double-clicks
    if (isContractLoading) return;
    setIsContractLoading(true);
    
    try {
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
            title: currentLanguage === 'it' ? 'Attesa firma testimone' : 'Waiting for witness signature', 
            description: currentLanguage === 'it' 
              ? 'Il documento è già stato firmato dal cliente. Procedendo con la firma del testimone FAGRI.'
              : 'Document already signed by customer. Proceeding with FAGRI witness signature.',
            className: 'bg-yellow-50 border-yellow-200',
          });
          
          // Directly open witness signature modal - RESUME PROCESS
          setSignatureModalData({
            isOpen: true,
            contractId: existingContract.id,
            contractType: contractType,
            skipCustomerSignature: true // Skip to witness phase
          });
          return;
        }
        
        if (status === 'pending') {
          // Normal flow - customer needs to sign first
          setSignatureModalData({
            isOpen: true,
            contractId: existingContract.id,
            contractType: contractType
          });
          return;
        }
      }

      // No existing contract - generate new one
      const generateResponse = await apiRequest('POST', `/api/carbon-farming-projects/${projectId}/generate-single-contract`, { contractType });
      const finalContractId = (generateResponse as any).id; // Server returns 'id', not 'contractId'
      
      // Refresh contracts after generation
      await contractsQuery.refetch();

      // Open signature modal for new contract
      setSignatureModalData({
        isOpen: true,
        contractId: finalContractId,
        contractType: contractType
      });
      
    } catch (error: any) {
      console.error('Contract signing error:', error);
      const errorMessage = error?.response?.data?.error || error?.message || 'Unknown error occurred';
      toast({
        title: currentLanguage === 'it' ? '❌ Errore' : '❌ Error',
        description: currentLanguage === 'it' 
          ? `Errore nella gestione del contratto: ${errorMessage}` 
          : `Error handling contract: ${errorMessage}`,
        variant: 'destructive',
      });
    } finally {
      setIsContractLoading(false);
    }
  };

  // Handle viewing a contract
  const handleViewContract = async (contractType: string, contractId?: string) => {
    // Prevent double-clicks
    if (isContractLoading) return;
    setIsContractLoading(true);
    
    try {
      let contract = getContractByType(contractType);
      
      // If contract doesn't exist, generate it first
      if (!contract || !contract.id) {
        toast({
          title: currentLanguage === 'it' ? ' Generazione documento...' : ' Generating document...',
          description: currentLanguage === 'it' 
            ? 'Il documento viene generato per la prima volta' 
            : 'The document is being generated for the first time',
        });
        
        // Generate the contract
        const generateResponse = await apiRequest('POST', `/api/carbon-farming-projects/${projectId}/generate-single-contract`, { contractType });
        
        const generatedContractId = generateResponse?.id;
        
        if (!generatedContractId) {
          toast({
            title: currentLanguage === 'it' ? 'Errore Generazione' : 'Generation Error',
            description: currentLanguage === 'it' 
              ? 'Impossibile generare il contratto. Riprova.'
              : 'Unable to generate contract. Please try again.',
            variant: 'destructive'
          });
          return;
        }
        
        // Refresh contracts after generation
        await contractsQuery.refetch();
        
        // Open the newly generated contract
        const cacheBuster = new Date().getTime();
        window.open(`/api/project-contracts/${generatedContractId}/pdf?t=${cacheBuster}`, '_blank');
      } else {
        // Contract exists, open it directly
        const cacheBuster = new Date().getTime();
        window.open(`/api/project-contracts/${contract.id}/pdf?t=${cacheBuster}`, '_blank');
      }
    } catch (error: any) {
      console.error('Error viewing contract:', error);
      const errorMessage = error?.response?.data?.error || error?.message || 'Unknown error occurred';
      toast({
        title: currentLanguage === 'it' ? '❌ Errore' : '❌ Error',
        description: currentLanguage === 'it' 
          ? `Errore nella visualizzazione del documento: ${errorMessage}` 
          : `Error viewing the document: ${errorMessage}`,
        variant: 'destructive',
      });
    } finally {
      setIsContractLoading(false);
    }
  };

  // handleGenerateContract removed - unused function (backwards compatibility no longer needed)

  if (isLoading || !project) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-600">{currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      {/* Header with wheat field image */}
      <div className="relative -mx-8 -mt-8 mb-8">
        <div className="h-48 bg-cover bg-center relative" style={{ backgroundImage: `url(${wheatFieldImagePath})` }}>
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 to-black/60 pointer-events-none" />
          
          <div className="absolute top-4 left-8 z-30">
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
                  // Default: Navigate back to company dashboard if we have companyId, otherwise to project list
                  targetUrl = companyId 
                    ? `/companies/${companyId}`
                    : '/carbon-farming-projects';
                }
                
                window.history.pushState({}, '', targetUrl);
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              variant="outline" 
              className="bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 hover:border-white/60 shadow-lg hover:shadow-xl transition-all duration-300 text-white hover:text-blue-300 flex items-center justify-center"
              style={{ 
                minHeight: '48px', 
                minWidth: '180px',
                padding: '12px 24px'
              }}>
              <ArrowLeft className="w-5 h-5 mr-2" />
              {t.backToProjects}
            </Button>
          </div>

          <div className="absolute bottom-0 left-0 right-0 p-8" style={{ zIndex: 20 }}>
            <div className="flex justify-between items-end">
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">{project.projectName}</h1>
                <div className="flex items-center gap-4 text-white/90">
                  <span className="flex items-center gap-2">
                    <MapPin className="w-5 h-5" />
                    {project.projectLocation}
                  </span>
                  <span className="flex items-center gap-2">
                    <Calendar className="w-5 h-5" />
                    {project.projectDurationYears} {t.years}
                  </span>
                </div>
                <p className="text-white/70 text-sm font-mono mt-2">{project.projectId}</p>
              </div>
              
              {/* 💰 ACTION BUTTONS - ADD RECHNUNG BUTTON */}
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
                
                {/* 💰 RECHNUNG ANSEHEN BUTTON */}
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="bg-blue-500/20 text-white border-blue-300/30 hover:bg-blue-500/30" 
                  disabled={!project?.id}
                  onClick={() => {
                    if (project?.id) {
                      // Navigate to the REAL invoice system with letterhead using UUID
                      navigate(`/project-invoice/${project.id}`);
                    } else {
                      console.error('❌ CF Button: Missing project ID');
                    }
                  }}
                >
                  {currentLanguage === 'it' ? 'Fattura' : 'Invoice'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content with Tabs like Renewable Energy */}
      <div className="max-w-7xl mx-auto px-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-7 bg-gray-100/50 p-1 rounded-lg">
            <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-indigo-500">
              {currentLanguage === 'it' ? 'Panoramica' : 'Overview'}
            </TabsTrigger>
            <TabsTrigger value="contracts" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-purple-600">
              <PenTool className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Contratti' : 'Contracts'}
            </TabsTrigger>
            <TabsTrigger value="parcels" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-emerald-500">
              {currentLanguage === 'it' ? 'Parcelle' : 'Parcels'}
            </TabsTrigger>
            <TabsTrigger value="documents" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-blue-500">
              {currentLanguage === 'it' ? 'Documenti' : 'Documents'}
            </TabsTrigger>
            <TabsTrigger value="costs" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-orange-500">
              {currentLanguage === 'it' ? 'Costi' : 'Costs'}
            </TabsTrigger>
            <TabsTrigger value="co2" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-purple-500">
              {currentLanguage === 'it' ? 'CO₂ & Certificati' : 'CO₂ & Certificates'}
            </TabsTrigger>
            <TabsTrigger value="timeline" className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border-b-2 data-[state=active]:border-rose-500">
              {currentLanguage === 'it' ? 'Timeline' : 'Timeline'}
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab - EXACT COPY FROM RENEWABLE ENERGY */}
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
                      <Label>{currentLanguage === 'it' ? 'Tipo di Coltivazione' : 'Cultivation Type'}</Label>
                      <p className="text-sm text-gray-600">
                        {project?.cultivationType || (currentLanguage === 'it' ? 'Coltura Agricola' : 'Agricultural Crop')}
                      </p>
                    </div>
                    <div>
                      <Label>{currentLanguage === 'it' ? 'Superficie (Ha)' : 'Area (Ha)'}</Label>
                      <p className="text-sm text-gray-600">{totals.totalSurface > 0 ? totals.totalSurface.toFixed(2) : (project?.totalSurfaceHa || '0.00')} Ha</p>
                    </div>
                    <div>
                      <Label>{currentLanguage === 'it' ? 'Durata Progetto (anni)' : 'Project Duration (years)'}</Label>
                      <p className="text-sm text-gray-600">{project?.projectDurationYears || 'N/A'} {currentLanguage === 'it' ? 'anni' : 'years'}</p>
                    </div>
                    <div>
                      <Label className="flex items-center gap-2">
                        <Leaf className="w-4 h-4 text-emerald-600" />
                        {currentLanguage === 'it' ? 'Metodo di Coltivazione' : 'Farming Method'}
                      </Label>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge 
                          variant={project?.farmingMethod === 'organic' ? 'default' : 'secondary'}
                          className={project?.farmingMethod === 'organic' ? 'bg-emerald-600' : 'bg-gray-600'}
                          data-testid="badge-farming-method"
                        >
                          {project?.farmingMethod === 'organic' 
                            ? (currentLanguage === 'it' ? 'Biologico (DAF Biologico)' : 'Organic (Biological DAF)')
                            : (currentLanguage === 'it' ? 'Convenzionale (DAF Tradizionale)' : 'Conventional (Traditional DAF)')
                          }
                        </Badge>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {project?.farmingMethod === 'organic'
                          ? (currentLanguage === 'it' ? 'Richiede DICHIARAZIONE 3' : 'Requires DECLARATION 3')
                          : (currentLanguage === 'it' ? 'Richiede DICHIARAZIONE 2' : 'Requires DECLARATION 2')
                        }
                      </p>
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
                          {(project as any)?.createdByName || 'N/A'}
                        </p>
                      </div>
                      <div className="mt-4">
                        <Label className="text-xs text-gray-500 block mb-2">{currentLanguage === 'it' ? 'Impronta Digitale' : 'Digital Fingerprint'}</Label>
                        <p className="text-xs font-mono text-indigo-600 bg-indigo-50 px-2 py-1 rounded border border-indigo-200 inline-block">
                          {(project as any)?.createdByFingerprint || 'N/A'}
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
                        <p className="text-sm text-gray-600">
                          {project?.projectLocation || 'N/A'}
                        </p>
                      </div>
                      
                      {/* Province and Region Side by Side - ROBUST FORMAT */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Provincia' : 'Province'}</Label>
                          <p className="text-sm text-gray-600">
                            {(() => {
                              // Handle both old and new data formats
                              const locationParts = project?.projectLocation?.split(',');
                              if (locationParts && locationParts.length >= 2) {
                                // New format: "Municipality, Province, Region"
                                return locationParts[1]?.trim() || 'N/A';
                              }
                              // Old format or no province data - try to extract from region/coords
                              if (project?.projectRegion === 'Sardegna') return 'SU';
                              return 'N/A';
                            })()}
                          </p>
                        </div>
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Regione' : 'Region'}</Label>
                          <p className="text-sm text-gray-600">
                            {(() => {
                              // Handle both old and new data formats
                              const locationParts = project?.projectLocation?.split(',');
                              if (locationParts && locationParts.length >= 3) {
                                // New format: "Municipality, Province, Region"
                                return locationParts[2]?.trim() || 'N/A';
                              }
                              // Old format - use projectRegion field
                              return project?.projectRegion || 'N/A';
                            })()}
                          </p>
                        </div>
                      </div>
                      
                      {/* Coordinates Side by Side */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Latitudine' : 'Latitude'}</Label>
                          <p className="text-xs text-gray-500 font-mono">
                            {project?.projectLatitude 
                              ? `${parseFloat(project.projectLatitude).toFixed(6)}°N`
                              : 'N/A'
                            }
                          </p>
                        </div>
                        <div>
                          <Label>{currentLanguage === 'it' ? 'Longitudine' : 'Longitude'}</Label>
                          <p className="text-xs text-gray-500 font-mono">
                            {project?.projectLongitude 
                              ? `${parseFloat(project.projectLongitude).toFixed(6)}°E`
                              : 'N/A'
                            }
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Satellite Images for Certification - EUFD2025-001 Compliance */}
                  {project?.projectLatitude && project?.projectLongitude && (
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
                              src={`/api/screenshot?lat=${project.projectLatitude}&lng=${project.projectLongitude}&zoom=15&size=800x600&marker=true`}
                              alt={currentLanguage === 'it' ? 'Vista satellitare ravvicinata' : 'Detailed satellite view'}
                              className="w-full h-32 object-cover transition-transform duration-200"
                              loading="lazy"
                            />
                          </div>
                          <p className="text-xs text-gray-400 mt-1">
                            {currentLanguage === 'it' ? 'Dettaglio ad alta risoluzione (15x zoom) - Clicca per interagire' : 'High resolution detail (15x zoom) - Click to interact'}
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
                              src={`/api/screenshot?lat=${project.projectLatitude}&lng=${project.projectLongitude}&zoom=6&size=800x600&marker=true`}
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
                        <Label>{currentLanguage === 'it' ? 'Data Inizio Progetto' : 'Project Start Date'}</Label>
                        <p className="text-sm text-gray-600">
                          {project?.projectStartDate 
                            ? formatLocalDate(project.projectStartDate)
                            : 'N/A'
                          }
                        </p>
                      </div>
                      <div>
                        <Label>{currentLanguage === 'it' ? 'Codice Progetto' : 'Project ID'}</Label>
                        <p className="text-sm text-blue-600 font-mono">{project?.projectId}</p>
                      </div>
                      <div>
                        <Label>{currentLanguage === 'it' ? 'Standard di Conformità' : 'Compliance Standard'}</Label>
                        <p className="text-sm text-gray-600">EUFD2025-001</p>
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
                              {currentLanguage === 'it' ? 'Certificato Finale' : 'Final Certificate'}
                            </p>
                            <p className="text-xs text-green-600 mt-1">
                              {currentLanguage === 'it' ? '✓ Certificato valido e verificato' : '✓ Valid and verified certificate'}
                            </p>
                            {/* Certificate Action Buttons - COPIED FROM RENEWABLE ENERGY */}
                            <div className="flex items-center space-x-2 mt-3">
                              <Button 
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    // For paid projects, get FINAL certificate data (not preview)
                                    const isPaid = project?.paymentStatus === 'paid';
                                    const endpoint = isPaid 
                                      ? `/api/carbon-farming-projects/${project?.id}/corporate-certificate`  
                                      : `/api/carbon-farming-projects/${project?.id}/certificate/preview`;
                                    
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
                                {currentLanguage === 'it' ? 'Visualizza Certificato' : 'Visualize Certificate'}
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
                                  console.log('🔍 [DEBUG] Preview Carbon Farming Certificate button clicked for project:', project?.id);
                                  const response = await fetch(`/api/carbon-farming-projects/${project?.id}/certificate/preview`, {
                                    method: 'GET',
                                    credentials: 'include',
                                    headers: {
                                      'Content-Type': 'application/json',
                                    }
                                  });
                                  
                                  console.log('🔍 [DEBUG] Carbon Farming Certificate Preview API response status:', response.status);
                                  
                                  if (response.ok) {
                                    const previewData = await response.json();
                                    console.log('🔍 [DEBUG] Preview data received:', previewData);
                                    console.log('🔍 [DEBUG] cropBreakdown from backend:', previewData.projectData?.cropBreakdown);
                                    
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
                  
                  {/* Contract Status Overview - FAGRI DIGITAL FINAL SYSTEM - EXACT COPY FROM RENEWABLE ENERGY */}
                  {/* Always show contract status - use contracts as source of truth */}
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="w-4 h-4 text-amber-600" />
                        <span className="text-sm font-medium text-amber-800">
                          {currentLanguage === 'it' ? 'Stato Contratti (11 Documenti)' : 'Contract Status (11 Documents)'}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 gap-2 text-xs">
                        {/* DICHIARAZIONE 1 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-1') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 1 - Impegno Durata</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-1')}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 2 - DAF Tradizionale (only for conventional) */}
                        {project?.farmingMethod !== 'organic' && (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-2') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 2 - Rispetto Osservanza DAF Tradizionale</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-2')}
                          </div>
                        </div>
                        )}

                        {/* DICHIARAZIONE 3 - DAF Biologico (only for organic) */}
                        {project?.farmingMethod === 'organic' && (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-3') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 3 - Impegno Osservanza DAF Biologico</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-3')}
                          </div>
                        </div>
                        )}

                        {/* DICHIARAZIONE 4 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-4') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 4 - Versamento Costi ODC</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-4')}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 5 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-5') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 5 - Oneri FAGRI</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-5')}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 6 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-6') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 6 - Versamento Costi ODC</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-6')}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 7 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-7') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 7 - Oneri Istruttori</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-7')}
                          </div>
                        </div>

                        {/* DICHIARAZIONE 8 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-dichiarazione-8') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">DICHIARAZIONE 8 - Titolarità Terreni</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-dichiarazione-8')}
                          </div>
                        </div>

                        {/* RICHIESTA 1 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-richiesta-1') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">RICHIESTA 1 - Valutazione FAGRI</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-richiesta-1')}
                          </div>
                        </div>

                        {/* RICHIESTA 2 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-richiesta-2') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">RICHIESTA 2 - Carbon Credits ODC</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-richiesta-2')}
                          </div>
                        </div>

                        {/* RICHIESTA 3 */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-richiesta-3') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">RICHIESTA 3 - Pubblicazione Registro</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-richiesta-3')}
                          </div>
                        </div>

                        {/* CONTRATTO MANDATO */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {getDocumentStatus('cf-mandato') === 'signed' ? (
                              <CheckCircle className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-600" />
                            )}
                            <span className="text-gray-700">CONTRATTO - Mandato Incasso</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {renderSignatureBadges('cf-mandato')}
                          </div>
                        </div>
                      </div>
                      
                      <div className="pt-2 border-t border-amber-200">
                        <p className="text-xs text-amber-700">
                          {currentLanguage === 'it' 
                            ? 'Vai alla scheda "Contratti" per firmare digitalmente i documenti mancanti.'
                            : 'Go to "Contracts" tab to digitally sign missing documents.'}
                        </p>
                      </div>
                    </div>
                  
                  {/* Payment Status - shows when all contracts signed but not paid */}
                  {contractsQuery.data && Array.isArray(contractsQuery.data) && contractsQuery.data.length >= 11 && project?.paymentStatus !== 'paid' && (
                    <div className="flex items-center space-x-2">
                      <AlertCircle className="w-5 h-5 text-orange-500" />
                      <span className="text-sm">{currentLanguage === 'it' ? 'In attesa di pagamento' : 'Pending payment'}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Parcels Tab - NEW SIMPLE VERSION */}
          <TabsContent value="parcels" className="space-y-6">
            
            {/* ✅ NEW: Simple Parcel Import Component */}
            <SimpleParcelImport projectId={projectId!} currentLanguage={currentLanguage} />
            
            {/* 🚗 OLD VERSION - Geparkt wie Auto am Straßenrand (kann später manuell entfernt werden) */}
            {false && (
            <div>
            {/* Import Excel Section */}
            <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                      {t.importExcel}
                    </CardTitle>
                    <CardDescription>
                      {currentLanguage === 'it' 
                        ? 'Importa centinaia di Particelle da Excel con calcolo automatico CO₂'
                        : 'Import hundreds of parcels from Excel with automatic CO₂ calculation'}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    {/* Map Visualization Button - Simple approach */}
                    {dbParcels && dbParcels.filter((p: any) => p.latitude && p.longitude).length > 0 && (
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          const parcelsWithGps = dbParcels.filter((p: any) => p.latitude && p.longitude);
                          // For now, create a simple center-point view
                          // Future: implement proper in-app map component
                          const centerLat = parcelsWithGps.reduce((sum: number, p: any) => sum + parseFloat(p.latitude), 0) / parcelsWithGps.length;
                          const centerLon = parcelsWithGps.reduce((sum: number, p: any) => sum + parseFloat(p.longitude), 0) / parcelsWithGps.length;
                          
                          // Open simple map view centered on parcels area
                          const mapsUrl = `https://maps.google.com/maps?q=${centerLat},${centerLon}&z=13`;
                          window.open(mapsUrl, '_blank');
                          
                          toast({
                            title: currentLanguage === 'it' ? '🗺️ Vista Mappa' : '🗺️ Map View',
                            description: currentLanguage === 'it' 
                              ? `Mostra area centrale di ${parcelsWithGps.length} Particelle con GPS`
                              : `Showing center area of ${parcelsWithGps.length} parcels with GPS`,
                          });
                        }}
                        className="border-green-600 text-green-700 hover:bg-green-50"
                        title={currentLanguage === 'it' 
                          ? `Visualizza area centrale delle Particelle con GPS`
                          : `View central area of parcels with GPS`}
                      >
                        <MapPin className="w-4 h-4 mr-2" />
                        {currentLanguage === 'it' ? '🗺️ Vista Area' : '🗺️ Area View'}
                      </Button>
                    )}
                    <Button variant="outline" onClick={handleExcelExport} className="border-blue-600 text-blue-700 hover:bg-blue-50">
                      <Download className="w-4 h-4 mr-2" />
                      {parcels.length > 0 
                        ? (currentLanguage === 'it' ? 'Esporta Parcelle' : 'Export Parcels')
                        : (currentLanguage === 'it' ? 'Scarica Template' : 'Download Template')
                      }
                    </Button>
                    <Button 
                      onClick={() => setShowAddParcelsModal(true)}
                      className="bg-emerald-600 hover:bg-emerald-700"
                      data-testid="button-add-parcels"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {currentLanguage === 'it' ? 'Aggiungi Parcelle' : 'Add Parcels'}
                    </Button>
                    <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleExcelImport} className="hidden" />
                  </div>
                </div>
              </CardHeader>
            </Card>

            {/* Excel Import Progress Card */}
            {isImportingExcel && (
              <Card className="border-blue-300 bg-gradient-to-r from-blue-100 to-indigo-100 shadow-lg">
                <CardContent className="p-6">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 flex items-center justify-center">
                      <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
                    </div>
                    <div className="flex-1">
                      <div className="text-lg font-semibold text-blue-900">
                        {currentLanguage === 'it' ? 'Elaborazione Excel in Corso...' : 'Excel Processing in Progress...'}
                      </div>
                      <div className="text-sm text-blue-700 mt-1">
                        {currentLanguage === 'it' 
                          ? 'Stiamo analizzando i dati catastali e calcolando il CO₂. Questa operazione può richiedere fino a 20 secondi per file di grandi dimensioni.'
                          : 'We are analyzing cadastral data and calculating CO₂. This operation may take up to 20 seconds for large files.'}
                      </div>
                      <div className="flex items-center space-x-4 mt-3">
                        <div className="flex items-center text-xs text-blue-600">
                          <FileSpreadsheet className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Parsing Excel' : 'Parsing Excel'}
                        </div>
                        <div className="flex items-center text-xs text-blue-600">
                          <Calculator className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Calcolo CO₂' : 'CO₂ Calculation'}
                        </div>
                        <div className="flex items-center text-xs text-blue-600">
                          <Database className="w-4 h-4 mr-1" />
                          {currentLanguage === 'it' ? 'Salvataggio Dati' : 'Saving Data'}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Transparency Information */}
            {parcels.filter((p: any) => p.importBatchId && p.importBatchId.trim() !== '').length > 0 && (
              <Card className="border-blue-200 bg-blue-50/30">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Info className="w-5 h-5 text-blue-600" />
                    {currentLanguage === 'it' ? 'Informazioni Trasparenza' : 'Transparency Information'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white p-3 rounded-lg border border-blue-100">
                      <div className="text-sm text-gray-600 mb-1">
                        {currentLanguage === 'it' ? 'Righe Excel Originali' : 'Original Excel Rows'}
                      </div>
                      <div className="text-2xl font-bold text-blue-700">
                        {auditInfo?.auditBatches?.reduce((total, batch) => total + batch.rowCount, 0) || 0}
                      </div>
                      {(() => {
                        const hasAuditBatches = (auditInfo?.auditBatches?.length ?? 0) > 0;
                        return hasAuditBatches ? (
                          <>
                            <div className="text-xs text-gray-500 mt-1">
                              {auditInfo?.auditBatches?.length} {currentLanguage === 'it' ? 'file importati' : 'imported files'}
                            </div>
                          </>
                        ) : null;
                      })()}
                      {(auditInfo?.auditBatches?.length ?? 0) > 0 && (
                        <div className="mt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              // Download the most recent original Excel file
                              const latestBatch = auditInfo?.auditBatches?.[0];
                              if (!latestBatch) return;
                              try {
                                const response = await fetch(`/api/carbon-farming-projects/${projectId}/download-original-excel/${latestBatch.id}`);
                                if (response.ok) {
                                  const blob = await response.blob();
                                  const url = window.URL.createObjectURL(blob);
                                  const link = document.createElement('a');
                                  link.href = url;
                                  link.download = latestBatch.fileName || `carbon-farming-import-${latestBatch.id}.xlsx`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                  window.URL.revokeObjectURL(url);
                                } else {
                                  console.error('Download failed:', response.status);
                                  alert(currentLanguage === 'it' 
                                    ? `Download fallito! Errore del server ${response.status}. Il file Excel potrebbe non essere stato caricato correttamente.`
                                    : `Download failed! Server error ${response.status}. The Excel file may not have been uploaded correctly.`
                                  );
                                }
                              } catch (error) {
                                console.error('Download error:', error);
                                alert(`Download Error: ${error}`);
                              }
                            }}
                            className="text-xs border-blue-200 text-blue-700 hover:bg-blue-50"
                            data-testid="button-download-original-excel"
                          >
                            <Download className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Scarica Originale' : 'Download Original'}
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-green-100">
                      <div className="text-sm text-gray-600 mb-1">
                        {currentLanguage === 'it' ? 'Parcelle Aggregate' : 'Aggregated Parcels'}
                      </div>
                      <div className="text-2xl font-bold text-green-700">{parcels.length}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        {currentLanguage === 'it' ? 'Unità catastali uniche' : 'Unique cadastral units'}
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-orange-100">
                      <div className="flex items-center justify-between mb-1">
                        <div className="text-sm text-gray-600">
                          {currentLanguage === 'it' ? 'Fattore Aggregazione' : 'Aggregation Factor'}
                        </div>
                        <HoverCard>
                          <HoverCardTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-orange-600 hover:text-orange-800">
                              <HelpCircle className="h-3 w-3" />
                            </Button>
                          </HoverCardTrigger>
                          <HoverCardContent className="w-80 p-4" side="top">
                            {(() => {
                              const factor = parcels.length > 0 ? (parcels.filter((p: any) => p.importBatchId && p.importBatchId.trim() !== '').length / parcels.length) : 0;
                              const getFactorAssessment = (f: number) => {
                                if (f >= 1.8 && f <= 3.5) {
                                  return {
                                    iconComponent: CheckCircle,
                                    rating: currentLanguage === 'it' ? 'ECCELLENTE' : 'EXCELLENT',
                                    color: 'text-green-700',
                                    bgColor: 'bg-green-50',
                                    description: currentLanguage === 'it' 
                                      ? 'Agricoltura moderna con rotazione colturale diversificata. Ideale per certificazione CO₂.'
                                      : 'Modern agriculture with diversified crop rotation. Ideal for CO₂ certification.'
                                  };
                                } else if (f > 3.5 && f <= 5.0) {
                                  return {
                                    iconComponent: AlertTriangle,
                                    rating: currentLanguage === 'it' ? 'ATTENZIONE' : 'WARNING',
                                    color: 'text-yellow-700',
                                    bgColor: 'bg-yellow-50',
                                    description: currentLanguage === 'it' 
                                      ? 'Dati molto dettagliati. Verificare possibili doppie registrazioni.'
                                      : 'Very detailed data. Check for possible duplicate entries.'
                                  };
                                } else if (f > 5.0) {
                                  return {
                                    iconComponent: AlertCircle,
                                    rating: currentLanguage === 'it' ? 'CRITICO' : 'CRITICAL',
                                    color: 'text-red-700',
                                    bgColor: 'bg-red-50',
                                    description: currentLanguage === 'it' 
                                      ? 'Possibili errori nei dati o struttura caotica. Revisione necessaria.'
                                      : 'Possible data errors or chaotic structure. Review required.'
                                  };
                                } else {
                                  return {
                                    iconComponent: Zap,
                                    rating: currentLanguage === 'it' ? 'MONOCULTURA' : 'MONOCULTURE',
                                    color: 'text-blue-700',
                                    bgColor: 'bg-blue-50',
                                    description: currentLanguage === 'it' 
                                      ? 'Probabilmente monocolture. Limitato potenziale CO₂.'
                                      : 'Likely monocultures. Limited CO₂ potential.'
                                  };
                                }
                              };
                              const assessment = getFactorAssessment(factor);
                              return (
                                <div className="space-y-3">
                                  <div className="flex items-center gap-2">
                                    <assessment.iconComponent className={`w-5 h-5 ${assessment.color}`} />
                                    <span className={`font-bold ${assessment.color}`}>{assessment.rating}</span>
                                  </div>
                                  <div className={`p-2 rounded text-xs ${assessment.bgColor}`}>
                                    {assessment.description}
                                  </div>
                                  <div className="text-xs text-gray-600 space-y-1">
                                    <div className="flex items-center gap-1">
                                      <BarChart3 className="w-3 h-3" />
                                      <strong>{currentLanguage === 'it' ? 'Valutazione:' : 'Rating:'}</strong>
                                    </div>
                                    <div>• {currentLanguage === 'it' ? '1.8x-3.5x: Eccellente' : '1.8x-3.5x: Excellent'}</div>
                                    <div>• {currentLanguage === 'it' ? '1.0x-1.7x: Monocultura' : '1.0x-1.7x: Monoculture'}</div>
                                    <div>• {currentLanguage === 'it' ? '>3.5x: Da verificare' : '>3.5x: Needs review'}</div>
                                  </div>
                                </div>
                              );
                            })()}
                          </HoverCardContent>
                        </HoverCard>
                      </div>
                      <div className="text-2xl font-bold text-orange-700">
                        {parcels.length > 0 ? (parcels.filter((p: any) => p.importBatchId && p.importBatchId.trim() !== '').length / parcels.length).toFixed(1) : '0'}x
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {currentLanguage === 'it' ? 'Media righe per Particella' : 'Avg rows per parcel'}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-blue-100/50 rounded-lg">
                    <p className="text-sm text-blue-800">
                      <Info className="w-4 h-4 inline mr-1" />
                      {currentLanguage === 'it' 
                        ? 'Ogni calcolo CO₂ è tracciabile fino alla riga originale Excel per massima trasparenza e verifica pagamenti agricoltori.'
                        : 'Every CO₂ calculation is traceable back to the original Excel row for maximum transparency and farmer payment verification.'}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Parcels List */}
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="text-lg">{t.parcelsRegistered}</CardTitle>
                    <CardDescription>
                      {parcels.length} {currentLanguage === 'it' ? 'Particelle con' : 'parcels with'} {totals.totalSurface.toFixed(2)} ha
                      {parcels.filter((p: any) => p.importBatchId && p.importBatchId.trim() !== '').length > 0 && (
                        <span className="ml-2 text-xs text-blue-600">
                          ({parcels.filter((p: any) => p.importBatchId && p.importBatchId.trim() !== '').length} {currentLanguage === 'it' ? 'righe originali' : 'original rows'})
                        </span>
                      )}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    {dbParcels.length > 0 && dbParcels[0].excelFileUrl && (
                      <Button
                        variant="outline"
                        onClick={async () => {
                          try {
                            const response = await fetch(`/api/carbon-farming-projects/${projectId}/download-excel`);
                            if (response.ok) {
                              const blob = await response.blob();
                              const url = window.URL.createObjectURL(blob);
                              const link = document.createElement('a');
                              link.href = url;
                              link.download = `carbon-farming-project-${projectId}.xlsx`;
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                              window.URL.revokeObjectURL(url);
                            } else {
                              console.error('Download failed:', response.status);
                              alert(currentLanguage === 'it' 
                                ? `Download fallito! Errore del server ${response.status}. Il file Excel non può essere creato.`
                                : `Download failed! Server error ${response.status}. The Excel file cannot be created.`
                              );
                            }
                          } catch (error) {
                            console.error('Download error:', error);
                            alert(`Download Error: ${error}`);
                          }
                        }}
                        className="border-blue-300"
                      >
                        <FileSpreadsheet className="w-4 h-4 mr-2 text-blue-600" />
                        {currentLanguage === 'it' ? 'Excel Originale' : 'Original Excel'}
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {parcels.length === 0 ? (
                  <div className="text-center py-12 bg-gray-50 rounded-lg">
                    <Database className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-gray-600 mb-4">{t.noParcelYet}</p>
                    <Button onClick={() => setShowAddParcelsModal(true)} variant="outline">
                      <Plus className="w-4 h-4 mr-2" />
                      {currentLanguage === 'it' ? 'Aggiungi Prime Parcelle' : 'Add First Parcels'}
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th className="px-2 py-3 text-center text-xs font-semibold text-gray-600 uppercase">#</th>
                          <th className="px-3 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{currentLanguage === 'it' ? 'Identificazione Catastale' : 'Cadastral ID'}</th>
                          <th className="px-3 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{t.comune}</th>
                          <th className="px-3 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{currentLanguage === 'it' ? 'Qualità/Coltura' : 'Quality/Crop'}</th>
                          <th className="px-3 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{currentLanguage === 'it' ? 'Superfici (ha)' : 'Areas (ha)'}</th>
                          <th className="px-3 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{t.co2PerYear}</th>
                          <th className="px-3 py-3 text-center text-xs font-semibold text-gray-600 uppercase">{currentLanguage === 'it' ? 'Azioni' : 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {parcels.map((parcel, index) => {
                          const parcelKey = `${parcel.foglio}-${parcel.particella}`;
                          
                          const relatedDetails = parcels.filter((p: any) => {
                            // Match by foglio and particella
                            return String(p.foglio) === String(parcel.foglio) && 
                                   String(p.particella) === String(parcel.particella);
                          });
                          
                          return (
                            <tr key={parcel.id} className="hover:bg-gray-50">
                            <td className="px-2 py-3 text-center">
                              <span className="bg-emerald-100 text-emerald-800 px-2 py-1 rounded-full text-xs font-bold">
                                {index + 1}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <div className="space-y-1">
                                  <div className="font-medium text-sm">
                                    Foglio <span className="font-bold text-blue-700">{parcel.foglio}</span> 
                                  {' • '}
                                  Part. <span className="font-bold text-blue-700">{parcel.particella}</span>
                                  {parcel.subalterno && (
                                    <>
                                      {' • '}
                                      Sub. <span className="font-bold text-blue-700">{parcel.subalterno}</span>
                                    </>
                                  )}
                                </div>
                                <div className="text-xs text-gray-600">
                                  {currentLanguage === 'it' ? 'Rif: ' : 'Ref: '}
                                  <span className="font-mono bg-gray-100 px-1 rounded">{(parcel as any).cadastralReference || `F.${parcel.foglio} P.${parcel.particella}${parcel.subalterno ? ' S.' + parcel.subalterno : ''}`}</span>
                                </div>
                                {(parcel as any).cuaa && (
                                  <div className="text-xs text-gray-500">
                                    CUAA: <span className="font-mono">{(parcel as any).cuaa}</span>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="space-y-1">
                                <div className="font-medium text-sm">{parcel.comune || '-'}</div>
                                <div className="text-xs text-gray-600">
                                  {parcel.provincia ? `Prov. ${parcel.provincia}` : ''}
                                </div>
                                {(parcel as any).localita && (
                                  <div className="text-xs text-gray-500">Loc. {(parcel as any).localita}</div>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="space-y-1">
                                <Badge variant="outline" className="bg-green-50 border-green-300 text-xs">
                                  {getCropLabel(parcel.cultivationType, currentLanguage) || parcel.cultivationType}
                                </Badge>
                                {(parcel as any).macrouso && (
                                  <div className="text-xs text-gray-600">
                                    {currentLanguage === 'it' ? 'Uso: ' : 'Use: '}{(parcel as any).macrouso}
                                  </div>
                                )}
                                {(parcel as any).qualita && (
                                  <div className="text-xs text-gray-500 italic">
                                    {currentLanguage === 'it' ? 'Q: ' : 'Q: '}{(parcel as any).qualita}
                                  </div>
                                )}
                                {(parcel as any).varieta && (
                                  <div className="text-xs text-gray-500">
                                    {currentLanguage === 'it' ? 'V: ' : 'V: '}{(parcel as any).varieta}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="space-y-1">
                                <div className="text-sm font-medium">
                                  {currentLanguage === 'it' ? 'Cat: ' : 'Cad: '}
                                  <span className="font-bold text-orange-600">
                                    {(() => {
                                      const superficieCat = Number((parcel as any).superficieCatastale || (parcel as any).superficie_catastale || 0);
                                      const surfaceHa = Number((parcel as any).areaHa || (parcel as any).surfaceHa || (parcel as any).surface_ha || 0);
                                      const displayHa = surfaceHa > 0 ? surfaceHa : (superficieCat / 10000);
                                      return displayHa.toFixed(4);
                                    })()} ha
                                  </span>
                                </div>
                                <div className="text-xs text-gray-600">
                                  {currentLanguage === 'it' ? 'Utile: ' : 'Useful: '}
                                  <span className="font-semibold text-green-600">
                                    {(() => {
                                      const superficieCat = Number((parcel as any).superficieCatastale || (parcel as any).superficie_catastale || 0);
                                      const surfaceHa = Number((parcel as any).areaHa || (parcel as any).surfaceHa || (parcel as any).surface_ha || 0);
                                      const displayHa = surfaceHa > 0 ? surfaceHa : (superficieCat / 10000);
                                      return displayHa.toFixed(4);
                                    })()} ha
                                  </span>
                                  <span className="text-xs text-gray-400 ml-1">{currentLanguage === 'it' ? '(per CO₂)' : '(for CO₂)'}</span>
                                </div>
                                {(parcel as any).conduzione && (
                                  <div className="text-xs text-gray-500">
                                    {(parcel as any).conduzione}
                                  </div>
                                )}
                              </div>
                            </td>
                            {/* CO2 Column with details */}
                            <td className="px-3 py-3">
                              <div className="text-center space-y-1">
                                <div className="text-green-600 font-bold text-sm">
                                  {Number((parcel as any).co2Certifiable || parcel.annualCO2 || 0).toFixed(2)} t
                                </div>
                                <div className="text-xs text-gray-500">
                                  {currentLanguage === 'it' ? 'Totale/Anno' : 'Total/Year'}
                                </div>
                                {(parcel as any).co2Base && (
                                  <div className="text-xs text-gray-500">
                                    <span className="text-gray-400">Base: </span>
                                    {Number((parcel as any).co2Base).toFixed(2)}
                                  </div>
                                )}
                                <div className="text-xs text-gray-400">
                                  {currentLanguage === 'it' ? 
                                    ((parcel as any).calculationType === 'per_tree' ? 'Calc: per albero' : 'Calc: per ettaro') :
                                    ((parcel as any).calculationType === 'per_tree' ? 'Calc: per tree' : 'Calc: per hectare')
                                  }
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex justify-center gap-1">
                                {/* ❌ DEACTIVATED: Old Edit Button - Use Info Button instead (has own Edit mode) */}
                                {/* <Button size="sm" variant="ghost" onClick={() => handleEditParcel(parcel)}>
                                  <Edit className="w-4 h-4" />
                                </Button> */}
                                <Button size="sm" variant="ghost" onClick={() => handleDeleteParcel(parcel.id)}>
                                  <Trash2 className="w-4 h-4 text-red-500" />
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="border-blue-300 hover:bg-blue-50"
                                  onClick={() => {
                                    // 🔒 CRITICAL FIX: Use EXACT UUID from THIS row - no lookups, no fallbacks!
                                    const exactUUID = parcel.id;
                                    console.log('🎯 [onClick] Opening parcel with EXACT UUID:', exactUUID);
                                    
                                    // Get fresh data from API using exact UUID
                                    const freshParcel = dbParcels?.find((p: any) => p.id === exactUUID);
                                    if (freshParcel) {
                                      const transformedParcel = transformParcelForUI(freshParcel);
                                      console.log('✅ [onClick] Found fresh parcel:', {
                                        uuid: exactUUID,
                                        foglio: freshParcel.foglio,
                                        particella: freshParcel.particella,
                                        cropType: freshParcel.cropType
                                      });
                                      setSelectedParcelForModal(transformedParcel);
                                    } else {
                                      console.error('❌ [onClick] UUID not found in dbParcels:', exactUUID);
                                      setSelectedParcelForModal(parcel);
                                    }
                                    setShowNewParcelModal(true);
                                  }}
                                  title={currentLanguage === 'it' ? 'Dettagli Parcella' : 'Parcel Details'}
                                  data-testid={`button-info-parcel-${parcel.id}`}
                                >
                                  <Info className="w-4 h-4 text-blue-500" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
            </div>
            )}
          </TabsContent>

          {/* Documents Tab - EXACT COPY FROM RENEWABLE ENERGY */}
          <TabsContent value="documents" className="space-y-6">
            <ProjectDocumentsTab 
              projectId={projectId!}
              project={project}
              currentLanguage={currentLanguage}
            />
          </TabsContent>

          {/* Costs Tab - EUFD2025-001 Zertifizierungskosten - Two Column Layout like Renewable Energy */}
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
                      ? 'Costi calcolati automaticamente secondo EUFD2025-001 basati sulla superficie totale'
                      : 'Costs automatically calculated according to EUFD2025-001 based on total area'
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(() => {
                    const certCosts = calculateCertificationCosts(totals.totalSurface);
                    return (
                      <>
                        {/* Cost Calculation Display */}
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                          <h4 className="font-semibold text-blue-800 mb-3">
                            {currentLanguage === 'it' ? 'Calcolo Automatico:' : 'Automatic Calculation:'}
                          </h4>
                          <div className="space-y-2 text-sm text-blue-700">
                            <div className="flex justify-between">
                              <span>{currentLanguage === 'it' ? 'Superficie totale:' : 'Total area:'}</span>
                              <strong>{totals.totalSurface.toFixed(2)} ha</strong>
                            </div>
                            <div className="flex justify-between">
                              <span>{currentLanguage === 'it' ? 'Tariffa applicabile:' : 'Applicable rate:'}</span>
                              <strong>€{certCosts.costPerHectare.toFixed(2)}/ha</strong>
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
                              <span>{currentLanguage === 'it' ? 'Fino a 1.000 ha' : 'Up to 1,000 ha'}</span>
                              <strong>€10.00/ha + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1 border-b">
                              <span>{currentLanguage === 'it' ? '1.001 - 10.000 ha' : '1,001 - 10,000 ha'}</span>
                              <strong>€5.00/ha + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1 border-b">
                              <span>{currentLanguage === 'it' ? '10.001 - 100.000 ha' : '10,001 - 100,000 ha'}</span>
                              <strong>€2.50/ha + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1 border-b">
                              <span>{currentLanguage === 'it' ? '100.001 - 1.000.000 ha' : '100,001 - 1,000,000 ha'}</span>
                              <strong>€0.50/ha + IVA 22%</strong>
                            </div>
                            <div className="flex justify-between py-1">
                              <span>{currentLanguage === 'it' ? 'Oltre 1.000.000 ha' : 'Over 1,000,000 ha'}</span>
                              <strong>€0.25/ha + IVA 22%</strong>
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
                        ? 'I costi di certificazione vengono calcolati automaticamente in base alla superficie secondo le tariffe EUFD2025-001.'
                        : 'Certification costs are automatically calculated based on area according to EUFD2025-001 rates.'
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
                        <span>{currentLanguage === 'it' ? 'Blockchain & ID setup coperto per membri Fagri Nazionale Italia' : 'Blockchain & ID setup covered for Fagri Nazionale Italia members'}</span>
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
                        ? 'I costi di certificazione del progetto vengono fatturati separatamente dai costi del setup aziendale.'
                        : 'Project certification costs are billed separately from company setup costs.'
                      }
                    </p>
                  </div>

                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* CO2 & Certificates Tab - Professional Banking Style */}
          <TabsContent value="co2" className="space-y-4">
            {/* Professional CO2 Calculation Dashboard */}
            <Card className="border border-gray-300">
              <CardHeader className="bg-gray-50 py-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-5 h-5 text-gray-700" />
                    <span className="font-semibold">CO₂ {currentLanguage === 'it' ? 'Calcolo Professionale' : 'Professional Calculation'} - EUFD2025-001</span>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    ISO 14064-1:2018
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {/* CRITICAL LEGAL DISCLAIMER - POTENTIAL CALCULATION */}
                <div className="mb-6 p-4 bg-amber-50 border-l-4 border-amber-400 rounded-lg">
                  <div className="flex items-start">
                    <div className="flex-shrink-0">
                      <AlertTriangle className="w-5 h-5 text-amber-400 mt-0.5" />
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-semibold text-amber-800">
                        {currentLanguage === 'it' ? 'CALCOLO POTENZIALE - IMPORTANTE' : 'POTENTIAL CALCULATION - IMPORTANT'}
                      </h3>
                      <div className="mt-2 text-sm text-amber-700">
                        <p className="font-medium">
                          {currentLanguage === 'it' 
                            ? 'Questo rappresenta una stima potenziale basata sui dati inseriti. Il calcolo finale e definitivo sarà fornito esclusivamente dopo la verifica di tutti i criteri da parte dell\'istituto di certificazione EUFD2025-001.'
                            : 'This represents a potential estimate based on the entered data. The final and definitive calculation will be provided exclusively after verification of all criteria by the EUFD2025-001 certification institute.'
                          }
                        </p>
                        <p className="mt-2 text-xs">
                          {currentLanguage === 'it' 
                            ? 'I valori mostrati possono variare in base alla verifica tecnica, controlli in campo e validazione normativa.'
                            : 'The values shown may vary based on technical verification, field inspections and regulatory validation.'
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {(() => {
                  // ✅ FIX: Group Import-Rows by crop type (not old parcels which are disabled)
                  const cropGroups = importRows.reduce((groups, row) => {
                    const cropKey = row.cropKey || 'seminativo'; // ✅ Use cropKey, not cropType!
                    if (!groups[cropKey]) {
                      const baseRatePerUnit = safeCO2BaseRate(cropKey);
                      const isPerPlant = isPerPlantCrop(cropKey);
                      
                      groups[cropKey] = {
                        count: 0,
                        totalSurface: 0,
                        usableSurface: 0,
                        totalCO2: 0,
                        totalPlants: 0, // ✅ NEW: Track total plants for dynamic density calculation
                        baseRate: baseRatePerUnit,
                        effectiveRate: 0, // ✅ WILL BE CALCULATED DYNAMICALLY LATER!
                        isPerPlant: isPerPlant,
                        plantsPerHa: null, // ✅ WILL BE CALCULATED DYNAMICALLY LATER!
                        parcels: [] // Store parcel IDs for display
                      };
                    }
                    groups[cropKey].count++;
                    const surface = Number(row.surfaceHa) || 0;
                    groups[cropKey].totalSurface += surface;
                    groups[cropKey].usableSurface += surface * 0.95;
                    
                    // ✅ FIX: Use ACTUAL co2Absorption from DB (already correctly calculated for per-plant crops!)
                    const co2Value = Number(row.co2Absorption) || 0;
                    groups[cropKey].totalCO2 += co2Value;
                    
                    // ✅ NEW: Track total plants for dynamic density calculation
                    if (groups[cropKey].isPerPlant) {
                      groups[cropKey].totalPlants += Number(row.plantCount) || 0;
                    }
                    
                    groups[cropKey].parcels.push(row.id);
                    return groups;
                  }, {} as Record<string, any>);
                  
                  // ✅ DYNAMIC CALCULATION: Calculate actual plants/ha and effective rate from database values
                  Object.keys(cropGroups).forEach(cropKey => {
                    const group = cropGroups[cropKey];
                    if (group.isPerPlant && group.totalSurface > 0) {
                      // Calculate ACTUAL average plants/ha from database
                      group.plantsPerHa = Math.round(group.totalPlants / group.totalSurface);
                      group.effectiveRate = group.baseRate * group.plantsPerHa;
                    } else {
                      // For non-per-plant crops, rate is just the base rate
                      group.effectiveRate = group.baseRate;
                    }
                  });

                  // KORREKTE CASCADING DEDUCTION LOGIC:
                  const grossCO2 = totals.totalCO2; // 100% Brutto für Bauern berechnet
                  const safetyDeduction = grossCO2 * 0.02;     // 2% Safety Buffer
                  const afterSafety = grossCO2 - safetyDeduction; // 98% nach Safety
                  const guaranteeDeduction = afterSafety * 0.05;  // 5% von 98% für Fond
                  const netCO2 = afterSafety - guaranteeDeduction; // FINAL für Bauern

                  return (
                    <>
                      {/* Detailed Breakdown by Crop Type */}
                      <div className="mb-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-sm font-semibold text-gray-700">
                            {currentLanguage === 'it' ? 'Dettaglio per Tipologia di Coltura' : 'Breakdown by Crop Type'}
                          </h4>
                          <button
                            onClick={() => {
                              setDetailModalSection('all');
                              setShowDetailModal(true);
                            }}
                            className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1"
                          >
                            <Info className="w-3 h-3" />
                            {currentLanguage === 'it' ? 'Metodologia' : 'Methodology'}
                          </button>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="text-left p-2 font-medium">{currentLanguage === 'it' ? 'Coltura' : 'Crop'}</th>
                                <th className="text-right p-2 font-medium">{currentLanguage === 'it' ? 'Parcelle' : 'Parcels'}</th>
                                <th className="text-right p-2 font-medium">{currentLanguage === 'it' ? 'Superficie (ha)' : 'Surface (ha)'}</th>
                                <th className="text-right p-2 font-medium">{currentLanguage === 'it' ? 'Utile (ha)' : 'Usable (ha)'}</th>
                                <th className="text-right p-2 font-medium">t CO₂/ha/{currentLanguage === 'it' ? 'anno' : 'year'}</th>
                                <th className="text-right p-2 font-medium">CO₂ (t/{currentLanguage === 'it' ? 'anno' : 'year'})</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {Object.entries(cropGroups)
                                .sort((a, b) => b[1].totalCO2 - a[1].totalCO2)
                                .map(([cropType, data]) => (
                                  <tr key={cropType} className="hover:bg-gray-50">
                                    <td className="p-2">
                                      <div className="flex items-center gap-2">
                                        <span className="font-medium">
                                          {(() => {
                                            const label = getCropLabel(cropType, currentLanguage) || cropType;
                                            return label.charAt(0).toUpperCase() + label.slice(1);
                                          })()}
                                        </span>
                                        {needsReview(cropType) && (
                                          <HoverCard>
                                            <HoverCardTrigger asChild>
                                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-700 cursor-help">
                                                <AlertCircle className="w-3 h-3" />
                                              </span>
                                            </HoverCardTrigger>
                                            <HoverCardContent className="w-64">
                                              <p className="text-sm">
                                                {currentLanguage === 'it' 
                                                  ? 'Questa coltura è stata aggiunta da un esperto e necessita della revisione del responsabile della certificazione.' 
                                                  : 'This crop was added by an expert and needs certification officer review.'}
                                              </p>
                                            </HoverCardContent>
                                          </HoverCard>
                                        )}
                                      </div>
                                    </td>
                                    <td className="text-right p-2 font-mono">{data.count}</td>
                                    <td className="text-right p-2 font-mono">{data.totalSurface.toFixed(4)}</td>
                                    <td className="text-right p-2 font-medium font-mono">{data.usableSurface.toFixed(4)}</td>
                                    <td className="text-right p-2">
                                      {data.isPerPlant ? (
                                        <div className="flex items-center justify-end gap-2">
                                          <span className="font-mono">{data.effectiveRate.toFixed(1)}</span>
                                          <button
                                            onClick={() => {
                                              setPlantDensityEditCrop(cropType);
                                              setShowPlantDensityModal(true);
                                            }}
                                            className="px-2 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 rounded border border-blue-200 transition-all hover:border-blue-400 font-medium"
                                          >
                                            {currentLanguage === 'it' ? 'Dettagli' : 'Details'}
                                          </button>
                                        </div>
                                      ) : (
                                        <span className="font-mono">{data.baseRate}</span>
                                      )}
                                    </td>
                                    <td className="text-right p-2 font-semibold text-emerald-700 font-mono">
                                      {data.totalCO2.toFixed(2)}
                                    </td>
                                  </tr>
                                ))}
                              <tr className="bg-gray-100 font-semibold">
                                <td className="p-2">{currentLanguage === 'it' ? 'TOTALE' : 'TOTAL'}</td>
                                <td className="text-right p-2 font-mono">{importRows.length}</td>
                                <td className="text-right p-2 font-mono">{(totals?.totalSurface || 0).toFixed(4)}</td>
                                <td className="text-right p-2 font-mono">{(totals?.totalUsableSurface || 0).toFixed(4)}</td>
                                <td className="text-right p-2">-</td>
                                <td className="text-right p-2 text-emerald-700 font-mono">{(totals?.totalCO2 || 0).toFixed(2)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* Detailed Calculation Steps */}
                <div className="space-y-3 mt-4">
                  {/* Step 2: Safety Factor - Clean Banking Style */}
                  <div className="bg-white rounded-lg border shadow-sm">
                    <div className="p-4 border-b border-gray-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center text-sm font-bold">2</span>
                          <h4 className="text-lg font-semibold text-gray-900">{currentLanguage === 'it' ? 'Deduzione Fattore di Sicurezza' : 'Safety Factor Deduction'}</h4>
                        </div>
                        <Button 
                          onClick={() => {
                            setDetailModalSection('safety');
                            setShowDetailModal(true);
                          }}
                          variant="ghost" size="sm" className="text-blue-600 hover:bg-blue-50">
                          <Info className="w-4 h-4 mr-1" />
                          EUFD2025-001 §7.2
                        </Button>
                      </div>
                    </div>
                    <div className="p-4 bg-orange-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <AlertTriangle className="w-5 h-5 text-orange-600" />
                          <div>
                            <p className="font-medium text-gray-900">{currentLanguage === 'it' ? '2% Margine di Sicurezza' : '2% Safety Margin'}</p>
                            <p className="text-sm text-gray-600">{currentLanguage === 'it' ? 'Protezione variabilità climatica' : 'Climate variability protection'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-orange-600">
                            -{((totals?.totalCO2 || 0) * 0.02).toFixed(4)} t
                          </p>
                          <p className="text-xs text-gray-500">{currentLanguage === 'it' ? 'Deduzione annuale' : 'Annual deduction'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Guarantee Fund - Clean Banking Style */}
                  <div className="bg-white rounded-lg border shadow-sm">
                    <div className="p-4 border-b border-gray-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center text-sm font-bold">3</span>
                          <h4 className="text-lg font-semibold text-gray-900">{currentLanguage === 'it' ? 'Allocazione Fondo di Garanzia' : 'Guarantee Fund Allocation'}</h4>
                        </div>
                        <Button 
                          onClick={() => {
                            setDetailModalSection('fund');
                            setShowDetailModal(true);
                          }}
                          variant="ghost" size="sm" className="text-blue-600 hover:bg-blue-50">
                          <Info className="w-4 h-4 mr-1" />
                          EUFD2025-001 §8.1
                        </Button>
                      </div>
                    </div>
                    <div className="p-4 bg-blue-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Shield className="w-5 h-5 text-blue-500" />
                          <div>
                            <p className="font-medium text-gray-900">{currentLanguage === 'it' ? '5% Riserva Assicurativa' : '5% Insurance Reserve'}</p>
                            <p className="text-sm text-gray-600">{currentLanguage === 'it' ? 'Fondo mitigazione rischi progetto' : 'Project risk mitigation fund'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold font-mono text-blue-600">
                            -{(((totals?.totalCO2 || 0) - (totals?.totalCO2 || 0) * 0.02) * 0.05).toFixed(4)} t
                          </p>
                          <p className="text-xs text-gray-500">{currentLanguage === 'it' ? 'Allocazione annuale' : 'Annual allocation'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Professional Calculation Summary - Styled like main page */}
                  <div className="bg-white rounded-lg border shadow-sm">
                    <div className="p-4">
                      <h4 className="text-lg font-semibold text-gray-900 mb-4">{currentLanguage === 'it' ? 'Riepilogo Calcolo' : 'Calculation Summary'}</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center py-1">
                          <span className="text-gray-700">Gross CO₂:</span>
                          <span className="font-mono text-base">{(totals?.totalCO2 || 0).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 text-red-600">
                          <span>- 2% {currentLanguage === 'it' ? 'Safety' : 'Safety'}:</span>
                          <span className="font-mono text-base">-{((totals?.totalCO2 || 0) * 0.02).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 text-blue-600">
                          <span>- 5% {currentLanguage === 'it' ? 'Guarantee' : 'Guarantee'}:</span>
                          <span className="font-mono text-base">-{(((totals?.totalCO2 || 0) - (totals?.totalCO2 || 0) * 0.02) * 0.05).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                        </div>
                        <div className="border-t pt-2">
                          <div className="flex justify-between items-center py-1 font-semibold">
                            <span>Net CO₂:</span>
                            <span className="font-mono text-base text-green-600">{(totals.totalCO2 - (totals.totalCO2 * 0.02) - ((totals.totalCO2 - (totals.totalCO2 * 0.02)) * 0.05)).toFixed(4)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Professional certificate section - Banking style */}
                    <div className="bg-gray-100 border-t border-gray-200 p-4 rounded-b-lg">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-sm text-gray-700 font-medium">{currentLanguage === 'it' ? 'CO₂ Certificabile Netto' : 'Net Certifiable CO₂'}</div>
                          <div className="text-xs text-gray-600 mt-1">{currentLanguage === 'it' ? 'Dopo tutte le deduzioni normative' : 'After all regulatory deductions'}</div>
                          <div className="text-xs text-gray-600 mt-2 font-medium">{currentLanguage === 'it' ? `Totale ${project.projectDurationYears} Anni` : `${project.projectDurationYears}-Year Total`}</div>
                          <div className="text-base font-bold text-gray-900 font-mono">{((totals.totalCO2 - (totals.totalCO2 * 0.02) - ((totals.totalCO2 - (totals.totalCO2 * 0.02)) * 0.05)) * project.projectDurationYears).toFixed(1)} t</div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-gray-900 font-mono">{(totals.totalCO2 - (totals.totalCO2 * 0.02) - ((totals.totalCO2 - (totals.totalCO2 * 0.02)) * 0.05)).toFixed(4)}</div>
                          <div className="text-sm text-gray-600">t CO₂/{currentLanguage === 'it' ? 'anno' : 'year'}</div>
                          <div className="text-xs text-gray-600 mt-2 font-medium">{currentLanguage === 'it' ? 'Certificati Carbonio' : 'Carbon Credits'}</div>
                          <div className="text-base font-bold text-gray-900 font-mono">{Math.round((totals.totalCO2 - (totals.totalCO2 * 0.02) - ((totals.totalCO2 - (totals.totalCO2 * 0.02)) * 0.05)) * 100) / 100}</div>
                        </div>
                      </div>
                    </div>

                    {/* Status section like reference */}
                    <div className="bg-yellow-50 p-3 border-t border-yellow-200">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 text-yellow-600">🔒</div>
                        <div className="text-sm text-yellow-800">
                          <span className="font-medium">{currentLanguage === 'it' ? 'Stato Certificazione' : 'Certification Status'}</span>
                        </div>
                      </div>
                      <div className="text-xs text-yellow-700 mt-1">
                        {currentLanguage === 'it' 
                          ? 'Certificati emessi dopo verifica EUFD2025-001 e monitoraggio'
                          : 'Certificates issued after successful EUFD2025-001 verification and monitoring'
                        }
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Project Compliance Information */}
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-gray-700">
                    {currentLanguage === 'it' ? 'Standard di Certificazione' : 'Certification Standard'}
                  </p>
                  <p className="text-xs text-gray-600">
                    EUFD2025-001 • ISO 14064-1:2018 • EU Regulation 2021/241
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-700">
                    {currentLanguage === 'it' ? 'Metodologia Applicata' : 'Applied Methodology'}
                  </p>
                  <p className="text-xs text-gray-600">
                    {currentLanguage === 'it' ? 'Calcolo differenziato per tipologia colturale' : 'Differentiated calculation by crop type'}
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Timeline Tab - PROFESSIONAL CERTIFICATION PROCESS */}
          <TabsContent value="timeline" className="space-y-6">
            {/* Header - Professional Banking Style */}
            <div className="bg-gradient-to-r from-slate-700 to-slate-800 text-white p-6 rounded-lg shadow-lg border border-slate-600">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold mb-1">
                    {currentLanguage === 'it' ? 'Processo di Certificazione' : 'Certification Process'}
                  </h2>
                  <p className="text-slate-300 text-sm font-mono">
                    EUFD2025-001 | ISO 14064-1:2018
                  </p>
                </div>
                <div className="bg-white/10 p-4 rounded-lg backdrop-blur-sm border border-white/20">
                  <Shield className="w-10 h-10" />
                </div>
              </div>
            </div>

            <Card className="shadow-xl border-2 border-slate-200">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="text-xl flex items-center gap-3">
                  <Award className="w-6 h-6 text-slate-700" />
                  {currentLanguage === 'it' ? 'Stato di Avanzamento' : 'Progress Status'}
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
                            {(() => {
                              const companyCreatedAt = (companyQuery.data as any)?.createdAt;
                              if (companyCreatedAt) {
                                const date = new Date(companyCreatedAt);
                                const formatted = date.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric'
                                });
                                const time = date.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                });
                                return `${formatted} ${time}`;
                              }
                              return 'N/A';
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 2: ASSET REGISTRATION */}
                <div className={`relative pl-8 pb-8 border-l-2 ${(companyQuery.data as any)?.assetsLocked ? 'border-emerald-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    (companyQuery.data as any)?.assetsLocked ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {(companyQuery.data as any)?.assetsLocked ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    (companyQuery.data as any)?.assetsLocked 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          (companyQuery.data as any)?.assetsLocked ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 2: Registrazione Patrimonio' : 'Phase 2: Asset Registration'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          (companyQuery.data as any)?.assetsLocked ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Registrazione di tutti i beni aziendali (Terreni, Fabbricati, Veicoli)'
                            : 'Recording and registration of all company assets (Land, Buildings, Vehicles)'}
                        </p>
                        {(companyQuery.data as any)?.assetsLocked ? (
                          <div className="flex items-center gap-2 text-sm">
                            <Badge className="bg-emerald-600 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'COMPLETATO' : 'COMPLETED'}
                            </Badge>
                            <span className="text-blue-700">•</span>
                            <span className="text-xs text-blue-600 font-mono">
                              {(() => {
                                const updatedAt = (companyQuery.data as any)?.updatedAt;
                                if (updatedAt) {
                                  const date = new Date(updatedAt);
                                  const formatted = date.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric'
                                  });
                                  const time = date.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  });
                                  return `${formatted} ${time}`;
                                }
                                return 'N/A';
                              })()}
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
                <div className={`relative pl-8 pb-8 border-l-2 ${(mitigationData as any)?.status === 'completed' ? 'border-emerald-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    (mitigationData as any)?.status === 'completed' ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {(mitigationData as any)?.status === 'completed' ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    (mitigationData as any)?.status === 'completed' 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-amber-50 border-amber-300'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          (mitigationData as any)?.status === 'completed' ? 'text-blue-900' : 'text-amber-900'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 3: Valutazione di Mitigazione' : 'Phase 3: Mitigation Assessment'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          (mitigationData as any)?.status === 'completed' ? 'text-blue-700' : 'text-amber-700'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Valutazione delle misure di compensazione e riduzione CO2'
                            : 'Assessment of compensation measures and CO2 reduction'}
                        </p>
                        {(mitigationData as any)?.status === 'completed' ? (
                          <div className="flex items-center gap-2 text-sm">
                            <Badge className="bg-emerald-600 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'COMPLETATO' : 'COMPLETED'}
                            </Badge>
                            <span className="text-blue-700">•</span>
                            <span className="text-xs text-blue-600 font-mono">
                              {(() => {
                                const updatedAt = (mitigationData as any)?.updatedAt || (mitigationData as any)?.completedAt;
                                if (updatedAt) {
                                  const date = new Date(updatedAt);
                                  const formatted = date.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric'
                                  });
                                  const time = date.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  });
                                  return `${formatted} ${time}`;
                                }
                                return '';
                              })()}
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
                                    const date = new Date(blockchainTimestamp);
                                    const formatted = date.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: 'numeric'
                                    });
                                    const time = date.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    });
                                    return `${formatted} ${time}`;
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
                                if ((companyQuery.data as any)?.unifiedCertificate) {
                                  setPreviewCertificate((companyQuery.data as any).unifiedCertificate);
                                  setShowBlockchainModal(true);
                                }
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
                  // Expected mandatory contracts: 11 (DICHIARAZIONE 1-8 + RICHIESTA 1-3 + MANDATO = 12, but DICH 2 is alternative to 3)
                  const EXPECTED_CONTRACTS = 11;
                  const allContractsSigned = contractsQuery.data && 
                    (contractsQuery.data as any[])?.length >= EXPECTED_CONTRACTS && 
                    (contractsQuery.data as any[])?.every((c: any) => c.status === 'fully_signed');
                  const signedCount = (contractsQuery.data as any[])?.filter((c: any) => c.status === 'fully_signed')?.length || 0;
                  const totalCount = EXPECTED_CONTRACTS;
                  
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
                                {(() => {
                                  const paidAt = project?.paymentConfirmedAt;
                                  if (paidAt) {
                                    const date = new Date(paidAt);
                                    const formatted = date.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: 'numeric'
                                    });
                                    const time = date.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'de-DE', {
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    });
                                    return `${formatted} ${time}`;
                                  }
                                  return '';
                                })()}
                              </span>
                            </div>
                            <Button 
                              size="sm"
                              variant="outline"
                              className="bg-blue-600 text-white hover:bg-blue-700 border-blue-700"
                              onClick={async () => {
                                try {
                                  const response = await fetch(`/api/carbon-farming-projects/${projectId}/certificate/preview`, {
                                    credentials: 'include'
                                  });
                                  if (response.ok) {
                                    const certData = await response.json();
                                    setPreviewCertificate(certData);
                                    setShowCertificatePreview(true);
                                  }
                                } catch (error) {
                                  console.error('Error loading certificate:', error);
                                }
                              }}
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

                {/* PHASE 7: DOCUMENT REVIEW (After Payment) */}
                <div className={`relative pl-8 pb-8 border-l-2 ${project?.paymentStatus === 'paid' ? 'border-blue-600' : 'border-slate-300'}`}>
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    project?.paymentStatus === 'paid' ? 'bg-blue-600 animate-pulse' : 'bg-slate-400'
                  }`}>
                    <Clock className="w-4 h-4 text-white" />
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    project?.paymentStatus === 'paid' 
                      ? 'bg-blue-50 border-blue-300' 
                      : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          project?.paymentStatus === 'paid' ? 'text-blue-900' : 'text-slate-500'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 7: Revisione Documentazione' : 'Phase 7: Document Review Process'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          project?.paymentStatus === 'paid' ? 'text-blue-700' : 'text-slate-500'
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
                          <Badge className="bg-slate-300 text-slate-700 font-mono text-xs">
                            {currentLanguage === 'it' ? 'DISPONIBILE DOPO IL PAGAMENTO' : 'AVAILABLE AFTER PAYMENT'}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* PHASE 8: FINAL CERTIFICATION by Sole und Salute */}
                <div className="relative pl-8">
                  <div className={`absolute -left-3 top-0 w-6 h-6 rounded-full flex items-center justify-center ${
                    (project as any)?.finalCertificateIssuedAt ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}>
                    {(project as any)?.finalCertificateIssuedAt ? (
                      <CheckCircle className="w-4 h-4 text-white" />
                    ) : (
                      <Clock className="w-4 h-4 text-white" />
                    )}
                  </div>
                  <div className={`p-4 rounded-lg border ${
                    (project as any)?.finalCertificateIssuedAt 
                      ? 'bg-emerald-50 border-emerald-300' 
                      : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className={`font-bold text-lg mb-1 ${
                          (project as any)?.finalCertificateIssuedAt ? 'text-emerald-900' : 'text-slate-600'
                        }`}>
                          {currentLanguage === 'it' ? 'Fase 8: Certificazione Finale' : 'Phase 8: Final Certification'}
                        </h3>
                        <p className={`text-sm mb-2 ${
                          (project as any)?.finalCertificateIssuedAt ? 'text-emerald-700' : 'text-slate-500'
                        }`}>
                          {currentLanguage === 'it' 
                            ? 'Certificazione finale da parte di Sole und Salute'
                            : 'Final certification by Sole and Salute'}
                        </p>
                        {(project as any)?.finalCertificateIssuedAt ? (
                          <div className="flex items-center gap-3">
                            <Badge className="bg-emerald-700 text-white font-mono text-xs">
                              {currentLanguage === 'it' ? 'CERTIFICATO' : 'CERTIFIED'}
                            </Badge>
                            <span className="text-xs text-emerald-600 font-mono">
                              {(() => {
                                const finalCertDate = (project as any)?.finalCertificateIssuedAt;
                                if (finalCertDate) {
                                  const date = new Date(finalCertDate);
                                  const formatted = date.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric'
                                  });
                                  const time = date.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'en-GB', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  });
                                  return `${formatted} ${time}`;
                                }
                                return 'N/A';
                              })()}
                            </span>
                          </div>
                        ) : (
                          <Badge className="bg-slate-300 text-slate-700 font-mono text-xs">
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
                                className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                onClick={() => {
                                  navigate(`/certification/${projectId}?type=carbon_farming`);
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

          {/* Contracts Tab - Complete Document System Carbon Farming */}
          <TabsContent value="contracts" className="space-y-6">

            {/* Section 1: Dichiarazioni Carbon Farming (7 Documents) - Always show UI even if no contracts */}
            <Card className="border-2 border-emerald-200">
                <CardHeader className="bg-gradient-to-r from-emerald-50 to-green-50">
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center">
                      <FileSignature className="w-5 h-5 mr-2 text-emerald-600" />
                      {currentLanguage === 'it' ? 'Dichiarazioni Obbligatorie Carbon Farming EUFD2025-001' : 'Mandatory Carbon Farming Declarations EUFD2025-001'}
                    </div>
                    <Badge className="bg-red-100 text-red-700">
                      {currentLanguage === 'it' ? 'OBBLIGATORIO' : 'REQUIRED'}
                    </Badge>
                  </CardTitle>
                <CardDescription>
                  {currentLanguage === 'it' 
                    ? 'Il titolare deve firmare digitalmente tutte le dichiarazioni per procedere con la certificazione Carbon Farming'
                    : 'The owner must digitally sign all declarations to proceed with Carbon Farming certification'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
                {/* Phase 1: Initial Carbon Farming Declarations */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-lg">
                      {currentLanguage === 'it' ? 'Fase 1: Dichiarazioni Iniziali' : 'Phase 1: Initial Declarations'}
                    </h3>
                    <Badge className="bg-blue-100 text-blue-700">
                      {(() => {
                        // FIXED: Dynamic total based on farmingMethod (conventional uses dich-2, organic uses dich-3)
                        const isOrganic = project?.farmingMethod === 'organic';
                        const phase1Types = isOrganic 
                          ? ['cf-dichiarazione-1', 'cf-dichiarazione-3', 'cf-dichiarazione-4', 'cf-dichiarazione-5', 'cf-dichiarazione-6', 'cf-dichiarazione-7', 'cf-richiesta-1', 'cf-richiesta-2', 'cf-richiesta-3', 'cf-mandato']
                          : ['cf-dichiarazione-1', 'cf-dichiarazione-2', 'cf-dichiarazione-4', 'cf-dichiarazione-5', 'cf-dichiarazione-6', 'cf-dichiarazione-7', 'cf-richiesta-1', 'cf-richiesta-2', 'cf-richiesta-3', 'cf-mandato'];
                        
                        const phase1Contracts = (contractsQuery.data as any[])?.filter((c: any) => {
                          const templateType = c.contractData?.templateType || c.templateType;
                          return phase1Types.includes(templateType);
                        }) || [];
                        const signedCount = phase1Contracts.filter((c: any) => c.status === 'fully_signed').length;
                        const totalCount = phase1Types.length;
                        return `${signedCount}/${totalCount} ${currentLanguage === 'it' ? 'Firmati' : 'Signed'}`;
                      })()}
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    {/* Declaration 1: Project Duration */}
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-1')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-1') === 'signed' ? 'bg-green-100 text-green-600' :
                            getDocumentStatus('cf-dichiarazione-1') === 'partial' ? 'bg-yellow-100 text-yellow-600' :
                            getDocumentStatus('cf-dichiarazione-1') === 'generated' ? 'bg-blue-100 text-blue-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-1') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 1 - RISPETTO PIANO DI COLTIVAZIONE</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Di impegnarsi a rispettare il piano di coltivazione agraria di tutte le colture indicate e per tutte le annualità previste nel progetto di compensazione ambientale'
                                : 'Commitment to respect the agricultural cultivation plan for all indicated crops and for all years provided in the environmental compensation project'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-1') === 'signed' ? (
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-1')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-1') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-1');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-1')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 2: DAF Tradizionale - Only for CONVENTIONAL farming */}
                    {project?.farmingMethod !== 'organic' && (
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-2')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-2') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-2') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 2 - RISPETTO STANDARDS CARBON FARMING</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al rispetto del Reg. UE 2024/3012, ISO 14064, Carbon Farming standards e standard FAGRI'
                                : 'Commitment to respect Reg. EU 2024/3012, ISO 14064, Carbon Farming standards and FAGRI standards'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-2') === 'signed' ? (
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-2')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-2') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-2');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-2')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    )}

                    {/* Declaration 3: DAF Biologico - Only for ORGANIC farming */}
                    {project?.farmingMethod === 'organic' && (
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-3')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-3') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-3') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 3 - IMPEGNO OSSERVANZA DAF BIOLOGICO</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al rispetto del Disciplinare di Allevamento Figri per la produzione biologica'
                                : 'Commitment to respect FAGRI Breeding Guidelines for organic production'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-3') === 'signed' ? (
                                <Badge className="bg-green-100 text-green-700 text-xs">
                                  ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                </Badge>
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-3')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-3') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-3');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-3')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    )}

                    {/* Declaration 4: IMPEGNO RISPETTO NORMATIVE E STANDARDS */}
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-4')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-4') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-4') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 4 - IMPEGNO RISPETTO NORMATIVE E STANDARDS</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al rispetto di tutte le normative nazionali e internazionali di riferimento'
                                : 'Commitment to comply with all relevant national and international regulations'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-4') === 'signed' ? (
                                <Badge className="bg-green-100 text-green-700 text-xs">
                                  ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                </Badge>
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-4')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-4') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-4');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-4')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 5: IMPEGNO RISPETTO VISITE ISPETTIVE */}
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-5')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-5') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-5') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 5 - IMPEGNO RISPETTO VISITE ISPETTIVE</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al rispetto delle visite ispettive dell\'ODC durante il periodo di validità'
                                : 'Commitment to respect ODC inspection visits during validity period'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-5') === 'signed' ? (
                                <Badge className="bg-green-100 text-green-700 text-xs">
                                  ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                </Badge>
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-5')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-5') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-5');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-5')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 6: IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C. */}
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-6')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-6') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-6') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 6 - IMPEGNO VERSAMENTO COSTI E COMPETENZE O.D.C.</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al versamento dei costi e delle competenze previste dall\'ODC durante il periodo di validità del progetto'
                                : 'Commitment to pay ODC costs and fees during the project validity period'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-6') === 'signed' ? (
                                <Badge className="bg-green-100 text-green-700 text-xs">
                                  ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                </Badge>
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-6')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-6') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-6');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-6')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 7: IMPEGNO VERSAMENTO ONERI ISTRUTTORI */}
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-7')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-7') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-7') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 7 - IMPEGNO VERSAMENTO ONERI ISTRUTTORI</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Impegno al versamento a favore di FAGRI DIGITAL degli oneri di istruttoria per la certificazione di conformità'
                                : 'Commitment to pay FAGRI DIGITAL instruction fees for conformity certification'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-7') === 'signed' ? (
                                <Badge className="bg-green-100 text-green-700 text-xs">
                                  ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                </Badge>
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-7')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-7') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-7');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-7')}
                            >
                              <FileSignature className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Firma Digitale' : 'Digital Sign'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Declaration 8: TITOLARITA' DEI TERRENI */}
                    <div className={`${getDocumentBorderClass('cf-dichiarazione-8')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mt-1 ${
                            getDocumentStatus('cf-dichiarazione-8') === 'signed' ? 'bg-green-100 text-green-600' :
                            'bg-gray-100 text-gray-400'
                          }`}>
                            {getDocumentStatus('cf-dichiarazione-8') === 'signed' ? 
                              <CheckCircle className="w-5 h-5" /> :
                              <AlertCircle className="w-5 h-5" />
                            }
                          </div>
                          <div className="flex-1">
                            <h4 className="font-medium">DICHIARAZIONE 8 - TITOLARITA' DEI TERRENI</h4>
                            <p className="text-sm text-gray-600 mt-1">
                              {currentLanguage === 'it' 
                                ? 'Dichiarazione di essere possessore ed utilizzatore dei terreni come da Atti registrati'
                                : 'Declaration of land ownership and usage as per registered deeds'
                              }
                            </p>
                            <div className="flex items-center space-x-4 mt-2">
                              {getDocumentStatus('cf-dichiarazione-8') === 'signed' ? (
                                <Badge className="bg-green-100 text-green-700 text-xs">
                                  ✓ {currentLanguage === 'it' ? 'Firmato Digitalmente' : 'Digitally Signed'}
                                </Badge>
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
                            disabled={isContractLoading}
                            onClick={() => handleViewContract('cf-dichiarazione-8')}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                          </Button>
                          {getDocumentStatus('cf-dichiarazione-8') === 'signed' ? (
                            <Button 
                              size="sm" 
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => {
                                const contract = getContractByType('cf-dichiarazione-8');
                                if (contract) {
                                  window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                                }
                              }}
                            >
                              <Download className="w-3 h-3 mr-1" />
                              {currentLanguage === 'it' ? 'Download' : 'Download'}
                            </Button>
                          ) : (
                            <Button 
                              size="sm" 
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              disabled={isContractLoading}
                              onClick={() => handleSignDocument('cf-dichiarazione-8')}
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

              </CardContent>
            </Card>

            {/* RICHIESTE FORMALI CARBON FARMING */}
            <Card className="border-2 border-purple-200">
              <CardHeader className="bg-gradient-to-r from-purple-50 to-indigo-50">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <FileText className="w-5 h-5 mr-2 text-purple-600" />
                    {currentLanguage === 'it' ? 'Richieste Formali Carbon Farming' : 'Formal Carbon Farming Requests'}
                  </div>
                  <Badge className="bg-purple-100 text-purple-700">
                    {currentLanguage === 'it' ? 'RICHIESTE' : 'REQUESTS'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {currentLanguage === 'it' 
                    ? 'Richieste formali per certificazione Carbon Farming, emissione carbon credits e pubblicazione registro pubblico'
                    : 'Formal requests for Carbon Farming certification, carbon credits issuance and registry publication'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                {/* Richiesta 1: FAGRI Conformity */}
                <div className={`${getDocumentBorderClass('cf-richiesta-1')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mt-1">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">RICHIESTA 1 - Certificazione Carbon Farming FAGRI</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Richiesta certificazione di conformità del progetto Carbon Farming a FAGRI DIGITAL'
                            : 'Request for Carbon Farming project conformity certification to FAGRI DIGITAL'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('cf-richiesta-1') === 'signed' ? (
                            <span className="text-xs text-green-600">
                              {currentLanguage === 'it' ? 'Firmato digitalmente' : 'Digitally Signed'}
                            </span>
                          ) : (
                            <span className="text-xs text-orange-600">
                              {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        disabled={isContractLoading}
                        onClick={() => handleViewContract('cf-richiesta-1')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('cf-richiesta-1') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('cf-richiesta-1');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                          disabled={isContractLoading}
                          onClick={() => handleSignDocument('cf-richiesta-1')}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma Richiesta' : 'Sign Request'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Richiesta 2: Carbon Credits */}
                <div className={`${getDocumentBorderClass('cf-richiesta-2')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center mt-1">
                        <Leaf className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">RICHIESTA 2 - Emissione Carbon Credits</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Richiesta per l\'emissione di Carbon Credits certificati per il progetto Carbon Farming'
                            : 'Request for issuance of certified Carbon Credits for Carbon Farming project'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('cf-richiesta-2') === 'signed' ? (
                            <span className="text-xs text-green-600">
                              {currentLanguage === 'it' ? 'Firmato digitalmente' : 'Digitally Signed'}
                            </span>
                          ) : (
                            <span className="text-xs text-orange-600">
                              {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        disabled={isContractLoading}
                        onClick={() => handleViewContract('cf-richiesta-2')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('cf-richiesta-2') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('cf-richiesta-2');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          disabled={isContractLoading}
                          onClick={() => handleSignDocument('cf-richiesta-2')}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma Richiesta' : 'Sign Request'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Richiesta 3: Registry Publication */}
                <div className={`${getDocumentBorderClass('cf-richiesta-3')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mt-1">
                        <Globe className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">RICHIESTA 3 - Pubblicazione Registro Pubblico</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Richiesta per la pubblicazione del progetto Carbon Farming nel registro pubblico'
                            : 'Request for publication of Carbon Farming project in public registry'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('cf-richiesta-3') === 'signed' ? (
                            <span className="text-xs text-green-600">
                              {currentLanguage === 'it' ? 'Firmato digitalmente' : 'Digitally Signed'}
                            </span>
                          ) : (
                            <span className="text-xs text-orange-600">
                              {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        disabled={isContractLoading}
                        onClick={() => handleViewContract('cf-richiesta-3')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('cf-richiesta-3') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('cf-richiesta-3');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-purple-600 hover:bg-purple-700 text-white text-xs"
                          disabled={isContractLoading}
                          onClick={() => handleSignDocument('cf-richiesta-3')}
                        >
                          <FileSignature className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Firma Richiesta' : 'Sign Request'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* CONTRATTO DI MANDATO SECTION */}
            <Card className="border-2 border-orange-200">
              <CardHeader className="bg-gradient-to-r from-orange-50 to-red-50">
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center">
                    <FileSignature className="w-5 h-5 mr-2 text-orange-600" />
                    {currentLanguage === 'it' ? 'Contratto di Mandato' : 'Collection Contract'}
                  </div>
                  <Badge className="bg-orange-100 text-orange-700">
                    {currentLanguage === 'it' ? 'CONTRATTO' : 'CONTRACT'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {currentLanguage === 'it' 
                    ? 'Contratto di mandato all\'incasso senza rappresentanza per la gestione dei crediti di carbonio'
                    : 'Collection contract without representation for carbon credit management'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-6">
                {/* Contratto Mandato: Collection Contract */}
                <div className={`${getDocumentBorderClass('cf-mandato')} rounded-lg p-4 hover:bg-gray-50 transition-all duration-300`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center mt-1">
                        <FileSignature className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">CONTRATTO DI MANDATO ALL'INCASSO</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          {currentLanguage === 'it' 
                            ? 'Contratto di mandato all\'incasso senza rappresentanza per la gestione e l\'incasso dei crediti di carbonio certificati'
                            : 'Collection contract without representation for management and collection of certified carbon credits'
                          }
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          {getDocumentStatus('cf-mandato') === 'signed' ? (
                            <span className="text-xs text-green-600">
                              {currentLanguage === 'it' ? 'Firmato digitalmente' : 'Digitally Signed'}
                            </span>
                          ) : (
                            <span className="text-xs text-orange-600">
                              {currentLanguage === 'it' ? 'In attesa di firma' : 'Pending signature'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-xs"
                        disabled={isContractLoading}
                        onClick={() => handleViewContract('cf-mandato')}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                      </Button>
                      {getDocumentStatus('cf-mandato') === 'signed' ? (
                        <Button 
                          size="sm" 
                          className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          onClick={() => {
                            const contract = getContractByType('cf-mandato');
                            if (contract) {
                              window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                            }
                          }}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          {currentLanguage === 'it' ? 'Download' : 'Download'}
                        </Button>
                      ) : (
                        <Button 
                          size="sm" 
                          className="bg-orange-600 hover:bg-orange-700 text-white text-xs"
                          disabled={isContractLoading}
                          onClick={() => handleSignDocument('cf-mandato')}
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



          </TabsContent>
        </Tabs>
      </div>

      {/* Parcel Form Dialog */}
      <Dialog open={showParcelForm} onOpenChange={setShowParcelForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingParcel ? t.editParcel : t.addParcel}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">{t.foglio} *</label>
                <Input value={formData.foglio} onChange={(e) => setFormData({...formData, foglio: e.target.value})} />
              </div>
              <div>
                <label className="text-sm font-medium">{t.particella} *</label>
                <Input value={formData.particella} onChange={(e) => setFormData({...formData, particella: e.target.value})} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">{t.comune} *</label>
                <Input 
                  value={formData.comune} 
                  onChange={(e) => setFormData({...formData, comune: e.target.value})}
                  onBlur={() => fetchGpsCoordinates(formData.comune, formData.provincia)}
                />
              </div>
              <div>
                <label className="text-sm font-medium">{t.provincia} *</label>
                <Input 
                  value={formData.provincia} 
                  onChange={(e) => setFormData({...formData, provincia: e.target.value.toUpperCase()})}
                  onBlur={() => fetchGpsCoordinates(formData.comune, formData.provincia)}
                  placeholder="es. MI, RO, TO"
                  maxLength={2}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">{t.superficie} (ha) *</label>
                <Input type="number" step="0.01" value={formData.superficie}
                  onChange={(e) => setFormData({...formData, superficie: parseFloat(e.target.value) || 0})} />
              </div>
              <div>
                <label className="text-sm font-medium">{t.cropType} *</label>
                <Combobox
                  value={formData.cultivationType}
                  onValueChange={(value) => setFormData({...formData, cultivationType: value})}
                  placeholder={t.selectCropType}
                  searchPlaceholder={currentLanguage === 'it' ? 'Cerca coltura...' : 'Search crop...'}
                  emptyText={currentLanguage === 'it' ? 'Nessuna coltura trovata.' : 'No crop found.'}
                  options={cropCatalog.api.isReady 
                    ? convertCropsToComboboxOptions(cropCatalog.api.crops, currentLanguage)
                    : convertCropsToComboboxOptions(getEssentialCropsFromCatalog(), currentLanguage)
                  }
                />
              </div>
            </div>

            {/* Asset Selection Section */}
            <div className="space-y-2">
              <label className="text-sm font-medium">
                {currentLanguage === 'it' ? '🏞️ Terreno Associato' : '🏞️ Associated Land'}
              </label>
              <div className="flex items-center gap-2">
                {formData.assetId ? (
                  <div className="flex-1 p-2 bg-green-50 border border-green-200 rounded-lg">
                    <span className="text-sm text-green-700">
                      {(() => {
                        const selectedAsset = availableTerreni.find((t: any) => t.id === formData.assetId);
                        return selectedAsset ? 
                          `${selectedAsset.comune}, Foglio ${selectedAsset.foglio} Particella ${selectedAsset.particella}` :
                          currentLanguage === 'it' ? 'Terreno selezionato' : 'Land selected';
                      })()} 
                    </span>
                  </div>
                ) : (
                  <div className="flex-1 p-2 bg-gray-50 border border-gray-200 rounded-lg">
                    <span className="text-sm text-gray-500">
                      {currentLanguage === 'it' ? 'Nessun terreno selezionato' : 'No land selected'}
                    </span>
                  </div>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAssetSelector(true)}
                  className="border-green-500 text-green-600 hover:bg-green-50"
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'Seleziona Terreno' : 'Select Land'}
                </Button>
              </div>
              
              {/* Tree Input Section for PER_PLANT_CROPS */}
              <TreeInputSection
                formData={{
                  cultivationType: formData.cultivationType,
                  superficie: formData.superficie,
                  plantCount: formData.plantCount || 0
                }}
                onFormDataChange={(updates) => {
                  setFormData(prev => ({ ...prev, ...updates }));
                }}
                currentLanguage={currentLanguage}
              />
            </div>

            <div>
              <label className="text-sm font-medium">{t.notes}</label>
              <Input value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowParcelForm(false)}>
                <X className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
              </Button>
              <Button onClick={handleSaveParcel} className="bg-emerald-600 hover:bg-emerald-700">
                <Save className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Salva' : 'Save'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Audit Modal */}
      <Dialog open={showAuditModal} onOpenChange={setShowAuditModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <div ref={auditModalContentRef}>
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle className="flex items-center gap-2">
                  <Info className="w-5 h-5 text-blue-500" />
                  {currentLanguage === 'it' ? 'Dettagli Audit Parcella' : 'Parcel Audit Details'}
                </DialogTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportAsPNG}
                  disabled={isExportingPNG}
                  className={`flex items-center gap-2 transition-all duration-300 ${isExportingPNG ? 'bg-blue-50 border-blue-300' : ''}`}
                >
                  {isExportingPNG ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-blue-200 border-t-blue-600"></div>
                      <span className="text-blue-600 font-medium">
                        {currentLanguage === 'it' ? 'Creazione PNG in corso...' : 'Creating PNG...'}
                      </span>
                      <div className="flex space-x-1 ml-2">
                        <div className="w-1 h-1 bg-blue-600 rounded-full animate-bounce"></div>
                        <div className="w-1 h-1 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-1 h-1 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Salva PNG' : 'Save PNG'}
                    </>
                  )}
                </Button>
              </div>
            </DialogHeader>
            
            {selectedParcelForAudit && (() => {
              // Get live parcel data from React Query cache
              const currentParcel = dbParcels?.find(p => p.id.toString() === selectedParcelForAudit.parcelId?.toString());
              
              // ✅ TRANSPARENCY FIX: Show ALL project parcels (each parcel = 1 Excel row)
              // This gives 1:1 visibility into the original data until new import system is used
              const currentParcelDetails: any[] = dbParcels?.map((p: any, idx: number) => {
                // ✅ CRITICAL FIX: Legacy pipe-separated notes format is DEPRECATED
                const legacyNotes = (p.notes && p.notes.includes('|')) ? p.notes.split('|') : null;
                return {
                  originalRowNumber: idx + 1,
                  foglio: p.cadastralReference?.match(/F\.(\d+)/)?.[1] || '-',
                  particella: p.parcelNumber?.toString() || p.cadastralReference?.match(/P\.(\d+)/)?.[1] || '-',
                  comune: p.comune || p.cadastral?.comune || (legacyNotes?.[0]) || '-',
                  macrouso: p.cropType || '-',
                  qualita: p.provincia || p.cadastral?.provincia || (legacyNotes?.[1]) || '-',
                  destinazione: '-',
                  varieta: '-',
                  conduzione: '-',
                  superficieCatastale: Number(p.surfaceHa) * 10000,
                  superficieUtile: Number(p.surfaceHa) * 10000,
                  co2Absorption: Number(p.annualCO2Absorption) || 0
                };
              }) || [];
              
              const totalProjectParcels = dbParcels?.length || 0;
              const isExcelImported = totalProjectParcels > 50;
              
              if (!currentParcel) {
                return (
                  <div className="text-center py-8 text-gray-500">
                    {currentLanguage === 'it' ? 'Caricamento dati Particella...' : 'Loading parcel data...'}
                  </div>
                );
              }
              
              // Convert parcel to consistent format using live data
              // ✅ CRITICAL FIX: Legacy pipe-separated notes format is DEPRECATED
              const legacyNotes = (currentParcel.notes && currentParcel.notes.includes('|')) ? currentParcel.notes.split('|') : null;
              const parcel = {
                id: currentParcel.id.toString(),
                foglio: currentParcel.cadastralReference?.match(/F\.(\d+)/)?.[1] || currentParcel.cadastral?.foglio || currentParcel.foglio || '',
                particella: currentParcel.parcelNumber?.toString() || currentParcel.cadastralReference?.match(/P\.(\d+)/)?.[1] || currentParcel.cadastral?.particella || currentParcel.particella || '',
                subalterno: currentParcel.cadastralReference?.match(/S\.(\d+)/)?.[1] || currentParcel.cadastral?.subalterno || currentParcel.subalterno || '',
                // ✅ Use DB fields FIRST, fallback to legacy notes format only if needed
                comune: currentParcel.comune || currentParcel.cadastral?.comune || (legacyNotes?.[0]) || '',
                provincia: currentParcel.provincia || currentParcel.cadastral?.provincia || (legacyNotes?.[1]) || '',
                localita: currentParcel.localita || currentParcel.cadastral?.localita || '',
                superficie: Number(currentParcel.surfaceHa) || 0,
                cultivationType: currentParcel.cropType || 'frumento',
                latitude: currentParcel.gpsLat || currentParcel.latitude,
                longitude: currentParcel.gpsLon || currentParcel.longitude,
                gpsLat: currentParcel.gpsLat || currentParcel.latitude,
                gpsLon: currentParcel.gpsLon || currentParcel.longitude,
                googleMapsUrl: currentParcel.googleMapsUrl,
                // ✅ Use actual notes field, NOT legacy pipe-separated format
                notes: legacyNotes ? (legacyNotes[2] || '') : (currentParcel.notes || ''),
                annualCO2: Number(currentParcel.annualCO2Absorption) || 0,
                carbonCredits: Number(currentParcel.annualCO2Absorption) || 0
              };
              
              return (
              <div className="space-y-6">
              {/* Tabbed Interface for Details and Map */}
              <Tabs value={parcelModalActiveTab} onValueChange={setParcelModalActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-gray-100 p-1 rounded-lg">
                  <TabsTrigger 
                    value="details" 
                    data-testid="tab-parcel-details"
                    className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-gray-200 rounded-md transition-all duration-200 font-medium hover:bg-gray-50 px-4 py-2"
                  >
                    <Info className="w-4 h-4 mr-2" />
                    {currentLanguage === 'it' ? 'Dettagli' : 'Details'}
                  </TabsTrigger>
                  <TabsTrigger 
                    value="audit" 
                    data-testid="tab-parcel-audit"
                    className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-gray-200 rounded-md transition-all duration-200 font-medium hover:bg-gray-50 px-4 py-2"
                  >
                    <Shield className="w-4 h-4 mr-2" />
                    {currentLanguage === 'it' ? 'Audit' : 'Audit'}
                  </TabsTrigger>
                  <TabsTrigger 
                    value="panoramica" 
                    data-testid="tab-parcel-panoramica"
                    className="data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-gray-200 rounded-md transition-all duration-200 font-medium hover:bg-gray-50 px-4 py-2"
                  >
                    <MapPin className="w-4 h-4 mr-2" />
                    {currentLanguage === 'it' ? 'Panoramica' : 'Map View'}
                  </TabsTrigger>
                </TabsList>

                {/* Details Tab */}
                <TabsContent value="details" className="space-y-6 mt-4">
              {/* Parcel Basic Info */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-sm mb-3 text-gray-700">
                  {currentLanguage === 'it' ? 'Informazioni Parcella' : 'Parcel Information'}
                </h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Riferimento:' : 'Reference:'}</span>
                    <span className="ml-2 font-medium">
                      Foglio {parcel.foglio} • Part. {parcel.particella}
                      {parcel.subalterno && ` • Sub. ${parcel.subalterno}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Comune:' : 'Municipality:'}</span>
                    <span className="ml-2 font-medium">{parcel.comune}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Tipo Coltura:' : 'Crop Type:'}</span>
                    <span className="ml-2 font-medium">
                      {getCropLabel(parcel.cultivationType, currentLanguage) || parcel.cultivationType}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'CO₂ Totale Annuo:' : 'Total Annual CO₂:'}</span>
                    <span className="ml-2 font-bold text-green-600">
                      {Number(parcel.annualCO2 || 0).toFixed(3)} t
                    </span>
                  </div>
                </div>
              </div>


              {/* Original Excel Rows */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold text-sm mb-3 text-blue-900">
                   {currentLanguage === 'it' ? 'Righe Excel Originali' : 'Original Excel Rows'}
                  <span className="ml-2 text-xs font-normal text-blue-700">
                    ({auditInfo?.auditBatches?.reduce((total, batch) => total + batch.rowCount, 0) || 0} {currentLanguage === 'it' ? 'righe' : 'rows'})
                  </span>
                  {auditInfo?.auditBatches && auditInfo.auditBatches?.length > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        // Download the most recent original Excel file
                        const latestBatch = auditInfo.auditBatches[0];
                        try {
                          const response = await fetch(`/api/carbon-farming-projects/${projectId}/download-original-excel/${latestBatch.id}`);
                          if (response.ok) {
                            const blob = await response.blob();
                            const url = window.URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = latestBatch.fileName || `carbon-farming-import-${latestBatch.id}.xlsx`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            window.URL.revokeObjectURL(url);
                          } else {
                            console.error('Download failed:', response.status);
                            alert(currentLanguage === 'it' 
                              ? `Download fallito! Errore del server ${response.status}. Il file Excel potrebbe non essere stato caricato correttamente.`
                              : `Download failed! Server error ${response.status}. The Excel file may not have been uploaded correctly.`
                            );
                          }
                        } catch (error) {
                          console.error('Download error:', error);
                          alert(`Download Error: ${error}`);
                        }
                      }}
                      className="ml-2 text-xs border-blue-200 text-blue-700 hover:bg-blue-50"
                      data-testid="button-download-excel-details"
                    >
                      <Download className="w-3 h-3 mr-1" />
                      {currentLanguage === 'it' ? 'Scarica' : 'Download'}
                    </Button>
                  )}
                </h3>
                
                {currentParcelDetails.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs bg-white rounded-lg overflow-hidden">
                      <thead className="bg-blue-100">
                        <tr>
                          <th className="px-2 py-2 text-left">#</th>
                          <th className="px-2 py-2 text-left">Macrouso</th>
                          <th className="px-2 py-2 text-left">Qualità</th>
                          <th className="px-2 py-2 text-left">Destinazione</th>
                          <th className="px-2 py-2 text-left">Varietà</th>
                          <th className="px-2 py-2 text-left">Conduzione</th>
                          <th className="px-2 py-2 text-right">Sup. Cat. (m²)</th>
                          <th className="px-2 py-2 text-right">Sup. Cat. (ha)</th>
                          <th className="px-2 py-2 text-right">Sup. Utile (m²)</th>
                          <th className="px-2 py-2 text-right">Sup. Utile (ha)</th>
                          <th className="px-2 py-2 text-right">CO₂ (t)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {currentParcelDetails.map((detail: any, idx: number) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-2 py-2 text-center">
                              <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-bold">
                                {detail.originalRowNumber || (idx + 1)}
                              </span>
                            </td>
                            <td className="px-2 py-2">{detail.macrouso || '-'}</td>
                            <td className="px-2 py-2">{detail.qualita || '-'}</td>
                            <td className="px-2 py-2">{detail.destinazione || '-'}</td>
                            <td className="px-2 py-2">{detail.varieta || '-'}</td>
                            <td className="px-2 py-2">{detail.conduzione || '-'}</td>
                            <td className="px-2 py-2 text-right">{parseFloat(detail.superficieCatastale || 0).toFixed(2)}</td>
                            <td className="px-2 py-2 text-right font-medium">{(parseFloat(detail.superficieCatastale || 0) / 10000).toFixed(4)}</td>
                            <td className="px-2 py-2 text-right">{parseFloat(detail.superficieUtile || 0).toFixed(2)}</td>
                            <td className="px-2 py-2 text-right font-medium">{((parseFloat(detail.superficieUtile || 0) > 0 ? parseFloat(detail.superficieUtile || 0) : parseFloat(detail.superficieCatastale || 0)) / 10000).toFixed(4)}</td>
                            <td className="px-2 py-2 text-right">
                              <div className="font-medium text-green-600">
                                {parseFloat(detail.co2Absorption || 0).toFixed(4)}
                              </div>
                              <div className="text-[10px] text-gray-500">
                                {((parseFloat(detail.superficieUtile || 0) > 0 ? parseFloat(detail.superficieUtile || 0) : parseFloat(detail.superficieCatastale || 0)) / 10000).toFixed(4)} × {
                                  (() => {
                                    return safeCO2BaseRate(parcel.cultivationType).toFixed(1);
                                  })()
                                }
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="bg-white p-6 rounded-lg border border-green-200 text-center">
                    <div className="text-green-600 mb-2">
                      {auditInfo?.auditBatches && auditInfo.auditBatches?.length > 0 ? (
                        <>✅ {currentLanguage === 'it' ? 'Audit Excel Disponibile' : 'Excel Audit Available'}</>
                      ) : isExcelImported ? (
                        <>⚠️ {currentLanguage === 'it' ? 'Dati Excel non dettagliati' : 'Excel data not detailed'}</>
                      ) : (
                        <>📋 {currentLanguage === 'it' ? 'Dati inseriti manualmente' : 'Manual data entry'}</>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      {auditInfo?.auditBatches && auditInfo.auditBatches?.length > 0 ? (
                        <>
                          {currentLanguage === 'it' 
                            ? 'File Excel originale trovato con audit completo. Clicca sul tab "Audit" per vedere i dettagli dell\'importazione.'
                            : 'Original Excel file found with complete audit trail. Click on "Audit" tab to see import details.'
                          }
                          <br />
                          <button 
                            onClick={() => {
                              console.log('✅ Switching to audit tab using React state');
                              setParcelModalActiveTab('audit');
                            }}
                            className="mt-2 text-blue-600 hover:text-blue-800 underline font-medium"
                          >
                            {currentLanguage === 'it' ? '→ Vai all\'Audit' : '→ Go to Audit'}
                          </button>
                        </>
                      ) : isExcelImported ? (
                        currentLanguage === 'it' 
                          ? 'I dati sono stati importati da Excel, ma il sistema non ha memorizzato i dettagli delle righe originali. Vengono mostrati i dati di base della Particella.'
                          : 'Data was imported from Excel, but the system did not store the original row details. Basic parcel data is shown.'
                      ) : (
                        currentLanguage === 'it' 
                          ? 'Questa Particella è stata aggiunta manualmente (non tramite Excel). I dati sono basati sui valori principali del parcel.'
                          : 'This parcel was added manually (not via Excel). Data is based on the main parcel values.'
                      )}
                    </p>
                  </div>
                )}
              </div>

              {/* CO2 Calculation Details */}
              <div className="bg-green-50 p-4 rounded-lg">
                <h3 className="font-semibold text-sm mb-3 text-green-900">
                  🧮 {currentLanguage === 'it' ? 'Dettagli Calcolo CO₂' : 'CO₂ Calculation Details'}
                </h3>
                <div className="space-y-3">
                  {/* Surface Calculation */}
                  <div className="bg-white p-3 rounded border border-green-200">
                    <div className="text-xs font-medium text-gray-700 mb-2">
                      {currentLanguage === 'it' ? '1. Superficie Totale' : '1. Total Surface'}
                    </div>
                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-gray-600">{currentLanguage === 'it' ? 'Superficie Catastale:' : 'Cadastral Surface:'}</span>
                        <span className="ml-2 font-mono">
                          {(Number(parcel.superficie) * 10000).toFixed(2)} m²
                        </span>
                        <span className="ml-2 text-gray-500">=</span>
                        <span className="ml-2 font-mono font-bold">
                          {Number(parcel.superficie).toFixed(4)} ha
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-600">{currentLanguage === 'it' ? 'Superficie Utile:' : 'Usable Surface:'}</span>
                        <span className="ml-2 font-mono">
                          {(Number(parcel.superficie) * 10000).toFixed(2)} m²
                        </span>
                        <span className="ml-2 text-gray-500">=</span>
                        <span className="ml-2 font-mono font-bold text-green-600">
                          {Number(parcel.superficie).toFixed(4)} ha
                        </span>
                        <span className="ml-2 text-xs text-gray-500">
                          ({currentLanguage === 'it' ? 'usato per CO₂' : 'used for CO₂'})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* CO2 Rate Calculation */}
                  <div className="bg-white p-3 rounded border border-green-200">
                    <div className="text-xs font-medium text-gray-700 mb-2">
                      {currentLanguage === 'it' ? '2. Tasso Assorbimento CO₂' : '2. CO₂ Absorption Rate'}
                    </div>
                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-gray-600">{currentLanguage === 'it' ? 'Tipo coltura rilevato:' : 'Detected crop type:'}</span>
                        <span className="ml-2 font-medium">
                          {getCropLabel(parcel.cultivationType, currentLanguage) || parcel.cultivationType}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-600">{currentLanguage === 'it' ? 'Tasso base (Prospetto C.1):' : 'Base rate (Table C.1):'}</span>
                        <span className="ml-2 font-mono font-bold">
                          {(() => {
                            return safeCO2BaseRate(parcel.cultivationType);
                          })()} t CO₂/ha/anno
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-600">{currentLanguage === 'it' ? 'Tasso EUFD2025-001:' : 'EUFD2025-001 Rate:'}</span>
                        <span className="ml-2 font-mono">✓ Official</span>
                      </div>
                      <div>
                        <span className="text-gray-600">{currentLanguage === 'it' ? 'Tasso effettivo:' : 'Effective rate:'}</span>
                        <span className="ml-2 font-mono font-bold text-green-600">
                          {(() => {
                            return safeCO2BaseRate(parcel.cultivationType).toFixed(2);
                          })()} t CO₂/ha/anno
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Final Calculation */}
                  <div className="bg-white p-3 rounded border border-green-200">
                    <div className="text-xs font-medium text-gray-700 mb-2">
                      {currentLanguage === 'it' ? '3. Calcolo Finale' : '3. Final Calculation'}
                    </div>
                    <div className="bg-green-100 p-2 rounded text-xs font-mono">
                      <div className="text-center mb-2">
                        {Number(parcel.superficie).toFixed(4)} ha
                        {' × '}
                        {(() => {
                          return safeCO2BaseRate(parcel.cultivationType).toFixed(2);
                        })()} t/ha
                      </div>
                      <div className="text-center text-lg font-bold text-green-700">
                        = {Number(parcel.annualCO2 || 0).toFixed(4)} t CO₂/anno
                      </div>
                    </div>
                  </div>

                  {/* Import Metadata */}
                  {currentParcelDetails[0]?.importBatchId && (
                    <div className="bg-gray-100 p-3 rounded text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-gray-600">{currentLanguage === 'it' ? 'Batch Import ID:' : 'Import Batch ID:'}</span>
                          <span className="ml-2 font-mono text-blue-600">
                            {currentParcelDetails[0].importBatchId}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600">{currentLanguage === 'it' ? 'Data Import:' : 'Import Date:'}</span>
                          <span className="ml-2">
                            {currentParcelDetails[0]?.createdAt ? 
                              new Date(currentParcelDetails[0].createdAt).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB') :
                              new Date().toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')
                            }
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Audit Notes Section */}
              <div className="bg-yellow-50 p-4 rounded-lg">
                <h3 className="font-semibold text-sm mb-2 text-yellow-900">
                  📋 {currentLanguage === 'it' ? 'Note per Certificazione' : 'Certification Notes'}
                </h3>
                <p className="text-xs text-gray-700">
                  {currentLanguage === 'it' 
                    ? 'Questi dati sono stati importati automaticamente dal registro agricolo Excel (brogliaccio) e possono essere utilizzati per la redazione del rapporto di certificazione secondo lo standard EUFD2025-001.'
                    : 'This data was automatically imported from the agricultural Excel register (brogliaccio) and can be used for drafting the certification report according to the EUFD2025-001 standard.'}
                </p>
              </div>
                </TabsContent>

                {/* Audit Tab with Original Excel Data */}
                <TabsContent value="audit" className="space-y-6 mt-4">
                  <div className="bg-white border rounded-lg p-6 space-y-6">
                    <div className="border-b pb-4">
                      <h3 className="font-semibold text-lg mb-2 flex items-center gap-2">
                        <Shield className="w-5 h-5 text-green-600" />
                        {currentLanguage === 'it' ? 'Sistema di Audit Excel' : 'Excel Audit System'}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {currentLanguage === 'it' 
                          ? 'Sistema di tracciabilità completa per importazioni Excel con verifica di tamper-proofing'
                          : 'Complete traceability system for Excel imports with tamper-proofing verification'
                        }
                      </p>
                    </div>

                    {auditInfo?.auditBatches && auditInfo.auditBatches?.length > 0 ? (
                      <div className="space-y-4">
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <CheckCircle className="w-5 h-5 text-green-600" />
                            <span className="font-medium text-green-800">
                              {currentLanguage === 'it' ? 'File Originali Verificati' : 'Original Files Verified'}
                            </span>
                          </div>
                          <p className="text-sm text-green-700">
                            {currentLanguage === 'it' 
                              ? `Trovati ${auditInfo.auditBatches?.length} file Excel originali con audit completo`
                              : `Found ${auditInfo.auditBatches?.length} original Excel files with complete audit trail`
                            }
                          </p>
                        </div>

                        {auditInfo.auditBatches.map((batch, index) => (
                          <div key={batch.id} className="border rounded-lg p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2">
                                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                                  <span className="font-medium">{batch.fileName}</span>
                                </div>
                                <Badge variant={batch.hasErrors ? "destructive" : "secondary"}>
                                  {batch.status === 'completed' 
                                    ? (currentLanguage === 'it' ? 'Completato' : 'Completed')
                                    : (currentLanguage === 'it' ? 'In Elaborazione' : 'Processing')
                                  }
                                </Badge>
                              </div>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={async () => {
                                  try {
                                    const response = await fetch(`/api/carbon-farming-projects/${projectId}/download-original-excel/${batch.id}`);
                                    if (response.ok) {
                                      const blob = await response.blob();
                                      const url = window.URL.createObjectURL(blob);
                                      const link = document.createElement('a');
                                      link.href = url;
                                      link.download = batch.fileName || `carbon-farming-import-${batch.id}.xlsx`;
                                      document.body.appendChild(link);
                                      link.click();
                                      document.body.removeChild(link);
                                      window.URL.revokeObjectURL(url);
                                    } else {
                                      console.error('Download failed:', response.status);
                                      alert(currentLanguage === 'it' 
                                        ? `Download fallito! Errore del server ${response.status}. Il file Excel potrebbe non essere stato caricato correttamente.`
                                        : `Download failed! Server error ${response.status}. The Excel file may not have been uploaded correctly.`
                                      );
                                    }
                                  } catch (error) {
                                    console.error('Download error:', error);
                                    alert(`Download Error: ${error}`);
                                  }
                                }}
                                className="flex items-center gap-2"
                              >
                                <Download className="w-4 h-4" />
                                {currentLanguage === 'it' ? 'Download' : 'Download'}
                              </Button>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <span className="text-gray-600">{currentLanguage === 'it' ? 'Dimensione:' : 'Size:'}</span>
                                <div className="font-mono">{(batch.fileSize / 1024).toFixed(1)} KB</div>
                              </div>
                              <div>
                                <span className="text-gray-600">{currentLanguage === 'it' ? 'Righe:' : 'Rows:'}</span>
                                <div className="font-mono">{batch.rowCount}</div>
                              </div>
                              <div>
                                <span className="text-gray-600">{currentLanguage === 'it' ? 'Parcelle:' : 'Parcels:'}</span>
                                <div className="font-mono">{batch.parcelCount}</div>
                              </div>
                              <div>
                                <span className="text-gray-600">{currentLanguage === 'it' ? 'Caricato:' : 'Uploaded:'}</span>
                                <div className="font-mono text-sm">
                                  {(() => {
                                    // Extract timestamp from filename like "carbon-farming-import-1759175604274.xlsx"
                                    const timestampMatch = batch.fileName?.match(/(\d{13})/);
                                    let uploadDate: Date | null = null;
                                    
                                    if (timestampMatch) {
                                      const timestamp = parseInt(timestampMatch[1]);
                                      uploadDate = new Date(timestamp);
                                    } else if (batch.uploadDate) {
                                      uploadDate = new Date(batch.uploadDate);
                                    }
                                    
                                    if (uploadDate) {
                                      // EU format: DD.MM.YYYY on first line, HH:mm:ss on second line
                                      const dateStr = uploadDate.toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'de-CH', {
                                        day: '2-digit',
                                        month: '2-digit', 
                                        year: 'numeric'
                                      });
                                      const timeStr = uploadDate.toLocaleTimeString(currentLanguage === 'it' ? 'it-IT' : 'de-CH', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                        hour12: false
                                      });
                                      return (
                                        <>
                                          <div>{dateStr}</div>
                                          <div className="text-gray-500">{timeStr}</div>
                                        </>
                                      );
                                    }
                                    
                                    return (currentLanguage === 'it' ? 'Dato non disponibile' : 'Date not available');
                                  })()}
                                </div>
                              </div>
                            </div>

                            <div className="bg-gray-50 rounded p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-gray-700">
                                  {currentLanguage === 'it' ? 'Fingerprint Digitale:' : 'Digital Fingerprint:'}
                                </span>
                                <span className="text-xs font-mono bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                  {batch.digitalFingerprint}
                                </span>
                              </div>
                              <div className="text-xs text-gray-600">
                                {currentLanguage === 'it' 
                                  ? 'Utilizzato per tracciare tutte le modifiche e garantire l\'integrità dei dati'
                                  : 'Used to track all modifications and ensure data integrity'
                                }
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      // Legacy import detection with call-to-action
                      <div className="text-center py-12 space-y-4">
                        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                          <AlertTriangle className="w-8 h-8 text-amber-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">
                            {currentLanguage === 'it' ? 'Nessun Audit Disponibile' : 'No Audit Available'}
                          </h4>
                          <p className="text-sm text-gray-600 max-w-md mx-auto">
                            {currentLanguage === 'it' 
                              ? 'Questa Particella fa parte di un import legacy. Per abilitare l\'audit completo, ricarica il file Excel originale.'
                              : 'This parcel is part of a legacy import. To enable complete audit, re-upload the original Excel file.'
                            }
                          </p>
                        </div>
                        <Button 
                          variant="outline" 
                          className="mt-4"
                          onClick={() => {
                            // Close audit modal and trigger new upload
                            setShowAuditModal(false);
                            // Focus on upload area or show upload modal
                            const uploadArea = document.querySelector('[data-testid="excel-upload-area"]');
                            if (uploadArea) {
                              uploadArea.scrollIntoView({ behavior: 'smooth' });
                              (uploadArea as HTMLElement).focus();
                            }
                          }}
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          {currentLanguage === 'it' ? 'Carica File Excel' : 'Upload Excel File'}
                        </Button>
                      </div>
                    )}
                  </div>
                </TabsContent>

                {/* Panoramica Tab with Interactive Map */}
                <TabsContent value="panoramica" className="space-y-6 mt-4">
                  <div className="space-y-4">
                    {/* Interactive Parcel Map */}
                    <InteractiveParcelMap
                      parcelId={currentParcel.id}
                      initialCenter={
                        (project?.projectLatitude && project?.projectLongitude) 
                          ? { lat: Number(project.projectLatitude), lng: Number(project.projectLongitude) }
                          : undefined
                      }
                      comune={parcel.comune}
                      foglio={parcel.foglio}
                      particella={parcel.particella}
                      className="mb-4"
                      data-testid="interactive-parcel-map"
                    />
                    
                    {/* Map Info Panel */}
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                      <h3 className="font-semibold text-sm mb-3 text-blue-900 flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        {currentLanguage === 'it' ? 'Informazioni Mappa' : 'Map Information'}
                      </h3>
                      <div className="space-y-2 text-sm text-blue-800">
                        <p>
                          <strong>{currentLanguage === 'it' ? 'Istruzioni:' : 'Instructions:'}</strong>
                        </p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                          <li>{currentLanguage === 'it' ? 'Questo è il vostro campo - questa mappa mostra la vostra Particella' : 'This is your field - this map shows your parcel'}</li>
                          <li>{currentLanguage === 'it' ? 'Potete solo zoomare con la rotella del mouse per esaminarlo più da vicino' : 'You can only zoom with the mouse wheel to examine it closer'}</li>
                          <li>{currentLanguage === 'it' ? 'Utilizzate i pulsanti +/- a destra per ingrandire/ridurre' : 'Use the +/- buttons on the right to zoom in/out'}</li>
                          <li>{currentLanguage === 'it' ? 'Questa vista è di sola lettura - nessuna modifica possibile' : 'This view is read-only - no changes possible'}</li>
                          <li>{currentLanguage === 'it' ? 'Il campo è già stato correttamente registrato e non può essere modificato' : 'The field has already been correctly recorded and cannot be changed'}</li>
                        </ul>
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex justify-center gap-3">
                      {(project?.projectLatitude && project?.projectLongitude) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const url = `https://maps.google.com/maps?q=${project.projectLatitude},${project.projectLongitude}`;
                            window.open(url, '_blank');
                          }}
                          data-testid="button-open-google-maps"
                        >
                          <Globe className="w-4 h-4 mr-2" />
                          {currentLanguage === 'it' ? 'Apri in Google Maps' : 'Open in Google Maps'}
                        </Button>
                      )}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* Professional Forensic Duplicate Analysis Dashboard */}
      <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
        <DialogContent className="max-w-4xl h-[80vh] overflow-hidden">
          <DialogHeader className="border-b border-red-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <Shield className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-red-800">
                  {currentLanguage === 'it' ? '🚨 Analisi Forensica Duplicati' : '🚨 Forensic Duplicate Analysis'}
                </DialogTitle>
                <p className="text-sm text-red-600 mt-1">
                  {currentLanguage === 'it' 
                    ? 'Sistema di protezione dati attivato - Rilevati conflitti nella base dati'
                    : 'Data protection system activated - Database conflicts detected'}
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {duplicateAnalysis && (
              <>
                {/* Summary Statistics Dashboard */}
                <div className="grid grid-cols-3 gap-4">
                  <Card className="border-l-4 border-red-500 bg-red-50">
                    <CardContent className="p-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-700">{duplicateAnalysis.duplicates.length}</div>
                        <div className="text-sm text-red-600 mt-1">
                          {currentLanguage === 'it' ? 'Duplicati Rilevati' : 'Duplicates Detected'}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card className="border-l-4 border-emerald-500 bg-emerald-50">
                    <CardContent className="p-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-emerald-700">{duplicateAnalysis.newParcels}</div>
                        <div className="text-sm text-emerald-600 mt-1">
                          {currentLanguage === 'it' ? 'Parcelle Nuove' : 'New Parcels'}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card className="border-l-4 border-blue-500 bg-blue-50">
                    <CardContent className="p-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-700">{duplicateAnalysis.existingParcelsInProject}</div>
                        <div className="text-sm text-blue-600 mt-1">
                          {currentLanguage === 'it' ? 'Totale nel Progetto' : 'Total in Project'}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Critical Warning Banner */}
                <div className="bg-gradient-to-r from-red-600 to-orange-600 text-white p-4 rounded-lg shadow-lg">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-6 h-6" />
                    <div>
                      <h3 className="font-bold text-lg">
                        {currentLanguage === 'it' ? '⚠️ RISCHIO CALCOLO CO₂ ERRATO' : '⚠️ INCORRECT CO₂ CALCULATION RISK'}
                      </h3>
                      <p className="text-sm mt-1">
                        {currentLanguage === 'it' 
                          ? 'Importare Particelle duplicate causerebbe doppie contabilizzazioni nei calcoli CO₂ del certificato EUFD2025-001'
                          : 'Importing duplicate parcels would cause double counting in CO₂ calculations for EUFD2025-001 certification'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Forensic Duplicate Details Table */}
                <Card className="border border-gray-200">
                  <CardHeader className="bg-gray-50 border-b">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Database className="w-5 h-5" />
                      {currentLanguage === 'it' ? 'Dettaglio Forensico Duplicati' : 'Forensic Duplicate Details'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="max-h-64 overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-100 sticky top-0">
                          <tr>
                            <th className="text-left p-3 font-semibold">
                              {currentLanguage === 'it' ? 'Riferimento Catastale' : 'Cadastral Reference'}
                            </th>
                            <th className="text-left p-3 font-semibold">
                              {currentLanguage === 'it' ? 'Superficie (ha)' : 'Surface (ha)'}
                            </th>
                            <th className="text-left p-3 font-semibold">
                              {currentLanguage === 'it' ? 'Batch Esistente' : 'Existing Batch'}
                            </th>
                            <th className="text-left p-3 font-semibold">
                              {currentLanguage === 'it' ? 'Stato' : 'Status'}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {duplicateAnalysis.duplicates.map((duplicate: any, index: number) => (
                            <tr key={index} className="border-b hover:bg-red-50 transition-colors">
                              <td className="p-3 font-mono text-sm font-semibold">{duplicate.parcel}</td>
                              <td className="p-3">{duplicate.surface}</td>
                              <td className="p-3">
                                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-mono">
                                  {duplicate.existingBatch}
                                </span>
                              </td>
                              <td className="p-3">
                                <Badge variant="destructive" className="text-xs">
                                  {currentLanguage === 'it' ? 'CONFLITTO' : 'CONFLICT'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                {/* Decision Panel */}
                <Card className="border-2 border-blue-200 bg-blue-50">
                  <CardContent className="p-6">
                    <h3 className="font-bold text-lg mb-4 text-blue-800">
                      {currentLanguage === 'it' ? ' Decisione Importazione' : ' Import Decision'}
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white p-4 rounded border border-emerald-200">
                        <h4 className="font-semibold text-emerald-700 mb-2">
                          ✅ {currentLanguage === 'it' ? 'Import Parziale (Raccomandato)' : 'Partial Import (Recommended)'}
                        </h4>
                        <p className="text-sm text-gray-700 mb-3">
                          {currentLanguage === 'it' 
                            ? 'Importa solo le nuove Particelle, preservando l\'integrità dei calcoli CO₂'
                            : 'Import only new parcels, preserving CO₂ calculation integrity'}
                        </p>
                        <Button 
                          onClick={handleDuplicateForceImport}
                          className="w-full bg-emerald-600 hover:bg-emerald-700"
                          disabled={isImportingExcel}
                        >
                          {isImportingExcel ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                              {currentLanguage === 'it' ? 'Importazione...' : 'Importing...'}
                            </>
                          ) : (
                            currentLanguage === 'it' ? `Importa ${duplicateAnalysis.newParcels} Nuove` : `Import ${duplicateAnalysis.newParcels} New`
                          )}
                        </Button>
                      </div>
                      
                      <div className="bg-white p-4 rounded border border-red-200">
                        <h4 className="font-semibold text-red-700 mb-2">
                          ❌ {currentLanguage === 'it' ? 'Annulla Import' : 'Cancel Import'}
                        </h4>
                        <p className="text-sm text-gray-700 mb-3">
                          {currentLanguage === 'it' 
                            ? 'Interrompi l\'operazione per evitare conflitti nei dati'
                            : 'Abort operation to avoid data conflicts'}
                        </p>
                        <Button 
                          onClick={handleDuplicateCancel}
                          variant="destructive"
                          className="w-full"
                          disabled={isImportingExcel}
                        >
                          {currentLanguage === 'it' ? 'Annulla Tutto' : 'Cancel All'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Methodology Detail Modal - Mathematical Masterclass */}
      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-gray-900">
              EUFD2025-001 Mathematical Calculation Framework
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 mt-6">
            {/* Section 1: Project-specific calculations */}
            {(detailModalSection === 'all' || !detailModalSection) && (
              <div className="bg-green-50 rounded-lg p-6 border-l-4 border-green-500">
                <h3 className="text-lg font-semibold text-green-900 mb-4">
                  {currentLanguage === 'it' ? 'Calcolo Specifico del Progetto - Formule Applicate' : 'Project-Specific Calculation - Applied Formulas'}
                </h3>
                
                <div className="grid grid-cols-1 gap-4">
                  {/* ✅ ABSOLUTE TRANSPARENCY: Import Rows Breakdown */}
                  <div className="bg-white rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3 border-b pb-2">
                      <h4 className="font-bold text-gray-800 text-sm">
                        {currentLanguage === 'it' ? `ANALISI DELLE TUE ${cropFilter ? importRows.filter(r => r.cropKey === cropFilter).length : importRows.length} PARCELLE IMPORTATE` : `YOUR ${cropFilter ? importRows.filter(r => r.cropKey === cropFilter).length : importRows.length} IMPORTED PARCELS ANALYSIS`}
                      </h4>
                      {cropFilter && (
                        <button
                          onClick={() => setCropFilter(null)}
                          className="text-xs bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 transition-colors"
                          data-testid="button-show-all-crops"
                        >
                          {currentLanguage === 'it' ? '📋 Mostra Tutto' : '📋 Show All'}
                        </button>
                      )}
                    </div>
                    <div className="max-h-96 overflow-y-auto space-y-2 font-mono text-sm">
                      {importRows && importRows.length > 0 ? (
                        importRows
                          .filter(row => !cropFilter || row.cropKey === cropFilter)
                          .map((row, idx) => {
                          const cropKey = row.cropKey || 'frumento';
                          const surfaceHa = Number(row.surfaceHa) || 0;
                          
                          // ✅ USE SAVED VALUES FROM DATABASE (NOT recalculated!)
                          const actualCO2 = Number(row.co2Absorption) || 0;
                          const plantCount = (row as any).plantCount ? Number((row as any).plantCount) : null;
                          const co2RatePerPlant = (row as any).co2RatePerPlant ? Number((row as any).co2RatePerPlant) : null;
                          
                          const excelRowNumber = row.rowNumber || (idx + 1);
                          const isExcluded = row.exclusionReason !== null && row.exclusionReason !== undefined;
                          const dataSource = (row as any).dataSource || 'excel_import';
                          const isManualEntry = dataSource === 'manual_entry';
                          const plantCountOrigin = (row as any).plantCountOrigin || null;
                          
                          // Determine calculation method
                          const isPerPlant = plantCount !== null && plantCount > 0;
                          
                          return (
                            <div key={row.id} className="bg-gray-50 p-2 rounded border hover:bg-blue-50 transition-colors">
                              <div className="flex justify-between items-center mb-1">
                                <div className="flex-1">
                                  <div className="font-bold text-blue-600 text-sm">
                                    {currentLanguage === 'it' ? 'Riga' : 'Row'} {excelRowNumber}: {formatAsProperCase((row as any).originalOccupationDescription) || row.cropName || getCropLabel(cropKey, currentLanguage) || cropKey}
                                    {isExcluded && <span className="ml-2 text-xs bg-red-100 text-red-700 px-1 rounded">ESCLUSO</span>}
                                    {isManualEntry && <span className="ml-2 text-xs bg-purple-100 text-purple-700 px-1 rounded font-semibold">✍️ MANUALE</span>}
                                    {!isManualEntry && <span className="ml-2 text-xs bg-emerald-100 text-emerald-700 px-1 rounded">📄 EXCEL</span>}
                                  </div>
                                  {(row as any).originalOccupationDescription && (
                                    <div className="text-xs text-gray-500 mt-0.5">
                                      EUFD: {getCropLabel(cropKey, currentLanguage) || cropKey} 
                                      {(row as any).recognitionConfidence && <span className="ml-1">({Math.round((row as any).recognitionConfidence * 100)}%)</span>}
                                    </div>
                                  )}
                                </div>
                                <span className="text-green-600 font-bold ml-2">{actualCO2.toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                              </div>
                              <div className="text-xs text-gray-700 grid grid-cols-2 gap-1">
                                <span>{surfaceHa.toFixed(4)} ha</span>
                                {isPerPlant ? (
                                  <div className="flex items-center gap-1">
                                    <span className="text-emerald-600 font-semibold">
                                      🌳 {plantCount} {currentLanguage === 'it' ? 'piante' : 'plants'}
                                      {plantCountOrigin === 'calculated' && <span className="text-xs text-gray-500 ml-1">(calc.)</span>}
                                      {plantCountOrigin === 'user_specified' && <span className="text-xs text-purple-600 ml-1">(utente)</span>}
                                    </span>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-5 w-5 p-0"
                                      onClick={() => setEditingPlantDensityRow({
                                        id: row.id,
                                        cropName: row.cropName || getCropLabel(cropKey, currentLanguage) || cropKey,
                                        surfaceHa,
                                        plantCount,
                                        co2RatePerPlant,
                                        standardDensityUsed: (row as any).standardDensityUsed ? Number((row as any).standardDensityUsed) : null
                                      })}
                                      data-testid={`button-edit-density-${row.id}`}
                                    >
                                      <Edit className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ) : (
                                  <span>{safeCO2BaseRate(cropKey)} t/ha/{currentLanguage === 'it' ? 'anno' : 'yr'}</span>
                                )}
                                <span>F{row.foglio} P{row.particella}</span>
                                <span>{row.comune}</span>
                              </div>
                              <div className="text-xs font-mono text-center mt-1 pt-1 border-t bg-white">
                                {isPerPlant ? (
                                  <span>{plantCount} {currentLanguage === 'it' ? 'piante' : 'plants'} × {co2RatePerPlant?.toFixed(2) || '0.02'} t/{currentLanguage === 'it' ? 'pianta' : 'plant'} = {actualCO2.toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                                ) : (
                                  <span>{surfaceHa.toFixed(4)} ha × {safeCO2BaseRate(cropKey)} t/ha = {actualCO2.toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-gray-500 text-center py-4">
                          {currentLanguage === 'it' ? 'Nessuna Riga trovata - Importa Excel per vedere i dati' : 'No rows found - Import Excel to see data'}
                        </div>
                      )}
                    </div>
                    
                    {/* Crop Type Summary */}
                    {importRows.length > 0 && (
                      <div className="mt-4 pt-4 border-t">
                        <h5 className="font-bold text-gray-800 mb-2 text-xs">
                          {currentLanguage === 'it' ? 'RIEPILOGO PER TIPOLOGIA' : 'SUMMARY BY TYPE'}
                        </h5>
                        <div className="space-y-1">
                          {Object.entries(importRows.reduce((groups, row) => {
                            const cropKey = row.cropKey || 'seminativo';
                            const isExcluded = row.exclusionReason !== null && row.exclusionReason !== undefined;
                            
                            if (!groups[cropKey]) {
                              groups[cropKey] = { count: 0, surface: 0, co2: 0, plants: 0, displayName: row.cropName || getCropLabel(cropKey, currentLanguage) };
                            }
                            const surface = Number(row.surfaceHa) || 0;
                            const actualCO2 = Number(row.co2Absorption) || 0;
                            const plants = (row as any).plantCount ? Number((row as any).plantCount) : 0;
                            
                            groups[cropKey].count++;
                            groups[cropKey].surface += surface;
                            groups[cropKey].plants += plants;
                            // ✅ USE SAVED CO2 VALUES (NOT recalculated!)
                            groups[cropKey].co2 += isExcluded ? 0 : actualCO2;
                            return groups;
                          }, {} as Record<string, any>))
                          .sort((a, b) => b[1].co2 - a[1].co2)
                          .map(([cropKey, data]) => (
                            <button
                              key={cropKey}
                              onClick={() => setCropFilter(cropKey)}
                              className={`text-xs w-full p-2 rounded flex justify-between items-center transition-all ${
                                cropFilter === cropKey 
                                  ? 'bg-blue-100 border-2 border-blue-500' 
                                  : 'bg-emerald-50 hover:bg-emerald-100 border-2 border-transparent'
                              }`}
                              data-testid={`button-filter-${cropKey}`}
                            >
                              <span className="font-medium">{data.displayName}</span>
                              <span className="font-mono">
                                {data.count} {currentLanguage === 'it' ? 'parcelle' : 'parcels'}
                                {data.plants > 0 && <span className="text-emerald-600"> (🌳 {data.plants} {currentLanguage === 'it' ? 'piante' : 'plants'})</span>}
                                {' × '}{data.surface.toFixed(2)} ha = {data.co2.toFixed(2)} t/{currentLanguage === 'it' ? 'anno' : 'year'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Compact Master Formula */}
                  <div className="bg-gray-50 rounded-lg p-3 border">
                    <div className="text-center space-y-2">
                      <div className="font-bold text-sm text-blue-600">
                        CO₂_{currentLanguage === 'it' ? 'lordo' : 'gross'} = Σ(Area × Rate_eff × Years)
                      </div>
                      <div className="font-bold text-lg text-green-600">
                        = {(totals?.totalCO2 || 0).toFixed(2)} t CO₂
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 2: Safety Margin - Pure Math */}
            {(detailModalSection === 'safety' || detailModalSection === 'all') && (
              <div className="bg-yellow-50 rounded-lg p-4 border-l-4 border-yellow-500">
                <h3 className="text-lg font-semibold text-yellow-900 mb-3">
                  {currentLanguage === 'it' ? 'Calcolo Margine di Sicurezza' : 'Safety Margin Calculation'}
                </h3>
                <div className="bg-white rounded-lg p-3 border border-yellow-200">
                  <div className="text-center font-mono">
                    <div className="text-base font-bold mb-2">{currentLanguage === 'it' ? 'Calcolo Margine di Sicurezza' : 'Safety Margin Calculation'}</div>
                    <div className="bg-yellow-100 p-2 rounded text-sm">
                      <div>Margin = CO₂_gross × 0.02</div>
                      <div className="text-xs text-gray-600 mt-1">EUFD2025-001 §7.2</div>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-gray-700 space-y-3">
                    <div>
                      <div className="font-semibold text-yellow-800 mb-2">
                        {currentLanguage === 'it' ? 'Normativa Europea EUFD2025-001 - Articolo 7.2:' : 'European Regulation EUFD2025-001 - Article 7.2:'}
                      </div>
                      <div className="text-sm leading-relaxed">
                        {currentLanguage === 'it' 
                          ? 'Il margine di sicurezza del 2% è obbligatorio per tutti i progetti di carbon farming secondo la direttiva EUFD2025-001. Questo margine serve a proteggere contro la variabilità climatica, eventi meteorologici estremi, malattie delle colture e altri fattori di rischio esterni che potrebbero influenzare negativamente l\'assorbimento di CO₂.'
                          : 'The 2% safety margin is mandatory for all carbon farming projects under directive EUFD2025-001. This margin protects against climate variability, extreme weather events, crop diseases, and other external risk factors that could negatively impact CO₂ absorption.'
                        }
                      </div>
                    </div>
                    <div className="bg-yellow-100 p-3 rounded border-l-4 border-yellow-500">
                      <div className="font-medium text-yellow-800 text-sm">
                        {currentLanguage === 'it' ? 'Riferimenti Normativi:' : 'Regulatory References:'}
                      </div>
                      <ul className="text-xs text-yellow-700 mt-1 space-y-1">
                        <li>• EUFD2025-001 {currentLanguage === 'it' ? 'Articolo 7.2 - Margini di Sicurezza' : 'Article 7.2 - Safety Margins'}</li>
                        <li>• {currentLanguage === 'it' ? 'Regolamento UE 2021/1119 (Legge Climatica Europea)' : 'EU Regulation 2021/1119 (European Climate Law)'}</li>
                        <li>• {currentLanguage === 'it' ? 'Iniziativa UE Carbon Farming' : 'EU Carbon Farming Initiative'}</li>
                        <li>• ISO 14064-1:2018 - {currentLanguage === 'it' ? 'Quantificazione dei Gas Serra' : 'Greenhouse Gas Quantification'}</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Insurance Reserve - Pure Math */}
            {(detailModalSection === 'fund' || detailModalSection === 'all') && (
              <div className="bg-blue-50 rounded-lg p-4 border-l-4 border-blue-500">
                <h3 className="text-lg font-semibold text-blue-900 mb-3">
                  {currentLanguage === 'it' ? 'Calcolo Riserva Assicurativa' : 'Insurance Reserve Calculation'}
                </h3>
                <div className="bg-white rounded-lg p-3 border border-blue-200">
                  <div className="text-center font-mono">
                    <div className="text-base font-bold mb-2">{currentLanguage === 'it' ? 'Calcolo Riserva Assicurativa' : 'Insurance Reserve Calculation'}</div>
                    <div className="bg-blue-100 p-2 rounded text-sm">
                      <div>Reserve = CO₂_gross × 0.05</div>
                      <div className="text-xs text-gray-600 mt-1">EUFD2025-001 §8.1</div>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-gray-700 space-y-3">
                    <div>
                      <div className="font-semibold text-blue-800 mb-2">
                        {currentLanguage === 'it' ? 'Normativa Europea EUFD2025-001 - Articolo 8.1:' : 'European Regulation EUFD2025-001 - Article 8.1:'}
                      </div>
                      <div className="text-sm leading-relaxed">
                        {currentLanguage === 'it'
                          ? 'La riserva assicurativa del 5% (Fondo di Garanzia) è un fondo obbligatorio di mitigazione del rischio del progetto secondo EUFD2025-001. Questo fondo garantisce la stabilità a lungo termine dei crediti di carbonio emessi e fornisce una copertura contro il rischio di reversibilità dell\'assorbimento di CO₂, eventi di forza maggiore, e cambiamenti nell\'uso del terreno.'
                          : 'The 5% insurance reserve (Guarantee Fund) is a mandatory project risk mitigation fund under EUFD2025-001. This fund ensures long-term stability of issued carbon credits and provides coverage against CO₂ absorption reversibility risk, force majeure events, and land use changes.'
                        }
                      </div>
                    </div>
                    <div className="bg-blue-100 p-3 rounded border-l-4 border-blue-500">
                      <div className="font-medium text-blue-800 text-sm">
                        {currentLanguage === 'it' ? 'Riferimenti Normativi:' : 'Regulatory References:'}
                      </div>
                      <ul className="text-xs text-blue-700 mt-1 space-y-1">
                        <li>• EUFD2025-001 {currentLanguage === 'it' ? 'Articolo 8.1 - Riserve Assicurative' : 'Article 8.1 - Insurance Reserves'}</li>
                        <li>• {currentLanguage === 'it' ? 'Regolamento UE Tassonomia 2020/852 - Obiettivi Ambientali' : 'EU Taxonomy Regulation 2020/852 - Environmental Objectives'}</li>
                        <li>• {currentLanguage === 'it' ? 'Iniziativa UE Carbon Farming - Mitigazione del Rischio' : 'EU Carbon Farming Initiative - Risk Mitigation'}</li>
                        <li>• {currentLanguage === 'it' ? 'Green Deal Europeo - Legge sul Ripristino della Natura' : 'European Green Deal - Nature Restoration Law'}</li>
                        <li>• ISO 14064-1:2018 - {currentLanguage === 'it' ? 'Gestione delle Incertezze' : 'Uncertainty Management'}</li>
                      </ul>
                    </div>
                    <div className="mt-3 bg-blue-50 p-3 rounded">
                      <div className="font-medium text-blue-800 text-sm mb-2">
                        {currentLanguage === 'it' ? 'Utilizzo del Fondo di Garanzia:' : 'Guarantee Fund Usage:'}
                      </div>
                      <div className="text-xs text-blue-700">
                        {currentLanguage === 'it'
                          ? 'Il fondo viene utilizzato per sostituire crediti di carbonio in caso di perdite verificate nell\'assorbimento di CO₂ dovute a eventi imprevisti, garantendo così l\'integrità ambientale del progetto per l\'intera durata del contratto.'
                          : 'The fund is used to replace carbon credits in case of verified losses in CO₂ absorption due to unforeseen events, thus ensuring the environmental integrity of the project for the entire contract duration.'
                        }
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Final Calculation with Real Project Data - Styled like main page */}
            {(detailModalSection === 'all' || !detailModalSection) && (
              <div className="bg-white rounded-lg border shadow-sm">
                <div className="p-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {currentLanguage === 'it' ? 'Riepilogo Calcolo' : 'Calculation Summary'}
                  </h3>
                  
                  {/* Calculation breakdown like main page */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-center py-2">
                      <span className="text-gray-700">Gross CO₂:</span>
                      <span className="font-mono text-lg">{(totals?.totalCO2 || 0).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                    </div>
                    
                    <div className="flex justify-between items-center py-2 text-red-600">
                      <span>- 2% {currentLanguage === 'it' ? 'Sicurezza' : 'Safety'}:</span>
                      <span className="font-mono">-{((totals?.totalCO2 || 0) * 0.02).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                    </div>
                    
                    <div className="flex justify-between items-center py-2 text-orange-600">
                      <span>- 5% {currentLanguage === 'it' ? 'Garanzia' : 'Guarantee'}:</span>
                      <span className="font-mono">-{(((totals?.totalCO2 || 0) - (totals?.totalCO2 || 0) * 0.02) * 0.05).toFixed(3)} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                    </div>
                    
                    <div className="border-t pt-3">
                      <div className="flex justify-between items-center py-2 font-semibold">
                        <span>Net CO₂:</span>
                        <span className="font-mono text-xl text-green-600">{(() => {
                          const gross = totals?.totalCO2 || 0;
                          const safety = gross * 0.02;
                          const afterSafety = gross - safety;
                          const guarantee = afterSafety * 0.05;
                          const net = afterSafety - guarantee;
                          return net.toFixed(4);
                        })()} t/{currentLanguage === 'it' ? 'anno' : 'year'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Green certificate section like main page */}
                <div className="bg-green-500 text-white p-4 rounded-b-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-sm opacity-90">{currentLanguage === 'it' ? 'CO₂ Certificabile Netto' : 'Net Certifiable CO₂'}</div>
                      <div className="text-sm opacity-90 mt-1">{currentLanguage === 'it' ? 'Dopo tutte le deduzioni normative' : 'After all regulatory deductions'}</div>
                      <div className="text-sm mt-3 opacity-90">{currentLanguage === 'it' ? `Totale ${project.projectDurationYears}-anni` : `${project.projectDurationYears}-Year Total`}</div>
                      <div className="text-2xl font-bold">{(() => {
                          const gross = totals?.totalCO2 || 0;
                          const safety = gross * 0.02;
                          const afterSafety = gross - safety;
                          const guarantee = afterSafety * 0.05;
                          const net = afterSafety - guarantee;
                          return (net * project.projectDurationYears).toFixed(1);
                        })()} t</div>
                    </div>
                    <div className="text-right">
                      <div className="text-4xl font-bold">{(() => {
                          const gross = totals?.totalCO2 || 0;
                          const safety = gross * 0.02;
                          const afterSafety = gross - safety;
                          const guarantee = afterSafety * 0.05;
                          const net = afterSafety - guarantee;
                          return net.toFixed(4);
                        })()}</div>
                      <div className="text-sm opacity-90">t CO₂/{currentLanguage === 'it' ? 'anno' : 'year'}</div>
                      <div className="text-sm mt-3 opacity-90">{currentLanguage === 'it' ? 'Certificati Carbonio' : 'Carbon Credits'}</div>
                      <div className="text-xl font-bold">{(() => {
                          const gross = totals?.totalCO2 || 0;
                          const safety = gross * 0.02;
                          const afterSafety = gross - safety;
                          const guarantee = afterSafety * 0.05;
                          const net = afterSafety - guarantee;
                          return Math.round(net);
                        })()}</div>
                    </div>
                  </div>
                </div>

                {/* Status section like main page */}
                <div className="bg-yellow-50 p-3 border-t border-yellow-200">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 text-yellow-600">🔒</div>
                    <div className="text-sm text-yellow-800">
                      <span className="font-medium">{currentLanguage === 'it' ? 'Stato Certificazione' : 'Certification Status'}</span>
                    </div>
                  </div>
                  <div className="text-xs text-yellow-700 mt-1">
                    {currentLanguage === 'it' 
                      ? 'Certificati emessi dopo verifica EUFD2025-001 e monitoraggio'
                      : 'Certificates issued after successful EUFD2025-001 verification and monitoring'
                    }
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Tree Density Modal */}
      <TreeDensityModal
        isOpen={showTreeDensityModal}
        treeCrops={treeCrops}
        onSubmit={handleTreeDensitySubmit}
        language={currentLanguage}
      />

      {/* Contract Signature Modal */}
      <ContractSignatureModal
        isOpen={signatureModalData.isOpen}
        onClose={() => setSignatureModalData({ isOpen: false, contractId: '', contractType: '' })}
        contract={(contractsQuery.data as any[])?.find((c: any) => c.id === signatureModalData.contractId) || { id: signatureModalData.contractId, contractType: signatureModalData.contractType }}
        companyId={companyId!}
        projectId={projectId}
        onSignComplete={async () => {
          setSignatureModalData({ isOpen: false, contractId: '', contractType: '' });
          await contractsQuery.refetch();
          toast({
            title: currentLanguage === 'it' ? 'Contratto firmato' : 'Contract signed',
            description: currentLanguage === 'it' 
              ? 'Il contratto è stato firmato con successo' 
              : 'The contract has been signed successfully',
          });
        }}
      />

      {/* Asset Selector Modal */}
      <Dialog open={showAssetSelector} onOpenChange={setShowAssetSelector}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {currentLanguage === 'it' ? '🏞️ Seleziona Terreno Aziendale' : '🏞️ Select Company Land'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {availableTerreni.length === 0 ? (
              <div className="text-center p-6">
                <p className="text-gray-500">
                  {currentLanguage === 'it' ? 'Nessun terreno disponibile' : 'No land available'}
                </p>
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto space-y-2">
                {availableTerreni.map((terreno: any) => (
                  <div
                    key={terreno.id}
                    className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                      formData.assetId === terreno.id
                        ? 'border-green-500 bg-green-50'
                        : 'border-gray-200 hover:border-green-300 hover:bg-green-25'
                    }`}
                    onClick={() => {
                      setFormData(prev => ({ 
                        ...prev, 
                        assetId: terreno.id,
                        comune: terreno.comune || prev.comune,          // ✅ AUTO-POPULATE Municipality
                        provincia: terreno.provincia || prev.provincia   // ✅ AUTO-POPULATE Province
                      }));
                      setShowAssetSelector(false);
                      toast({
                        title: currentLanguage === 'it' ? '✅ Terreno Selezionato' : '✅ Land Selected',
                        description: `${terreno.comune}, Foglio ${terreno.foglio} Particella ${terreno.particella}`
                      });
                    }}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium text-sm">{terreno.comune}, {terreno.provincia}</p>
                        <p className="text-xs text-gray-600">
                          Foglio {terreno.foglio} • Particella {terreno.particella}
                          {terreno.superficieCatastale && ` • ${terreno.superficieCatastale} ha`}
                        </p>
                        {terreno.gpsCoordinates && (
                          <p className="text-xs text-blue-600">📍 GPS disponibile</p>
                        )}
                      </div>
                      {formData.assetId === terreno.id && (
                        <div className="text-green-600">✓</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Parcels Modal - MIKRO-SCHRITT 1 */}
      <AddParcelsModal
        isOpen={showAddParcelsModal}
        onClose={() => setShowAddParcelsModal(false)}
        projectId={project?.projectId || projectId || ''}
        onSuccess={refetchParcels}
      />

      {/* NEW: Parcel Detail Modal with View/Edit Toggle */}
      <ParcelDetailModal
        open={showNewParcelModal}
        onOpenChange={setShowNewParcelModal}
        parcel={selectedParcelForModal}
        currentLanguage={currentLanguage}
        getCropLabel={getCropLabel}
        cropOptions={
          cropCatalog.api.isReady 
            ? cropCatalog.api.crops.map(crop => ({
                value: crop.key,
                label: crop.labels[currentLanguage] || crop.labels.it,
                co2Rate: crop.baseRateTons,
                unit: crop.unit === 'per_plant' ? 'plant' : 'ha'
              }))
            : getEssentialCropsFromCatalog().map(crop => ({
                value: crop.key,
                label: crop.labels[currentLanguage] || crop.labels.it,
                co2Rate: crop.baseRateTons,
                unit: crop.unit === 'per_plant' ? 'plant' : 'ha'
              }))
        }
        onSave={async (updatedParcel) => {
          try {
            // ✅ Save and wait for mutation to complete (includes refetch in onSuccess)
            await saveParcelMutation.mutateAsync({
              ...updatedParcel,
              projectId: projectId
            });
            
            // ✅ Mutation onSuccess already refetched - now get FRESH data from cache
            const freshParcels = await queryClient.fetchQuery<any[]>({
              queryKey: ['/api/carbon-farming-projects', projectId, 'parcels']
            });
            
            // ✅ Find the updated parcel from FRESH SERVER DATA
            const freshParcel = freshParcels?.find((p: any) => p.id === updatedParcel.id);
            
            if (freshParcel) {
              // ✅ Update modal with FRESH data from server
              setSelectedParcelForModal(freshParcel);
            }
            
            toast({
              title: currentLanguage === 'it' ? '✅ Parcella Salvata' : '✅ Parcel Saved',
              description: currentLanguage === 'it' 
                ? 'Le modifiche sono state salvate con successo. Il modal mostra ora i dati aggiornati.' 
                : 'Changes have been saved successfully. The modal now shows the updated data.'
            });
            
            // ✅ Keep modal OPEN with updated data (User can continue editing or close manually)
          } catch (error) {
            console.error('Error saving parcel:', error);
            toast({
              title: currentLanguage === 'it' ? '❌ Errore' : '❌ Error',
              description: currentLanguage === 'it' 
                ? 'Impossibile salvare le modifiche' 
                : 'Failed to save changes',
              variant: 'destructive'
            });
          }
        }}
        isSaving={saveParcelMutation.isPending}
      />

      {/* Delete Confirmation Dialog - Beautiful Modal */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              {currentLanguage === 'it' ? 'Conferma Eliminazione' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 pt-2">
              <p className="font-medium">
                {currentLanguage === 'it' 
                  ? '⚠️ Sei sicuro di voler eliminare questa parcella?' 
                  : '⚠️ Are you sure you want to delete this parcel?'}
              </p>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-sm font-medium text-amber-900 mb-2">
                  {currentLanguage === 'it' 
                    ? 'Questa azione è PERMANENTE e aggiornerà:' 
                    : 'This action is PERMANENT and will update:'}
                </p>
                <ul className="text-sm text-amber-800 space-y-1 ml-4">
                  <li>• {currentLanguage === 'it' ? 'Superficie totale (HA)' : 'Total surface (HA)'}</li>
                  <li>• {currentLanguage === 'it' ? 'Calcoli CO₂' : 'CO₂ calculations'}</li>
                  <li>• {currentLanguage === 'it' ? 'Costi di certificazione' : 'Certification costs'}</li>
                  <li>• {currentLanguage === 'it' ? 'Certificati' : 'Certificates'}</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setShowDeleteDialog(false);
              setParcelToDelete(null);
            }}>
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteParcel}
              className="bg-red-600 hover:bg-red-700"
            >
              {currentLanguage === 'it' ? 'Elimina' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Certificate Preview Modal (Conformity Certificate) */}
      <Dialog open={showPreviewModal} onOpenChange={setShowPreviewModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {previewCertificate?.status === 'PREVIEW' ? (
                <div className="bg-gradient-to-br from-emerald-50 to-green-100 border-2 border-emerald-200 rounded-lg p-4 text-center">
                  <div className="text-lg font-bold text-emerald-800">
                    {currentLanguage === 'it' ? 'Anteprima Certificato Carbon Farming' : 'Carbon Farming Certificate Preview'}
                  </div>
                  <div className="font-mono text-emerald-700 mt-2 text-sm font-semibold">
                    {previewCertificate.id || 'PREVIEW-CF-EUFD2025-001'}
                  </div>
                </div>
              ) : (
                currentLanguage === 'it' ? 'Certificato Carbon Farming' : 'Carbon Farming Certificate'
              )}
            </DialogTitle>
          </DialogHeader>
          {previewCertificate && (
            <CleanCertificateView certificate={previewCertificate} currentLanguage={currentLanguage} />
          )}
        </DialogContent>
      </Dialog>

      {/* Blockchain Certificate Modal */}
      <Dialog open={showBlockchainModal} onOpenChange={setShowBlockchainModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {currentLanguage === 'it' ? 'Certificato KYC & Asset' : 'KYC & Asset Certificate'}
            </DialogTitle>
          </DialogHeader>
          {previewCertificate && (
            <div className="mt-4">
              <CleanCertificateView certificate={previewCertificate} currentLanguage={currentLanguage} />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Plant Density Edit Dialog */}
      {editingPlantDensityRow && (
        <PlantDensityEditDialog
          open={!!editingPlantDensityRow}
          onClose={() => setEditingPlantDensityRow(null)}
          row={editingPlantDensityRow}
          onUpdate={async (rowId, data) => {
            await updatePlantDensityMutation.mutateAsync({ rowId, data });
            setEditingPlantDensityRow(null);
          }}
          currentLanguage={currentLanguage}
        />
      )}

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
                  {project?.projectLatitude && project?.projectLongitude 
                    ? `${parseFloat(project.projectLatitude).toFixed(6)}°N, ${parseFloat(project.projectLongitude).toFixed(6)}°E`
                    : 'N/A'
                  }
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Leaf className="w-4 h-4" />
                <span>{importRows.reduce((sum, row) => sum + (Number(row.surfaceHa) || 0), 0).toFixed(2)} ha</span>
              </div>
            </div>
          </div>

          <div className="p-6 pt-4">
            {/* Interactive Map Container */}
            <div className="bg-gray-100 border-2 border-gray-200 rounded-lg overflow-hidden" style={{ height: '500px' }}>
              {project?.projectLatitude && project?.projectLongitude ? (
                <iframe
                  src={`https://maps.google.com/maps?q=${project.projectLatitude},${project.projectLongitude}&hl=${currentLanguage}&z=${satelliteModalType === 'close' ? '17' : '13'}&t=k&output=embed`}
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

      {/* Plant Density Modal - NEW! */}
      <Dialog open={showPlantDensityModal} onOpenChange={setShowPlantDensityModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TreeDeciduous className="w-5 h-5 text-green-600" />
              {currentLanguage === 'it' ? 'Densità di Piantagione' : 'Planting Density'}
              {plantDensityEditCrop && (
                <span className="text-sm font-normal text-gray-600">
                  - {getCropLabel(plantDensityEditCrop, currentLanguage)}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {plantDensityEditCrop && (() => {
            const baseRate = getCO2BaseRate(plantDensityEditCrop);
            
            // ✅ CALCULATE ACTUAL CURRENT DENSITY from database (for "Current Calculation" display)
            const cropsRows = importRows.filter(row => row.cropKey === plantDensityEditCrop);
            let currentDensity = 0;
            if (cropsRows.length > 0) {
              const totalPlants = cropsRows.reduce((sum, row) => sum + (Number(row.plantCount) || 0), 0);
              const totalSurface = cropsRows.reduce((sum, row) => sum + (Number(row.surfaceHa) || 0), 0);
              if (totalSurface > 0) {
                currentDensity = Math.round(totalPlants / totalSurface);
              }
            }
            const currentRate = currentDensity > 0 ? (baseRate * currentDensity).toFixed(2) : '0.00';
            
            // Safe calculation with fallbacks for empty inputs (for NEW density preview)
            const effectiveDensity = useSpacing 
              ? (spacingX > 0 && spacingY > 0 ? Math.round(10000 / (spacingX * spacingY)) : 0)
              : (customDensity || 0);
            const effectiveRate = effectiveDensity > 0 ? (baseRate * effectiveDensity).toFixed(2) : '0.00';
            
            return (
              <div className="space-y-4 py-4">
                {/* Current Calculation - Shows ACTUAL database values */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="text-sm font-medium text-blue-900 mb-2">
                    {currentLanguage === 'it' ? 'Calcolo Attuale' : 'Current Calculation'}
                  </div>
                  <div className="font-mono text-lg text-blue-800">
                    {baseRate} t/{currentLanguage === 'it' ? 'pianta' : 'plant'} × {currentDensity} {currentLanguage === 'it' ? 'piante/ha' : 'plants/ha'} = <span className="font-bold">{currentRate} t/ha</span>
                  </div>
                </div>

                {/* NEW Calculation Preview - LIVE updates as you type! */}
                <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-4">
                  <div className="text-sm font-medium text-emerald-900 mb-2">
                    {currentLanguage === 'it' ? '✨ Anteprima Nuovo Calcolo' : '✨ New Calculation Preview'}
                  </div>
                  {effectiveDensity > 0 ? (
                    <div className="space-y-1">
                      {useSpacing && spacingX > 0 && spacingY > 0 && (
                        <div className="text-sm text-emerald-700">
                          {spacingX}m × {spacingY}m = <span className="font-semibold">{effectiveDensity} {currentLanguage === 'it' ? 'piante/ha' : 'plants/ha'}</span>
                        </div>
                      )}
                      <div className="font-mono text-lg text-emerald-800">
                        {baseRate} t/{currentLanguage === 'it' ? 'pianta' : 'plant'} × {effectiveDensity} {currentLanguage === 'it' ? 'piante/ha' : 'plants/ha'} = <span className="font-bold">{effectiveRate} t/ha</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-emerald-600 italic">
                      {currentLanguage === 'it' ? 'Inserisci valori per vedere l\'anteprima...' : 'Enter values to see preview...'}
                    </div>
                  )}
                </div>

                {/* Input Mode Toggle */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setUseSpacing(false)}
                    className={`flex-1 py-2 px-4 rounded border transition-all ${!useSpacing ? 'bg-blue-100 border-blue-400 text-blue-900' : 'bg-white border-gray-300 text-gray-700'}`}
                  >
                    {currentLanguage === 'it' ? 'Piante/ha' : 'Plants/ha'}
                  </button>
                  <button
                    onClick={() => setUseSpacing(true)}
                    className={`flex-1 py-2 px-4 rounded border transition-all ${useSpacing ? 'bg-blue-100 border-blue-400 text-blue-900' : 'bg-white border-gray-300 text-gray-700'}`}
                  >
                    {currentLanguage === 'it' ? 'Spaziatura (m×m)' : 'Spacing (m×m)'}
                  </button>
                </div>

                {/* Input Fields */}
                {useSpacing ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {currentLanguage === 'it' ? 'Distanza tra file (m)' : 'Row spacing (m)'}
                      </label>
                      <input
                        type="number"
                        value={spacingX || ''}
                        onChange={(e) => setSpacingX(e.target.value === '' ? 0 : Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        min="0.1"
                        max="20"
                        step="0.1"
                        placeholder="5.0"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {currentLanguage === 'it' ? 'Distanza in fila (m)' : 'Plant spacing (m)'}
                      </label>
                      <input
                        type="number"
                        value={spacingY || ''}
                        onChange={(e) => setSpacingY(e.target.value === '' ? 0 : Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        min="0.1"
                        max="20"
                        step="0.1"
                        placeholder="5.0"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {currentLanguage === 'it' ? 'Piante per Ettaro' : 'Plants per Hectare'}
                    </label>
                    <input
                      type="number"
                      value={customDensity || ''}
                      onChange={(e) => setCustomDensity(e.target.value === '' ? 0 : Number(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      min="10"
                      max="20000"
                      step="10"
                      placeholder="400"
                    />
                  </div>
                )}

                {/* Info Note */}
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  <strong>{currentLanguage === 'it' ? 'Nota:' : 'Note:'}</strong>{' '}
                  {currentLanguage === 'it' 
                    ? 'Questa modifica aggiornerà tutte le parcelle senza densità personalizzata. Le parcelle con valori manuali rimarranno invariate.'
                    : 'This will update all parcels without custom density. Parcels with manual values will remain unchanged.'
                  }
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowPlantDensityModal(false)}
                  >
                    {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                  </Button>
                  <Button
                    onClick={async () => {
                      try {
                        setIsSavingDensity(true);
                        console.log('💾 Saving density:', effectiveDensity, 'plants/ha for', plantDensityEditCrop);
                        
                        // Update all import rows for this crop type
                        await apiRequest('POST', `/api/carbon-farming/bulk-update-density`, {
                          projectId: projectId,
                          cropKey: plantDensityEditCrop,
                          plantsPerHa: effectiveDensity
                        });
                        
                        // Refetch import rows to reflect changes
                        await queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
                        
                        toast({
                          title: '✅ ' + (currentLanguage === 'it' ? 'Densità Aggiornata' : 'Density Updated'),
                          description: currentLanguage === 'it' 
                            ? `${effectiveDensity} piante/ha → ${effectiveRate} t/ha applicato a tutte le parcelle ${plantDensityEditCrop}`
                            : `${effectiveDensity} plants/ha → ${effectiveRate} t/ha applied to all ${plantDensityEditCrop} parcels`
                        });
                        setShowPlantDensityModal(false);
                      } catch (error) {
                        console.error('❌ Error updating density:', error);
                        toast({
                          title: '❌ ' + (currentLanguage === 'it' ? 'Errore' : 'Error'),
                          description: currentLanguage === 'it' 
                            ? 'Impossibile aggiornare la densità. Riprova.'
                            : 'Failed to update density. Please try again.',
                          variant: 'destructive'
                        });
                      } finally {
                        setIsSavingDensity(false);
                      }
                    }}
                    disabled={isSavingDensity}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {isSavingDensity && (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    )}
                    {isSavingDensity 
                      ? (currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...')
                      : (currentLanguage === 'it' ? 'Salva' : 'Save')
                    }
                  </Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

    </Layout>
  );
}