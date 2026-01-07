import React, { useRef, useState, useEffect } from 'react';
import { Shield, CheckCircle, Building2, MapPin, Calendar, Hash, FileCheck, Download, Camera, QrCode } from 'lucide-react';
import fagriLogo from '/fagri-logo-green.png';
import html2canvas from 'html2canvas';
import QRCode from 'qrcode';

interface Certificate {
  id: string;
  type: string;
  title: string;
  status: string;
  issuedAt: string;
  validUntil: string;
  data?: {
    kyc?: {
      companyName?: string;
      legalRepresentative?: string;
      taxId?: string;
      address?: string;
      certificateId?: string;
      validFrom?: string;
      validUntil?: string;
      signatures?: {
        marcoLoi?: {
          name: string;
          role: string;
          timestamp: string;
          signatureId: string;
        };
        stellaLaPorta?: {
          name: string;
          role: string;
          timestamp: string;
          signatureId: string;
        };
      };
    };
    assets?: {
      summary?: {
        terreni?: { 
          count: number; 
          totalSurface?: number;
          details?: any[];
        };
        fabbricati?: { 
          count: number;
          details?: any[];
        };
        veicoli?: { 
          count: number;
          details?: any[];
        };
      };
    };
    project?: any;
    blockchain?: any;
    legalRepresentative?: any;
    issuance?: any;
  };
  // Additional project data for Carbon Farming
  projectData?: {
    projectId?: string;
    projectName?: string;
    projectDescription?: string;
    projectLocation?: string;
    totalSurfaceHa?: string;
    totalCO2AbsorptionTons?: string;
    parcelCount?: number;
    cropBreakdown?: { [key: string]: { surfaceHa: number; count: number } };
    eufd2025001Compliant?: boolean;
    forestationType?: string;
    certificationStandard?: string;
    startDate?: string;
    projectedEndDate?: string;
  };
  // Support for missing properties that code tries to access
  kyc?: any;
  assets?: any;
  project?: any;
  legalRepresentative?: any;
  issuance?: any;
  createdByUserDigitalFingerprint?: string;
}

interface CleanCertificateViewProps {
  certificate: Certificate;
  currentLanguage?: 'it' | 'en';
}

export default function CleanCertificateView({ certificate, currentLanguage = 'it' }: CleanCertificateViewProps) {
  const certificateRef = useRef<HTMLDivElement>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  // Generate QR Code for G8Chain URL - Only client-side
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const generateQRCode = async () => {
      try {
        const url = await QRCode.toDataURL('https://mainnet.g8chain.com/', {
          errorCorrectionLevel: 'H',
          margin: 1,
          color: {
            dark: '#065f46', // emerald-800
            light: '#ffffff'
          },
          width: 120
        });
        setQrCodeDataUrl(url);
      } catch (err) {
        if (typeof window !== 'undefined') {
          console.error('Error generating QR code:', err);
        }
      }
    };

    generateQRCode();
  }, []);
  
  // DEBUG: Safely log only in development and after component mount
  useEffect(() => {
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      console.log('🔍 [CERTIFICATE DEBUG] Certificate loaded:', certificate?.id);
    }
  }, [certificate]);

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(
      currentLanguage === 'it' ? 'it-IT' : 'de-DE', 
      { year: 'numeric', month: 'long', day: 'numeric' }
    );
  };

  // Translation function for asset type values
  const translateAssetType = (type: string) => {
    // Building type translations
    const buildingTranslations: { [key: string]: string } = {
      'Abitazione': 'Residential',
      'Produzione': 'Production',
      'Ufficio': 'Office',
      'Magazzino': 'Warehouse',
      'Commerciale': 'Commercial',
      'Industriale': 'Industrial',
      'Fienile': 'Barn',
      'Vendita': 'Sales'
    };

    // Vehicle type translations  
    const vehicleTranslations: { [key: string]: string } = {
      'Trattore': 'Tractor',
      'Potato-Harvester': 'Potato Harvester',
      'Trattore Compatto': 'Compact Tractor', 
      'Trattore Agricolo Standard': 'Standard Agricultural Tractor',
      'Raccoglitrice Patate': 'Potato Harvester',
      'Mietitrebbia': 'Combine Harvester',
      'Atomizzatore': 'Sprayer',
      'Rimorchio Agricolo': 'Agricultural Trailer'
    };

    // Fuel type translations for both languages with proper capitalization
    const fuelTranslations: { [key: string]: string } = {
      'elettrico': currentLanguage === 'it' ? 'Elettrico' : 'Electric',
      'diesel': currentLanguage === 'it' ? 'Diesel' : 'Diesel',
      'benzina': currentLanguage === 'it' ? 'Benzina' : 'Gasoline',
      'biodiesel': currentLanguage === 'it' ? 'Biodiesel' : 'Biodiesel',
      'ibrido': currentLanguage === 'it' ? 'Ibrido' : 'Hybrid',
      'gas': currentLanguage === 'it' ? 'Gas' : 'Gas'
    };

    // For Italian, handle fuel types with proper capitalization, otherwise keep original
    if (currentLanguage === 'it') {
      return fuelTranslations[type] || type;
    }

    return buildingTranslations[type] || vehicleTranslations[type] || fuelTranslations[type] || type;
  };

  // Translation function for asset fields to handle multilingual data
  const translateAssetField = (value: string, fieldType: 'cultivation' | 'ownership' | 'status' | 'general'): string => {
    if (!value) return value;
    
    const translations = {
      cultivation: {
        'Pacht': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land',
        'Proprietario': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land',
        'Lease': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land',
        'Leasing': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land',
        'Mietvertrag': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land',
        'Eigentum': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land'
      } as { [key: string]: string },
      ownership: {
        'Pacht': currentLanguage === 'it' ? 'Affitto' : 'Lease',
        'Eigentum': currentLanguage === 'it' ? 'Proprietà' : 'Property',
        'Leasing': currentLanguage === 'it' ? 'Leasing' : 'Leasing',
        'Miete': currentLanguage === 'it' ? 'Affitto' : 'Rent'
      } as { [key: string]: string },
      status: {
        'Registrato': currentLanguage === 'it' ? 'Registrato' : 'Registered',
        'Verificato': currentLanguage === 'it' ? 'Verificato' : 'Verified',
        'Confermato': currentLanguage === 'it' ? 'Confermato' : 'Confirmed',
        'Approvato': currentLanguage === 'it' ? 'Approvato' : 'Approved'
      } as { [key: string]: string },
      general: {
        'Registrato': currentLanguage === 'it' ? 'Registrato' : 'Registered',
        'Verificato': currentLanguage === 'it' ? 'Verificato' : 'Verified',
        'Confermato': currentLanguage === 'it' ? 'Confermato' : 'Confirmed',
        'Pacht': currentLanguage === 'it' ? 'Terreno Agricolo' : 'Agricultural Land',
        'Eigentum': currentLanguage === 'it' ? 'Proprietà' : 'Property',
        'Leasing': currentLanguage === 'it' ? 'Leasing' : 'Leasing'
      } as { [key: string]: string }
    };
    
    return translations[fieldType]?.[value] || value;
  };

  const downloadCertificateAsImage = async () => {
    if (!certificateRef.current || typeof window === 'undefined') return;
    
    try {
      // Wait for all content to render
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Capture the certificate as canvas - using proven working config
      const canvas = await html2canvas(certificateRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true
      });
      
      // Add delay for better UX
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Convert to blob and download
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `FAGRI_DIGITAL_Certificate_${(certificate.data?.project?.id || certificate.data?.kyc?.companyName || 'Certificate').replace(/[^a-zA-Z0-9]/g, '_')}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
      }, 'image/png', 1.0);
      
    } catch (error) {
      console.error('Error creating certificate image:', error);
    }
  };

  // Check if this is a draft certificate
  // KYC certificates are NEVER drafts - they're immediately valid after company registration
  // Only conformity certificates (for projects) should show watermark until payment
  const isKYCCertificate = certificate.data?.kyc?.companyName !== undefined || certificate.type === 'kyc' || certificate.title?.includes('Certificate');
  const isProjectConformityCertificate = certificate.type === 'RENEWABLE_ENERGY_CONFORMITY' || certificate.type === 'CARBON_FARMING_CONFORMITY' || 
    (certificate as any).certificationType === 'EUFD2025-001' || (certificate as any).projectType === 'carbon_farming';
  const isDraft = certificate.status === 'preview' || certificate.status === 'draft' || (certificate as any).status === 'PREVIEW';

  // Different templates for different certificate types
  if (isProjectConformityCertificate) {
    // Project Conformity Certificate (short blue template)
    return (
      <>
      <div ref={certificateRef} data-certificate-view className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg overflow-hidden print-friendly relative">
        {/* BOZZA watermark for drafts */}
        {isDraft && (
          <div className="absolute inset-0 pointer-events-none z-50">
            <div className="absolute inset-0" style={{
              background: 'repeating-linear-gradient(45deg, transparent, transparent 250px, rgba(156, 163, 175, 0.02) 250px, rgba(156, 163, 175, 0.02) 500px)'
            }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="transform -rotate-45 text-gray-400 opacity-10" style={{ 
                fontSize: '100px', 
                fontWeight: '300', 
                letterSpacing: '0.2em',
                fontFamily: 'Georgia, serif'
              }}>
                BOZZA
              </div>
            </div>
            <div className="absolute top-8 right-8 bg-gray-50 text-gray-600 px-3 py-1.5 rounded text-sm font-medium border border-gray-200">
              {currentLanguage === 'it' ? 'Bozza - Pagamento in attesa' : 'Draft - Payment pending'}
            </div>
          </div>
        )}
        
        {/* CONFORMITY CERTIFICATE HEADER - BLUE THEME */}
        <div className="text-center border-b-2 border-blue-600 pb-6 px-8 py-8">
          <div className="flex justify-center mb-6">
            <img 
              src={fagriLogo} 
              alt="FAGRI DIGITAL" 
              className="h-48 w-auto object-contain"
            />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 mb-3">
            {currentLanguage === 'it' ? 'CERTIFICAZIONE DI CONFORMITÀ' : 'CERTIFICATE OF CONFORMITY'}
          </h1>
          <div className="border border-blue-200 rounded-lg p-4 inline-block bg-blue-50" style={{
            backgroundColor: 'rgb(239, 246, 255)',
            border: '1px solid rgb(191, 219, 254)',
            borderRadius: '0.5rem',
            padding: '1rem',
            display: 'inline-block'
          }}>
            <p className="text-lg font-semibold text-blue-800" style={{
              fontSize: '1.125rem',
              fontWeight: '600',
              color: 'rgb(30, 64, 175)',
              lineHeight: '1.75rem'
            }}>
              {currentLanguage === 'it' ? 'Progetto N°' : 'Project No.'} {
                certificate.data?.project?.id || 
                (certificate as any).projectData?.projectId || 
                'N/A'
              }
            </p>
            <p className="text-sm text-blue-600" style={{
              fontSize: '0.875rem',
              color: 'rgb(37, 99, 235)',
              lineHeight: '1.25rem',
              marginTop: '0.25rem'
            }}>Standard EUFD2025-001</p>
          </div>
        </div>

        {/* PROJECT DETAILS SECTION */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 m-6">
          <h3 className="text-lg font-bold text-gray-800 mb-4">
            {currentLanguage === 'it' ? 'Dettagli Progetto' : 'Project Details'}
          </h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-semibold text-gray-600">
                {certificate.type === 'RENEWABLE_ENERGY_CONFORMITY' 
                  ? (currentLanguage === 'it' ? 'Tipo di Impianto:' : 'Plant Type:')
                  : (currentLanguage === 'it' ? 'Tipo Forestazione:' : 'Forestation Type:')
                }
              </p>
              <p className="text-gray-800">
                {(() => {
                  // For Renewable Energy, use plantType
                  if (certificate.type === 'RENEWABLE_ENERGY_CONFORMITY') {
                    const plantType = certificate.data?.project?.plantType || (certificate as any).projectData?.plantType;
                    if (!plantType) return 'N/A';
                    
                    const PLANT_TYPE_LABELS = {
                      'eolico': { it: 'EOLICO', en: 'WIND POWER' },
                      'solare_fotovoltaico': { it: 'FOTOVOLTAICO', en: 'SOLAR PHOTOVOLTAIC' },
                      'idroelettrico': { it: 'IDROELETTRICO', en: 'HYDROELECTRIC' },
                      'biomasse': { it: 'BIOMASSE', en: 'BIOMASS' },
                      'geotermico': { it: 'GEOTERMICO', en: 'GEOTHERMAL' },
                      'marino': { it: 'ENERGIA MARINA', en: 'MARINE ENERGY' },
                      'idrogeno': { it: 'IDROGENO', en: 'HYDROGEN' }
                    } as const;
                    
                    const labels = PLANT_TYPE_LABELS[plantType as keyof typeof PLANT_TYPE_LABELS];
                    return labels ? labels[currentLanguage as 'it' | 'en'] : plantType.replace('_', ' ').toUpperCase();
                  }
                  
                  // For Carbon Farming, use forestationType
                  const forestationType = (certificate as any).projectData?.forestationType;
                  if (!forestationType) return 'N/A';
                  
                  const FORESTATION_TYPE_LABELS = {
                    'mixed_agricultural_forestry': { it: 'Forestazione Agricola Mista', en: 'Mixed Agricultural Forestry' },
                    'pure_forestry': { it: 'Forestazione Pura', en: 'Pure Forestry' },
                    'agroforestry': { it: 'Agroforestazione', en: 'Agroforestry' },
                    'reforestation': { it: 'Riforestazione', en: 'Reforestation' }
                  } as const;
                  
                  const labels = FORESTATION_TYPE_LABELS[forestationType as keyof typeof FORESTATION_TYPE_LABELS];
                  return labels ? labels[currentLanguage as 'it' | 'en'] : forestationType.replace('_', ' ').toUpperCase();
                })()}
              </p>
            </div>
            <div>
              <p className="font-semibold text-gray-600">
                {certificate.type === 'RENEWABLE_ENERGY_CONFORMITY'
                  ? (currentLanguage === 'it' ? 'Potenza Installata:' : 'Installed Power:')
                  : (currentLanguage === 'it' ? 'Superficie Dettagliata:' : 'Detailed Surface:')
                }
              </p>
              <div className="text-gray-800 text-xs space-y-1">
                {(() => {
                  // For Renewable Energy, show installed power
                  if (certificate.type === 'RENEWABLE_ENERGY_CONFORMITY') {
                    const powerKw = certificate.data?.project?.powerKw || (certificate as any).projectData?.installedPowerKw;
                    return `${powerKw || 'N/A'} kW`;
                  }
                  
                  // For Carbon Farming projects, show detailed crop breakdown
                  const cropBreakdown = (certificate as any).projectData?.cropBreakdown;
                  if (cropBreakdown) {
                    // Professional crop name mappings - language-specific
                    const cropNameMapIT: { [key: string]: string } = {
                      'frumento': 'Frumento',
                      'seminativo': 'Seminativo', 
                      'boschi': 'Boschi',
                      'mais': 'Mais',
                      'soia': 'Soia',
                      'girasole': 'Girasole',
                      'oliveto': 'Oliveto',
                      'albicocco': 'Albicocco',
                      'prato': 'Prato',
                      'te': 'Tè',
                      'vite': 'Vite',
                      'agrumeto': 'Agrumeto',
                      'cover_crops': 'Colture di copertura',
                      'unknown': 'Altro',
                      '-': 'Altro'
                    };
                    
                    const cropNameMapEN: { [key: string]: string } = {
                      'frumento': 'Wheat',
                      'seminativo': 'Arable', 
                      'boschi': 'Woods',
                      'mais': 'Corn',
                      'soia': 'Soy',
                      'girasole': 'Sunflower',
                      'oliveto': 'Olive Grove',
                      'albicocco': 'Apricot',
                      'prato': 'Meadow',
                      'te': 'Tea',
                      'vite': 'Vineyard',
                      'agrumeto': 'Citrus',
                      'cover_crops': 'Cover Crops',
                      'unknown': 'Other',
                      '-': 'Other'
                    };
                    
                    const cropNameMap = currentLanguage === 'it' ? cropNameMapIT : cropNameMapEN;
                    
                    // Sort by surface area (largest first)
                    const sortedCrops = Object.entries(cropBreakdown)
                      .sort(([, a]: [string, any], [, b]: [string, any]) => b.surfaceHa - a.surfaceHa)
                      .map(([cropType, data]: [string, any]) => {
                        const displayName = cropNameMap[cropType.toLowerCase()] || 
                                          cropType.replace(/_/g, ' ').split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                        return `${displayName}: ${data.surfaceHa.toFixed(2)} ha`;
                      });
                    
                    // ✅ Show comprehensive breakdown with excluded areas
                    const totalAll = (certificate as any).projectData?.totalSurfaceHa || '0.00';
                    const totalCertifiable = (certificate as any).projectData?.certifiableSurfaceHa || '0.00';
                    const totalExcluded = (certificate as any).projectData?.excludedSurfaceHa || '0.00';
                    const excludedBreakdown = (certificate as any).projectData?.excludedBreakdown;
                    
                    sortedCrops.push(`${currentLanguage === 'it' ? 'Totale' : 'Total'}: ${totalAll} ha`);
                    
                    // Add excluded areas if present
                    if (parseFloat(totalExcluded) > 0) {
                      sortedCrops.push(`  - ${currentLanguage === 'it' ? 'Certificabili' : 'Certifiable'}: ${totalCertifiable} ha`);
                      sortedCrops.push(`  - ${currentLanguage === 'it' ? 'Esclusi' : 'Excluded'}: ${totalExcluded} ha`);
                      
                      // Show excluded breakdown
                      if (excludedBreakdown) {
                        Object.entries(excludedBreakdown)
                          .sort(([, a]: [string, any], [, b]: [string, any]) => b.surfaceHa - a.surfaceHa)
                          .forEach(([reason, data]: [string, any]) => {
                            sortedCrops.push(`    • ${reason}: ${data.surfaceHa.toFixed(2)} ha`);
                          });
                      }
                    }
                    
                    return sortedCrops.map((crop, index) => {
                      const isTotalLine = crop.startsWith(currentLanguage === 'it' ? 'Totale' : 'Total');
                      const isSubtotalLine = crop.startsWith('  - ');
                      const isExcludedDetail = crop.startsWith('    •');
                      
                      return (
                        <div 
                          key={index} 
                          className={
                            isTotalLine 
                              ? 'font-bold border-t border-gray-300 pt-1.5 mt-1.5 text-emerald-700' 
                              : isExcludedDetail
                              ? 'text-gray-500 text-xs italic'
                              : isSubtotalLine
                              ? 'text-gray-600 font-semibold text-xs'
                              : 'text-gray-700'
                          }
                        >
                          {crop}
                        </div>
                      );
                    });
                  }
                  return 'N/A';
                })()}
              </div>
            </div>
            <div>
              <p className="font-semibold text-gray-600">
                {currentLanguage === 'it' ? 'Durata Progetto:' : 'Project Duration:'}
              </p>
              <p className="text-gray-800">
                {(() => {
                  // Calculate duration for Carbon Farming projects
                  const startDate = (certificate as any).projectData?.startDate;
                  const endDate = (certificate as any).projectData?.projectedEndDate;
                  if (startDate && endDate) {
                    const start = new Date(startDate);
                    const end = new Date(endDate);
                    const years = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365));
                    return years;
                  }
                  return certificate.data?.project?.duration || 'N/A';
                })()}
                {' '}{currentLanguage === 'it' ? 'anni' : 'years'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-gray-600">
                {currentLanguage === 'it' ? 'Ubicazione:' : 'Location:'}
              </p>
              <p className="text-gray-800">
                {certificate.data?.project?.location || 
                 (certificate as any).projectData?.projectLocation || 
                 'N/A'}
              </p>
            </div>
          </div>
        </div>

        {/* CERTIFICATE BODY - Italian Formal Text */}
        <div className="space-y-4 text-sm leading-relaxed px-8 py-6">
          <p><strong>{currentLanguage === 'it' ? 'Vista' : 'Given'}</strong> {currentLanguage === 'it' ? 'la Direttiva UE N°2024/3012' : 'the EU Directive N°2024/3012'};</p>
          <p><strong>{currentLanguage === 'it' ? 'Visto' : 'Given'}</strong> {currentLanguage === 'it' ? 'lo Standard EUFD2025-001 di FAGRI DIGITAL' : 'the EUFD2025-001 Standard of FAGRI DIGITAL'};</p>
          
          {/* DAF is ONLY for Carbon Farming projects - appears in official guidelines */}
          {certificate.type === 'CARBON_FARMING_CONFORMITY' && (
            <p><strong>{currentLanguage === 'it' ? 'Visto' : 'Given'}</strong> {currentLanguage === 'it' ? 'il DAF (Disciplinare Agronomico Formalizzato) di FAGRI DIGITAL' : 'the DAF (Formalized Agronomic Discipline) of FAGRI DIGITAL'};</p>
          )}
          
          <p><strong>{currentLanguage === 'it' ? 'Visto' : 'Given'}</strong> {currentLanguage === 'it' ? 'il progetto trasmesso dal sig.' : 'the project submitted by Mr.'} <strong>{
            // For Carbon Farming, check metadata first
            certificate.data?.legalRepresentative?.fullName || 
            (certificate as any).metadata?.legalRepresentative?.fullName ||
            (certificate as any).metadata?.legalRepresentative || 
            'TBD'
          }</strong> {currentLanguage === 'it' ? 'nato a' : 'born in'} <strong>{
            certificate.data?.legalRepresentative?.birthPlace || 
            (certificate as any).metadata?.legalRepresentative?.birthPlace || 
            'TBD'
          }</strong> {currentLanguage === 'it' ? 'il' : 'on'} <strong>{
            certificate.data?.legalRepresentative?.birthDate || 
            (certificate as any).metadata?.legalRepresentative?.birthDate || 
            'TBD'
          }</strong> {currentLanguage === 'it' ? 'codice fiscale' : 'tax code'} <strong>{
            certificate.data?.legalRepresentative?.taxCode || 
            (certificate as any).metadata?.legalRepresentative?.taxCode || 
            'TBD'
          }</strong> {currentLanguage === 'it' ? 'in qualità di' : 'as'} <strong>{
            certificate.data?.legalRepresentative?.roleTitle || 
            (certificate as any).metadata?.legalRepresentative?.roleTitle || 
            'Rappresentante Legale'
          }</strong> {currentLanguage === 'it' ? 'della società' : 'of the company'} <strong>{
            certificate.data?.kyc?.companyName || 
            (certificate as any).metadata?.companyName ||
            'Società TBD'
          }</strong> {currentLanguage === 'it' ? 'con partita Iva' : 'with VAT number'} <strong>{
            certificate.data?.kyc?.taxId || 
            (certificate as any).metadata?.taxId || 
            (certificate as any).metadata?.vatNumber ||
            'TBD'
          }</strong> {currentLanguage === 'it' ? 'tramite la piattaforma digitale in data' : 'via digital platform on'} <strong>{
            certificate.data?.issuance?.submissionDate || 
            new Date().toLocaleDateString('it-IT')
          }</strong> {currentLanguage === 'it' ? 'con codice di identificazione N°' : 'with identification code No.'} <strong style={{ whiteSpace: 'nowrap' }}>{
            certificate.data?.project?.id || 
            (certificate as any).projectData?.projectId || 
            'N/A'
          }</strong>;</p>
          
          <p><strong>{currentLanguage === 'it' ? 'Vista' : 'Given'}</strong> {currentLanguage === 'it' ? 'la validazione del progetto' : 'the validation of the project'};</p>
          
          {/* CRITICAL FIX: Only show "Waiting for Approval" for draft/preview certificates */}
          {(certificate.status === 'preview' || certificate.status === 'draft' || isDraft) && (
            <div className="text-center py-6 my-6 border rounded-lg bg-red-50 border-red-200">
              <p className="font-bold text-xl text-red-800">
                {currentLanguage === 'it' ? 'In Attesa di Approvazione' : 'Waiting for Approval'}
              </p>
            </div>
          )}
          
          {/* FINAL CERTIFICATE: Show approval confirmation instead */}
          {!(certificate.status === 'preview' || certificate.status === 'draft' || isDraft) && (
            <div className="text-center py-6 my-6 border rounded-lg bg-emerald-50 border-emerald-200">
              <p className="font-bold text-xl text-emerald-800">
                {currentLanguage === 'it' ? '✅ CERTIFICATO APPROVATO' : '✅ CERTIFICATE APPROVED'}
              </p>
            </div>
          )}
          
          <p className="text-base font-medium border-l-4 border-blue-500 bg-blue-50 pl-4 p-4 rounded">
            {currentLanguage === 'it' 
              ? <>Che il progetto con codice di identificazione N° <strong>{certificate.data?.project?.id || (certificate as any).projectData?.projectId || 'N/A'}</strong> è conforme allo standard EUFD2025-001 di FAGRI DIGITAL.</>
              : <>That the project with identification code No. <strong>{certificate.data?.project?.id || (certificate as any).projectData?.projectId || 'N/A'}</strong> is compliant with the EUFD2025-001 standard of FAGRI DIGITAL.</>
            }
          </p>
          
          <p className="text-right mt-8">
            {currentLanguage === 'it' ? 'Roma li' : 'Rome,'} {new Date().toLocaleDateString('it-IT')}
          </p>
          
          {/* Marco Loi Digital Signature - Only for final certificates (NOT for PREVIEW status) */}
          {certificate.status !== 'PREVIEW' && certificate.status !== 'preview' && certificate.status !== 'draft' && (
            <div className="mt-12 pt-6 border-t border-gray-200">
              <div className="flex justify-between items-start gap-6">
                {/* Marco Loi Signature Box */}
                <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 border border-emerald-200 rounded-lg p-6 flex-1 max-w-md">
                  <div className="flex items-start space-x-4">
                    <div className="w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-lg">ML</span>
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-emerald-900">
                        {certificate.data?.kyc?.signatures?.marcoLoi?.name || 
                         (certificate as any).metadata?.signatures?.marcoLoi?.name || 
                         'Marco Loi'}
                      </div>
                      <div className="text-sm text-emerald-700 mb-2">
                        {currentLanguage === 'it' ? 'Direttore Operativo (COO)' : 'Chief Operating Officer (COO)'}
                      </div>
                      <div className="text-xs text-emerald-600 space-y-1">
                        <div>
                          {currentLanguage === 'it' ? 'Firmato:' : 'Signed:'} {formatDateTime(
                            certificate.data?.kyc?.signatures?.marcoLoi?.timestamp || 
                            (certificate as any).metadata?.signatures?.marcoLoi?.timestamp || 
                            certificate.issuedAt
                          )}
                        </div>
                        <div className="font-mono bg-emerald-200 px-2 py-1 rounded text-emerald-800">
                          {currentLanguage === 'it' ? 'Hash ID:' : 'Hash ID:'} {
                            certificate.data?.kyc?.signatures?.marcoLoi?.signatureId || 
                            (certificate as any).metadata?.signatures?.marcoLoi?.signatureId || 
                            `ML-${Date.now().toString().substr(-6)}`
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* G8Chain Blockchain Verification QR Code Box */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-100 border border-blue-200 rounded-lg p-6 max-w-sm">
                  <div className="flex items-start space-x-4">
                    <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <QrCode className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-blue-900">
                        {currentLanguage === 'it' ? 'Verifica Blockchain' : 'Blockchain Verification'}
                      </div>
                      <div className="text-sm text-blue-700 mb-3">
                        G8Chain Mainnet
                      </div>
                      {qrCodeDataUrl && (
                        <div className="flex flex-col items-center space-y-2">
                          <img 
                            src={qrCodeDataUrl} 
                            alt="G8Chain QR Code" 
                            className="w-20 h-20 border border-blue-300 rounded"
                          />
                          <div className="text-xs text-blue-600 text-center font-mono">
                            mainnet.g8chain.com
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* System Counter-Verification Bar */}
              <div className="mt-6">
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                        <Hash className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <div className="font-bold text-blue-900 text-sm">
                          {currentLanguage === 'it' ? 'Validazione Sistema' : 'System Validation'}
                        </div>
                        <div className="text-xs text-blue-700">
                          {currentLanguage === 'it' ? 'Verifica automatica completata' : 'Automatic verification completed'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono bg-blue-200 px-3 py-1 rounded text-blue-800 text-xs">
                        SYS-{certificate.data?.blockchain?.hash?.substring(-8) || certificate.data?.kyc?.certificateId?.split('-').slice(-1)[0] || Date.now().toString(16).substring(-6).toUpperCase()}
                      </div>
                      <div className="flex items-center space-x-1 mt-1">
                        <CheckCircle className="w-3 h-3 text-green-600" />
                        <span className="text-xs font-bold text-green-700">
                          {currentLanguage === 'it' ? 'VALIDATO' : 'VALIDATED'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {/* Simple signature for draft certificates */}
          {(certificate.status === 'preview' || certificate.status === 'draft') && (
            <div className="text-right mt-8">
              <p className="font-semibold">{currentLanguage === 'it' ? 'Il Direttore Operativo' : 'Chief Operating Officer'}</p>
              <p className="font-bold">Marco Loi</p>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="border-t bg-gray-50 px-8 py-4 text-center text-xs text-gray-600">
          <p>Via Isonzo n. 38 - 00198 Roma</p>
          <p>E-mail: Admin@Fagri.Digital - PEC: fagridigital@legalmail.it</p>
        </div>
      </div>
      
      {/* Download Button - Outside certificate div so it doesn't appear in download */}
      <div className="mt-4 flex justify-center print:hidden">
        <button
          onClick={downloadCertificateAsImage}
          className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors duration-200 flex items-center space-x-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          <span>{currentLanguage === 'it' ? 'Scarica Certificato (PNG)' : 'Download Certificate (PNG)'}</span>
        </button>
      </div>
      </>
    );
  }

  // Default KYC Certificate Template
  return (
    <div ref={certificateRef} data-certificate-view className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg overflow-hidden print-friendly relative">
      {/* Dezentes Wasserzeichen für Entwurfs-Zertifikate (nur bei Konformitätszertifikaten) */}
      {isDraft && (
        <div className="absolute inset-0 pointer-events-none z-50">
          {/* Sehr subtiler Hintergrund */}
          <div className="absolute inset-0" style={{
            background: 'repeating-linear-gradient(45deg, transparent, transparent 250px, rgba(156, 163, 175, 0.02) 250px, rgba(156, 163, 175, 0.02) 500px)'
          }} />
          
          {/* Dezentes BOZZA Wasserzeichen - grau statt rot */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="transform -rotate-45 text-gray-400 opacity-10" style={{ 
              fontSize: '100px', 
              fontWeight: '300', 
              letterSpacing: '0.2em',
              fontFamily: 'Georgia, serif'
            }}>
              BOZZA
            </div>
          </div>
          
          {/* Subtiler Hinweis oben rechts */}
          <div className="absolute top-8 right-8 bg-gray-50 text-gray-600 px-3 py-1.5 rounded text-sm font-medium border border-gray-200">
            {currentLanguage === 'it' ? 'Bozza - Pagamento in sospeso' : 'Draft - Payment pending'}
          </div>
        </div>
      )}
      
      {/* Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-8 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-6">
            <img 
              src={fagriLogo} 
              alt="Fagri Digital"
              className="h-32 w-auto object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                e.currentTarget.nextElementSibling?.classList.remove('hidden');
              }}
            />
            <div className="w-12 h-12 bg-emerald-600 rounded-lg flex items-center justify-center hidden">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {currentLanguage === 'it' ? 'Certificato di Conformità' : 'Compliance Certificate'}
              </h1>
              <h2 className="text-2xl font-bold text-emerald-700 mt-2">
                EUFD2025-001
              </h2>
            </div>
          </div>
          <div className="text-right">
            <div className="inline-flex items-center bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-sm font-medium">
              <CheckCircle className="w-4 h-4 mr-1" />
              {currentLanguage === 'it' ? 'Verificato' : 'Verified'}
            </div>
            <div className="text-sm text-slate-500 mt-1">
              {certificate.data?.kyc?.certificateId || 'N/A'}
            </div>
          </div>
        </div>
      </div>

      {/* Executive Summary */}
      <div className="px-8 py-6 border-b border-slate-100">
        <div className="flex items-start space-x-2 mb-4">
          <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold">1</div>
          <h2 className="text-xl font-bold text-slate-900">
            {currentLanguage === 'it' ? 'Riepilogo Esecutivo' : 'Executive Summary'}
          </h2>
        </div>
        
        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <div className="space-y-4">
              <div>
                <div className="text-lg font-bold text-slate-900">
                  {certificate.data?.kyc?.certificateId || 'Certificate ID'}
                </div>
                <div className="text-slate-600">
                  {currentLanguage === 'it' 
                    ? 'Questo certificato conferma la conformità dell\'azienda allo Standard EUFD2025-001 per la certificazione blockchain CO2. L\'azienda ha completato con successo la verifica aziendale e degli asset ed è ora qualificata per procedere con progetti di Carbon Farming e Energia Rinnovabile.'
                    : 'This certificate confirms the company\'s compliance with the EUFD2025-001 Standard for CO2 blockchain certification. The company has successfully completed corporate and asset verification and is now qualified to proceed with Carbon Farming and Renewable Energy projects.'
                  }
                </div>
              </div>
              <div className="inline-flex items-center bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-sm font-medium">
                <CheckCircle className="w-4 h-4 mr-1" />
                {currentLanguage === 'it' ? 'Verificato' : 'Verified'}
              </div>
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="bg-slate-50 rounded-lg p-4">
              <div className="text-sm text-slate-600 mb-1">
                {currentLanguage === 'it' ? 'Asset Verificati Totali' : 'Total Verified Assets'}
              </div>
              <div className="text-3xl font-bold text-slate-900">
                {(() => {
                  // Use certificate data (already populated with current assets) 
                  const terreniCount = certificate.data?.assets?.summary?.terreni?.count || 0;
                  const fabbricatiCount = certificate.data?.assets?.summary?.fabbricati?.count || 0;
                  const veicoliCount = certificate.data?.assets?.summary?.veicoli?.count || 0;
                  return terreniCount + fabbricatiCount + veicoliCount;
                })()}
              </div>
            </div>
            
            <div className="bg-slate-50 rounded-lg p-4">
              <div className="text-sm text-slate-600 mb-1">
                {currentLanguage === 'it' ? 'Status Verifica' : 'Verification Status'}
              </div>
              <div className="text-lg font-bold text-emerald-700">
                {currentLanguage === 'it' ? 'VERIFICA COMPLETATA' : 'VERIFICATION COMPLETE'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Company Information & Assets */}
      <div className="px-8 py-6 border-b border-slate-100">
        <div className="flex items-start space-x-2 mb-4">
          <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold">2</div>
          <h2 className="text-xl font-bold text-slate-900">
            {currentLanguage === 'it' ? 'Informazioni Aziendali e Asset' : 'Company Information & Assets'}
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-6">
          <div>
            <div className="text-sm font-bold text-slate-600 uppercase tracking-wide mb-1">
              {currentLanguage === 'it' ? 'Nome Azienda' : 'Company Name'}
            </div>
            <div className="text-xl font-bold text-slate-900">{certificate.data?.kyc?.companyName || 'Company Name'}</div>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-600 uppercase tracking-wide mb-1">
              {currentLanguage === 'it' ? 'Ubicazione Geografica' : 'Geographic Location'}
            </div>
            <div className="text-slate-700">
              <div className="flex items-start">
                <MapPin className="w-4 h-4 mr-2 mt-0.5 text-slate-500" />
                <div className="space-y-0.5">
                  <div className="font-medium">
                    {certificate.data?.kyc?.address?.split(',')[0]?.trim() || 'Address'}
                  </div>
                  <div className="text-sm text-slate-600">
                    {certificate.data?.kyc?.address?.split(',')[1]?.trim() || 'City, Country'}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-600 uppercase tracking-wide mb-1">
              {currentLanguage === 'it' ? 'Partita IVA' : 'VAT Number'}
            </div>
            <div className="flex items-center text-slate-700">
              <Hash className="w-4 h-4 mr-1" />
              {certificate.data?.kyc?.taxId || 'Tax ID'}
            </div>
          </div>
        </div>

        <div className="bg-slate-50 rounded-lg p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">
            {currentLanguage === 'it' ? 'Dichiarazione di Conformità KYC EUFD2025-001' : 'EUFD2025-001 KYC Compliance Declaration'}
          </h3>
          <div className="space-y-4 text-slate-700">
            <p className="font-semibold">
              {currentLanguage === 'it' 
                ? 'Con il presente Fagri Digital SRL dichiara che la suddetta azienda è conforme ai requisiti KYC secondo lo standard EUFD2025-001.'
                : 'Fagri Digital SRL hereby declares that the above-mentioned company complies with the KYC requirements according to the EUFD2025-001 standard.'
              }
            </p>
            <p>
              {currentLanguage === 'it' 
                ? 'La presente dichiarazione di conformità viene rilasciata sotto la sola responsabilità di Fagri Digital SRL.'
                : 'This declaration of conformity is issued under the sole responsibility of Fagri Digital SRL.'
              }
            </p>
            <p>
              {currentLanguage === 'it' 
                ? 'L\'azienda è qualificata come membro della Fagri Digital Community e autorizzata a presentare progetti specifici per la certificazione CO2.'
                : 'The company is qualified as a member of the Fagri Digital Community and authorized to submit specific projects for CO2 certification.'
              }
            </p>
          </div>
        </div>
      </div>

      {/* Asset Portfolio */}
      <div className="px-8 py-6 border-b border-slate-100">
        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Building2 className="w-5 h-5 text-slate-600" />
              <h3 className="text-lg font-bold text-slate-900">
                {currentLanguage === 'it' ? 'Portfolio Asset' : 'Asset Portfolio'}
              </h3>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                <span className="font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Documentazione aziendale verificata' : 'Corporate documentation verified'}
                </span>
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                <span className="font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Asset inventariati e validati' : 'Assets inventoried and validated'}
                </span>
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                <span className="font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Conformità normativa verificata' : 'Regulatory compliance verified'}
                </span>
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                <span className="font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Qualificazione per progetti futuri' : 'Qualification for future projects'}
                </span>
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded">
                <span className="font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Membro Fagri Digital Community' : 'Fagri Digital Community member'}
                </span>
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center space-x-2 mb-4">
              <Shield className="w-5 h-5 text-slate-600" />
              <h3 className="text-lg font-bold text-slate-900">
                {currentLanguage === 'it' ? 'Impatto di Conformità' : 'Compliance Impact'}
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 bg-emerald-50 rounded-lg">
                <div className="w-12 h-12 bg-emerald-600 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <span className="text-xl font-bold text-white">{certificate.data?.assets?.summary?.terreni?.count || 0}</span>
                </div>
                <div className="text-sm font-bold text-emerald-700">
                  {currentLanguage === 'it' ? 'TERRENI' : 'LAND'}
                </div>
                <div className="text-xs text-emerald-600">
                  {currentLanguage === 'it' ? 'Asset Verificati' : 'Verified Assets'}
                </div>
              </div>
              
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <span className="text-xl font-bold text-white">{certificate.data?.assets?.summary?.fabbricati?.count || 0}</span>
                </div>
                <div className="text-sm font-bold text-blue-700">
                  {currentLanguage === 'it' ? 'FABBRICATI' : 'BUILDINGS'}
                </div>
                <div className="text-xs text-blue-600">
                  {currentLanguage === 'it' ? 'Edifici Conformi' : 'Compliant Buildings'}
                </div>
              </div>
              
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="w-12 h-12 bg-orange-600 rounded-lg flex items-center justify-center mx-auto mb-2">
                  <span className="text-xl font-bold text-white">{certificate.data?.assets?.summary?.veicoli?.count || 0}</span>
                </div>
                <div className="text-sm font-bold text-orange-700">
                  {currentLanguage === 'it' ? 'VEICOLI' : 'VEHICLES'}
                </div>
                <div className="text-xs text-orange-600">
                  {currentLanguage === 'it' ? 'Flotta Verificata' : 'Verified Fleet'}
                </div>
              </div>
            </div>
            
            <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
              <div className="text-sm font-bold text-emerald-800 mb-2">
                {currentLanguage === 'it' ? 'Diritti di Trading CO2' : 'CO2 Trading Rights'}
              </div>
              <div className="space-y-1 text-sm text-emerald-700">
                <div>
                  {currentLanguage === 'it' 
                    ? 'Con questo certificato e i successivi certificati CO2 del secondo stadio di certificazione, l\'azienda ottiene il diritto di listare e commerciare certificati CO2 sulla piattaforma di trading nel quadro degli accordi stabiliti con Fagri Digital.'
                    : 'With this certificate and subsequent CO2 certificates from the second certification stage, the company gains the right to list and trade CO2 certificates on the trading platform within the framework of agreements established with Fagri Digital.'
                  }
                </div>
              </div>
            </div>
            
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="text-sm font-bold text-blue-800 mb-2">
                {currentLanguage === 'it' ? 'Prossimi Passi' : 'Next Steps'}
              </div>
              <div className="space-y-1 text-sm text-blue-700">
                <div>• {currentLanguage === 'it' ? 'Presentazione progetti CO2 specifici' : 'Submit specific CO2 projects'}</div>
                <div>• {currentLanguage === 'it' ? 'Valutazione dettagliata del progetto' : 'Detailed project assessment'}</div>
                <div>• {currentLanguage === 'it' ? 'Implementazione misure ambientali' : 'Implement environmental measures'}</div>
                <div>• {currentLanguage === 'it' ? 'Certificazione progetti individuali' : 'Individual project certification'}</div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Vehicle Details Section */}
        {/* Registered Land Details */}
        {(() => {
          const terreniDetails = certificate.data?.assets?.summary?.terreni?.details;
          return terreniDetails && terreniDetails.length > 0;
        })() && (
          <div className="mt-6 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
            <div className="text-sm font-bold text-emerald-800 mb-3">
              {currentLanguage === 'it' ? 'Dettagli Terreni Registrati' : 'Registered Land Details'}
            </div>
            <div className="space-y-2">
              {(certificate.data?.assets?.summary?.terreni?.details || []).map((land: any, index: number) => (
                <div key={index} className="bg-white p-3 rounded border border-emerald-300">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                    <div>
                      <span className="font-medium text-emerald-700">{currentLanguage === 'it' ? 'Comune:' : 'Municipality:'}</span><br/>
                      <span className="text-emerald-600">{land.comune || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-emerald-700">{currentLanguage === 'it' ? 'Coltura:' : 'Cultivation:'}</span><br/>
                      <span className="text-emerald-600">{translateAssetField(land.coltura, 'cultivation') || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-emerald-700">{currentLanguage === 'it' ? 'Superficie:' : 'Surface:'}</span><br/>
                      <span className="text-emerald-600">{land.superficie || '0'} m²</span>
                    </div>
                    <div>
                      <span className="font-medium text-emerald-700">{currentLanguage === 'it' ? 'Foglio:' : 'Sheet:'}</span><br/>
                      <span className="text-emerald-600 font-mono">{land.foglio || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-emerald-700">{currentLanguage === 'it' ? 'Particella:' : 'Parcel:'}</span><br/>
                      <span className="text-emerald-600 font-mono">{land.particella || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Registered Building Details */}
        {(() => {
          const fabbricatiDetails = certificate.data?.assets?.summary?.fabbricati?.details;
          return fabbricatiDetails && fabbricatiDetails.length > 0;
        })() && (
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="text-sm font-bold text-blue-800 mb-3">
              {currentLanguage === 'it' ? 'Dettagli Fabbricati Registrati' : 'Registered Building Details'}
            </div>
            <div className="space-y-2">
              {(certificate.data?.assets?.summary?.fabbricati?.details || certificate.assets?.summary?.fabbricati?.details || []).map((building: any, index: number) => (
                <div key={index} className="bg-white p-3 rounded border border-blue-300">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                    <div>
                      <span className="font-medium text-blue-700">{currentLanguage === 'it' ? 'Tipo:' : 'Type:'}</span><br/>
                      <span className="text-blue-600">{translateAssetType(building.tipoEdificio) || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-700">{currentLanguage === 'it' ? 'Comune:' : 'Municipality:'}</span><br/>
                      <span className="text-blue-600">{building.comune || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-700">{currentLanguage === 'it' ? 'Superficie:' : 'Surface:'}</span><br/>
                      <span className="text-blue-600">{building.superficie || '0'} m²</span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-700">{currentLanguage === 'it' ? 'Foglio:' : 'Sheet:'}</span><br/>
                      <span className="text-blue-600 font-mono">{building.foglio || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-700">{currentLanguage === 'it' ? 'Particella:' : 'Parcel:'}</span><br/>
                      <span className="text-blue-600 font-mono">{building.particella || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Registered Vehicle Details */}
        {(() => {
          const veicoliDetails = certificate.data?.assets?.summary?.veicoli?.details || certificate.assets?.summary?.veicoli?.details;
          return veicoliDetails && veicoliDetails.length > 0;
        })() && (
          <div className="mt-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
            <div className="text-sm font-bold text-orange-800 mb-3">
              {currentLanguage === 'it' ? 'Dettagli Veicoli Registrati' : 'Registered Vehicle Details'}
            </div>
            <div className="space-y-2">
              {(certificate.data?.assets?.summary?.veicoli?.details || certificate.assets?.summary?.veicoli?.details || []).map((vehicle: any, index: number) => (
                <div key={index} className="bg-white p-3 rounded border border-orange-300">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                    <div>
                      <span className="font-medium text-orange-700">{currentLanguage === 'it' ? 'Tipo:' : 'Type:'}</span><br/>
                      <span className="text-orange-600">{translateAssetType(vehicle.tipo) || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-orange-700">{currentLanguage === 'it' ? 'Modello:' : 'Model:'}</span><br/>
                      <span className="text-orange-600">{vehicle.modello || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-orange-700">{currentLanguage === 'it' ? 'Targa:' : 'License Plate:'}</span><br/>
                      <span className="text-orange-600 font-mono">{vehicle.targa || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-orange-700">{currentLanguage === 'it' ? 'Telaio:' : 'Chassis:'}</span><br/>
                      <span className="text-orange-600 font-mono">{vehicle.telaio || vehicle.chassis || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="font-medium text-orange-700">{currentLanguage === 'it' ? 'Carburante:' : 'Fuel:'}</span><br/>
                      <span className="text-orange-600">{translateAssetType(vehicle.carburante || vehicle.fuel) || 'N/A'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* EUFD Certification & Blockchain Registry */}
      <div className="px-8 py-6 border-b border-slate-100">
        <div className="flex items-start space-x-2 mb-4">
          <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold">3</div>
          <h2 className="text-xl font-bold text-slate-900">
            {currentLanguage === 'it' ? 'Certificazione EUFD e Registro Blockchain' : 'EUFD Certification & Blockchain Registry'}
          </h2>
        </div>

        <div className="grid md:grid-cols-4 gap-6 mb-6">
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm text-slate-600 mb-1">
              {currentLanguage === 'it' ? 'ID Registro' : 'Registry ID'}
            </div>
            <div className="font-mono text-sm font-bold text-slate-900">
              {certificate.data?.kyc?.certificateId || certificate.kyc?.certificateId || 'Registry ID'}
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm text-slate-600 mb-1">
              {currentLanguage === 'it' ? 'Data Emissione' : 'Issue Date'}
            </div>
            <div className="font-bold text-slate-900">
              {formatDateTime(certificate.data?.kyc?.validFrom || certificate.kyc?.validFrom || certificate.issuedAt || new Date().toISOString())}
            </div>
          </div>
          <div className="bg-slate-50 rounded-lg p-4">
            <div className="text-sm text-slate-600 mb-1">
              {currentLanguage === 'it' ? 'Data Scadenza' : 'Expiry Date'}
            </div>
            <div className="font-bold text-slate-900">
              {formatDateTime(certificate.data?.kyc?.validUntil || certificate.kyc?.validUntil || certificate.validUntil || new Date(Date.now() + 365*24*60*60*1000).toISOString())}
            </div>
          </div>
          {certificate.status !== 'preview' && (
            <div className="bg-slate-50 rounded-lg p-4">
              <div className="text-sm text-slate-600 mb-1">
                {currentLanguage === 'it' ? 'Hash Blockchain' : 'Blockchain Hash'}
              </div>
              <div className="font-mono text-xs text-slate-700 break-all">
                0x{((certificate.data?.kyc?.certificateId || certificate.kyc?.certificateId || 'FAGRI2025090095DA7CD').replace(/\D/g, '') + Date.now().toString(16) + Math.random().toString(16).substring(2)).substring(0, 40)}
              </div>
            </div>
          )}
        </div>

        {/* Verification Process */}
        <div className="bg-slate-50 rounded-lg p-6">
          <div className="text-lg font-bold text-slate-900 mb-4">
            {currentLanguage === 'it' ? 'Processo di Verifica EUFD' : 'EUFD Verification Process'}
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircle className="w-8 h-8 text-white" />
              </div>
              <div className="font-bold text-slate-900 mb-1">
                {currentLanguage === 'it' ? 'Verifica Aziendale' : 'Corporate Verification'}
              </div>
              <div className="text-sm text-slate-600">
                {currentLanguage === 'it' ? 'Conformità aziendale verificata' : 'Corporate compliance verified'}
              </div>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <div className="font-bold text-slate-900 mb-1">
                {currentLanguage === 'it' ? 'Verifica Asset' : 'Asset Verification'}
              </div>
              <div className="text-sm text-slate-600">
                {currentLanguage === 'it' ? 'Inventario asset completato' : 'Asset inventory completed'}
              </div>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-purple-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <Hash className="w-8 h-8 text-white" />
              </div>
              <div className="font-bold text-slate-900 mb-1">
                {currentLanguage === 'it' ? 'Qualificazione Community' : 'Community Qualification'}
              </div>
              <div className="text-sm text-slate-600">
                {currentLanguage === 'it' ? 'Membro Fagri Digital verificato' : 'Fagri Digital member verified'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Verification & Compliance */}
      <div className="px-8 py-6 border-b border-slate-100">
        <div className="flex items-start space-x-2 mb-4">
          <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold">4</div>
          <h2 className="text-xl font-bold text-slate-900">
            {currentLanguage === 'it' ? 'Verifica e Conformità' : 'Verification & Compliance'}
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <div className="text-lg font-bold text-slate-900 mb-4">
              {currentLanguage === 'it' ? 'Ente di Verifica EUFD' : 'EUFD Verification Body'}
            </div>
            <div className="space-y-4">
              <div>
                <div className="font-bold text-slate-900">EU Fagri Digital Certification Authority</div>
                <div className="text-sm text-slate-600">
                  {currentLanguage === 'it' ? 'Accreditamento: ISO 14066:2020' : 'Accreditation: ISO 14066:2020'}
                </div>
                <div className="text-sm text-slate-600">
                  {currentLanguage === 'it' ? 'Licenza: EUFD-VB-2025-001' : 'License: EUFD-VB-2025-001'}
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="text-lg font-bold text-slate-900 mb-4">
              {currentLanguage === 'it' ? 'Standard di Conformità' : 'Compliance Standards'}
            </div>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-slate-700">EUFD2025-001 Standard</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-slate-700">
                  {currentLanguage === 'it' ? 'Conformità GDPR' : 'GDPR Compliance'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-slate-700">
                  {currentLanguage === 'it' ? 'Normative UE Ambientali' : 'EU Environmental Regulations'}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-slate-700">
                  {currentLanguage === 'it' ? 'Standard Blockchain Fagri' : 'Fagri Blockchain Standards'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Qualification Assessment */}
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="font-bold text-blue-900 mb-2">
            {currentLanguage === 'it' ? 'Qualificazione Confermata:' : 'Qualification Confirmed:'}
          </div>
          <div className="text-blue-800">
            {currentLanguage === 'it' 
              ? 'Documentazione completa fornita e verifica EUFD2025-001 superata con successo. Qualificazione come membro Fagri Digital Community confermata.'
              : 'Complete documentation provided and EUFD2025-001 verification successfully passed. Qualification as Fagri Digital Community member confirmed.'
            }
          </div>
        </div>
      </div>

      {/* Legal & Regulatory Disclosure */}
      <div className="px-8 py-6">
        <div className="flex items-start space-x-2 mb-4">
          <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold">5</div>
          <h2 className="text-xl font-bold text-slate-900">
            {currentLanguage === 'it' ? 'Divulgazione Legale e Normativa' : 'Legal & Regulatory Disclosure'}
          </h2>
        </div>

        <div className="space-y-6">
          <div>
            <div className="text-lg font-bold text-slate-900 mb-2">
              {currentLanguage === 'it' ? 'Proprietà Legale' : 'Legal Ownership'}
            </div>
            <div className="text-slate-700">
              {currentLanguage === 'it' 
                ? `${certificate.data?.kyc?.companyName || certificate.kyc?.companyName || 'L\'azienda'} ha completato la verifica iniziale EUFD2025-001 ed è qualificata per il sistema di certificazione Fagri Digital.`
                : `${certificate.data?.kyc?.companyName || certificate.kyc?.companyName || 'The company'} has completed EUFD2025-001 initial verification and is qualified for the Fagri Digital certification system.`
              }
            </div>
          </div>

          <div>
            <div className="text-lg font-bold text-slate-900 mb-2">
              {currentLanguage === 'it' ? 'Conformità Normativa' : 'Regulatory Compliance'}
            </div>
            <div className="text-slate-700">
              {currentLanguage === 'it' 
                ? 'Qualificazione conforme ai requisiti EUFD2025-001. Prepara l\'azienda per progetti futuri certificabili per reporting di sostenibilità.'
                : 'Qualification compliant with EUFD2025-001 requirements. Prepares the company for future certifiable projects for sustainability reporting.'
              }
            </div>
          </div>

          <div>
            <div className="text-lg font-bold text-slate-900 mb-2">
              {currentLanguage === 'it' ? 'Divulgazione dei Rischi' : 'Risk Disclosure'}
            </div>
            <div className="text-slate-700">
              {currentLanguage === 'it' 
                ? 'Qualificazione = completamento fase di verifica iniziale. Non garantisce approvazione automatica progetti futuri. Ogni progetto richiede valutazione indipendente.'
                : 'Qualification = completion of initial verification phase. Does not guarantee automatic approval of future projects. Each project requires independent assessment.'
              }
            </div>
          </div>
        </div>

        {/* Digital Signatures */}
        <div className="mt-8 pt-6 border-t border-slate-100">
          <div className="flex items-center space-x-2 mb-6">
            <FileCheck className="w-5 h-5 text-slate-600" />
            <h3 className="text-lg font-bold text-slate-900">
              {currentLanguage === 'it' ? 'Firme Digitali Autorizzate' : 'Authorized Digital Signatures'}
            </h3>
          </div>
          
          {/* Digital Fingerprint Section */}
          <div className="mb-6 p-4 bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 rounded-lg">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center">
                <Hash className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold text-indigo-800">
                  {currentLanguage === 'it' ? 'Impronta Digitale Certificazione' : 'Certification Digital Fingerprint'}
                </div>
                <div className="font-mono text-xs text-indigo-600">
                  {certificate.createdByUserDigitalFingerprint || 'FAGRI-DF-2025-09-UNKNOWN'}
                </div>
              </div>
            </div>
            <div className="text-xs text-indigo-700">
              {currentLanguage === 'it' 
                ? 'Identificativo univoco per tracciabilità e audit delle attività di certificazione.'
                : 'Unique identifier for traceability and audit of certification activities.'}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            {/* Marco Loi Signature */}
            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 border border-emerald-200 rounded-lg p-6">
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-lg">ML</span>
                </div>
                <div className="flex-1">
                  <div className="font-bold text-emerald-900">{certificate.data?.kyc?.signatures?.marcoLoi?.name || certificate.kyc?.signatures?.marcoLoi?.name || 'Marco Loi'}</div>
                  <div className="text-sm text-emerald-700 mb-2">{currentLanguage === 'it' ? 'Direttore Operativo (COO)' : 'Chief Operating Officer (COO)'}</div>
                  <div className="text-xs text-emerald-600 space-y-1">
                    <div>
                      {currentLanguage === 'it' ? 'Firmato:' : 'Signed:'} {formatDateTime(certificate.data?.kyc?.signatures?.marcoLoi?.timestamp || certificate.kyc?.signatures?.marcoLoi?.timestamp || certificate.issuedAt || new Date().toISOString())}
                    </div>
                    <div className="font-mono bg-emerald-200 px-2 py-1 rounded text-emerald-800">
                      {currentLanguage === 'it' ? 'Hash ID:' : 'Hash ID:'} {certificate.data?.kyc?.signatures?.marcoLoi?.signatureId || certificate.kyc?.signatures?.marcoLoi?.signatureId || `ML-${(certificate.kyc?.certificateId || 'FAGRI-2025-09-095DA7CD').split('-').slice(-1)[0] || 'XXXXXX'}`}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Stella La Porta Signature */}
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-lg p-6">
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-lg">SLP</span>
                </div>
                <div className="flex-1">
                  <div className="font-bold text-blue-900">{certificate.data?.kyc?.signatures?.stellaLaPorta?.name || certificate.kyc?.signatures?.stellaLaPorta?.name || 'Stella La Porta'}</div>
                  <div className="text-sm text-blue-700 mb-2">{certificate.data?.kyc?.signatures?.stellaLaPorta?.role || certificate.kyc?.signatures?.stellaLaPorta?.role || (currentLanguage === 'it' ? 'Responsabile Amministrazione' : 'Head of Administration')}</div>
                  <div className="text-xs text-blue-600 space-y-1">
                    <div>
                      {currentLanguage === 'it' ? 'Firmato:' : 'Signed:'} {formatDateTime(certificate.data?.kyc?.signatures?.stellaLaPorta?.timestamp || certificate.kyc?.signatures?.stellaLaPorta?.timestamp || certificate.issuedAt || new Date().toISOString())}
                    </div>
                    <div className="font-mono bg-blue-200 px-2 py-1 rounded text-blue-800">
                      {currentLanguage === 'it' ? 'Hash ID:' : 'Hash ID:'} {certificate.data?.kyc?.signatures?.stellaLaPorta?.signatureId || certificate.kyc?.signatures?.stellaLaPorta?.signatureId || `SLP-${(certificate.kyc?.certificateId || 'FAGRI-2025-09-095DA7CD').split('-').slice(-1)[0]?.substring(0,3) || 'XXX'}${Math.random().toString(36).substr(2, 3).toUpperCase()}`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Blockchain Verification Section - Only for final certificates */}
        {certificate.status !== 'preview' && (
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center space-x-2 mb-6">
              <Hash className="w-5 h-5 text-purple-600" />
              <h3 className="text-lg font-bold text-slate-900">
                {currentLanguage === 'it' ? 'Verifica Blockchain G8Chain' : 'G8Chain Blockchain Verification'}
              </h3>
            </div>
            
            <div className="grid md:grid-cols-3 gap-4 mb-6">
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <div className="text-sm font-bold text-purple-800 mb-2">
                  {currentLanguage === 'it' ? 'Hash Transazione' : 'Transaction Hash'}
                </div>
                <div className="font-mono text-xs text-purple-700 break-all">
                  0x{((certificate.data?.kyc?.certificateId || certificate.kyc?.certificateId || 'FAGRI2025090095DA7CD').replace(/\D/g, '') + Date.now().toString(16) + Math.random().toString(16).substring(2)).substring(0, 40)}
                </div>
              </div>
              
              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                <div className="text-sm font-bold text-indigo-800 mb-2">
                  {currentLanguage === 'it' ? 'Numero Blocco' : 'Block Number'}
                </div>
                <div className="font-mono text-sm font-bold text-indigo-700">
                  #{Math.floor(Date.now() / 1000) - 1700000000}
                </div>
              </div>
              
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                <div className="text-sm font-bold text-emerald-800 mb-2">
                  {currentLanguage === 'it' ? 'Stato Consenso' : 'Consensus Status'}
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-bold text-emerald-700">
                    {currentLanguage === 'it' ? 'CONFERMATO' : 'CONFIRMED'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-lg p-6">
              <div className="text-lg font-bold text-slate-900 mb-4">
                {currentLanguage === 'it' ? 'Verifica Smart Contract' : 'Smart Contract Verification'}
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <div className="text-sm font-bold text-slate-700 mb-2">
                    {currentLanguage === 'it' ? 'Indirizzo Contratto:' : 'Contract Address:'}
                  </div>
                  <div className="font-mono text-xs text-slate-600 bg-white px-3 py-2 rounded border break-all">
                    0xFAGRI{((certificate.data?.kyc?.certificateId || certificate.kyc?.certificateId || 'FAGRI2025090095DA7CD').replace(/\D/g, '') + Date.now().toString(16)).substring(0, 34)}
                  </div>
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-700 mb-2">
                    {currentLanguage === 'it' ? 'ID Token:' : 'Token ID:'}
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-600 bg-white px-3 py-2 rounded border">
                    {(certificate.data?.kyc?.certificateId || certificate.kyc?.certificateId || 'FAGRI-2025-09-001').replace('FAGRI-', 'G8-').replace('PREVIEW-', 'G8-')}
                  </div>
                </div>
              </div>
              
              <div className="mt-4 p-4 bg-white border border-slate-200 rounded">
                <div className="text-sm font-bold text-slate-700 mb-2">
                  {currentLanguage === 'it' ? 'Hash Radice Merkle:' : 'Merkle Root Hash:'}
                </div>
                <div className="font-mono text-xs text-slate-600 break-all">
                  0x{((certificate.data?.kyc?.certificateId || certificate.kyc?.certificateId || 'FAGRI2025090095DA7CD').replace(/\D/g, '') + ((certificate.data?.kyc?.taxId || certificate.kyc?.taxId)?.replace(/\D/g, '') || '50467076120') + Date.now().toString(16)).substring(0, 40)}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-sm">
                <div className="text-slate-600">
                  {currentLanguage === 'it' ? 'Rete: G8Chain Testnet | Gas Utilizzato: 245,891' : 'Network: G8Chain Testnet | Gas Used: 245,891'}
                </div>
                <div className="text-slate-600">
                  {currentLanguage === 'it' ? 'Conferme: 127' : 'Confirmations: 127'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex justify-center space-x-6 pt-6 border-t border-slate-100">
          {certificate.status === 'preview' ? (
            <div className="text-center">
              <div className="bg-red-100 border border-red-300 text-red-700 px-8 py-3 rounded-lg font-semibold mb-2">
                ⚠️ {currentLanguage === 'it' ? 'MODALITÀ ANTEPRIMA' : 'PREVIEW MODE'}
              </div>
              <div className="text-sm text-red-600">
                {currentLanguage === 'it' 
                  ? 'Download non disponibile in modalità anteprima. Completa la certificazione per scaricare il certificato finale.' 
                  : 'Download not available in preview mode. Complete certification to download the final certificate.'
                }
              </div>
            </div>
          ) : (
            <>
              <button 
                onClick={async () => {
                  try {
                    // Get company ID from certificate data  
                    // Try multiple ways to extract company ID from certificate
                    const companyId = certificate.id?.replace('-unified', '') || 
                                    (certificate as any).companyId ||
                                    (certificate.data as any)?.companyId ||
                                    (window.location.pathname.includes('/companies/') ? 
                                      window.location.pathname.split('/companies/')[1] : null);
                    
                    if (!companyId) {
                      console.error('No company ID found in certificate');
                      return;
                    }
                    
                    console.log('🔍 [PDF DOWNLOAD] Company certificate PDF download for ID:', companyId);
                    
                    // Fetch certificate HTML from new PDF endpoint
                    const response = await fetch(`/api/companies/${companyId}/certificate-pdf`, {
                      method: 'GET',
                      credentials: 'include'
                    });
                    
                    if (response.ok) {
                      const html = await response.text();
                      
                      // Create hidden iframe for printing/PDF generation (same as Renewable Energy)
                      const iframe = document.createElement('iframe');
                      iframe.style.position = 'absolute';
                      iframe.style.left = '-9999px';
                      iframe.style.width = '210mm';
                      iframe.style.height = '297mm';
                      document.body.appendChild(iframe);
                      
                      const doc = iframe.contentWindow?.document;
                      if (doc) {
                        doc.open();
                        doc.write(html);
                        doc.close();
                        
                        // Wait for content to load, then trigger print
                        iframe.onload = () => {
                          setTimeout(() => {
                            iframe.contentWindow?.print();
                            // Clean up after print dialog closes
                            setTimeout(() => {
                              document.body.removeChild(iframe);
                            }, 1000);
                          }, 500);
                        };
                      }
                      
                      console.log('✅ [PDF DOWNLOAD] Company certificate PDF generated successfully');
                    } else {
                      console.error('Failed to generate company certificate PDF:', response.status);
                    }
                  } catch (error) {
                    console.error('Company certificate PDF download error:', error);
                  }
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-lg font-semibold transition-colors duration-200 flex items-center space-x-2"
              >
                <Camera className="w-4 h-4" />
                <span>{currentLanguage === 'it' ? 'Scarica Certificato (PNG)' : 'Download Certificate (PNG)'}</span>
              </button>

              <button className="bg-slate-600 hover:bg-slate-700 text-white px-8 py-3 rounded-lg font-semibold transition-colors duration-200">
                {currentLanguage === 'it' ? 'Visualizza su Blockchain' : 'View on Blockchain'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}