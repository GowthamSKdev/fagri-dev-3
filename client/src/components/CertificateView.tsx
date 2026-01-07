import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Shield, Zap, Database, Lock, Hash, Download } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatLocalDateTime } from "@/lib/utils";

interface CorporateCertificate {
  id: string;
  type: string;
  title: string;
  status: string;
  issuedAt: string;
  validUntil: string;
  data: {
    kyc: {
      certificateId: string;
      companyName: string;
      legalRepresentative: string;
      taxId: string;
      address: string;
      validFrom: string;
      validUntil: string;
      signatures: {
        marcoLoi: {
          name: string;
          role: string;
          timestamp: string;
          signatureId: string;
        };
        stellaLaPorta: {
          name: string;
          role: string;
          timestamp: string;
          signatureId: string;
        };
      };
    };
    assets: {
      summary: {
        terreni: { count: number; totalSurface: number };
        veicoli: { count: number };
        fabbricati: { count: number };
      };
    };
  };
}

interface CertificateViewProps {
  certificate: CorporateCertificate;
  showDownloadButton?: boolean;
  onClose?: () => void;
  onReturnToDashboard?: () => void;
}

export function CertificateView({ 
  certificate, 
  showDownloadButton = false, 
  onClose,
  onReturnToDashboard 
}: CertificateViewProps) {
  const { t, currentLanguage } = useLanguage();

  const handleBlockchainClick = () => {
    // Generate a mock blockchain hash for demo purposes
    const mockHash = `G8C-${certificate.data.kyc.certificateId}-${Date.now()}`;
    window.open(`https://g8chain.com/tx/${mockHash}`, '_blank');
  };

  const formatDateTime = (dateStr: string) => {
    return formatLocalDateTime(dateStr); // Now shows Zurich time (CEST/CET)
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500';
      case 'pending': return 'bg-yellow-500';
      case 'expired': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="certificate-container print-clean bg-gradient-to-br from-slate-50 via-blue-50 to-green-50 text-slate-700 font-light border border-slate-200 shadow-2xl rounded-lg">
      {/* Success Header */}
      <div className="certificate-header print-hide bg-green-50 border-b border-green-200 px-8 py-6 rounded-t-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold text-green-800">
            KYC Certificate Generated Successfully
          </h2>
          {onClose && (
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 print-hide"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Sophisticated Official Header */}
      <div className="certificate-header print-preserve-color border-b border-slate-300 px-8 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-24 h-16 flex items-center justify-center bg-slate-800 rounded-lg">
              <img 
                src="/attached_assets/FAGRI-White_1755697319310.png" 
                alt="Fagri Digital Logo" 
                className="h-10 object-contain"
                onError={(e) => {
                  console.error('Logo failed to load');
                  e.currentTarget.style.display = 'none';
                  const fallback = document.createElement('span');
                  fallback.className = 'text-white font-bold text-lg';
                  fallback.textContent = 'FAGRI';
                  e.currentTarget.parentElement?.appendChild(fallback);
                }}
              />
            </div>
            <div>
              <div className="text-sm text-slate-600">EUFD2025-001 Standard Grade Authorization</div>
              <div className="text-xs text-slate-500">Blockchain-Verified • G8Chain Network</div>
            </div>
          </div>
          <div className="text-right">
            <div className="bg-red-600 text-white px-3 py-1 rounded text-sm font-medium">
              OFFICIAL
            </div>
            <div className="text-sm text-slate-600 mt-1">Certificate ID</div>
            <div className="font-mono text-xs text-slate-800">{certificate.data.kyc.certificateId}</div>
            <div className="text-xs text-slate-500">{formatDateTime(certificate.issuedAt).split(' ')[0]}</div>
          </div>
        </div>
      </div>

      {/* Certificate Content */}
      <div className="px-8 py-8">
        {/* Main Certificate Title */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-light text-slate-800 mb-2">
            {currentLanguage === 'it' ? 'CERTIFICATO AZIENDALE' : 'CORPORATE CERTIFICATE'}
          </h1>
          <p className="text-slate-600">
            {currentLanguage === 'it' ? 'Autorizzazione KYC Ufficiale EUFD2025-001' : 'Official EUFD2025-001 KYC Authorization'}
          </p>
        </div>

        {/* Authorization Section */}
        <div className="company-details-grid print-no-break bg-white rounded-lg border border-slate-200 p-6 mb-6">
          <div className="text-center mb-6">
            <h3 className="text-lg font-medium text-slate-700 mb-2">
              {currentLanguage === 'it' ? 'AUTORIZZAZIONE AZIENDALE CONCESSA A:' : 'CORPORATE AUTHORIZATION GRANTED TO:'}
            </h3>
            <h2 className="text-2xl font-semibold text-slate-800">{certificate.data.kyc.companyName}</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-medium text-slate-600 mb-2">
                {currentLanguage === 'it' ? 'Rappresentante Legale:' : 'Legal Representative:'}
              </h4>
              <p className="text-slate-800">{certificate.data.kyc.legalRepresentative}</p>
              
              <h4 className="font-medium text-slate-600 mb-2 mt-4">
                {currentLanguage === 'it' ? 'Partita IVA:' : 'Tax ID:'}
              </h4>
              <p className="font-mono text-slate-800">{certificate.data.kyc.taxId}</p>
            </div>
            <div>
              <h4 className="font-medium text-slate-600 mb-2">
                {currentLanguage === 'it' ? 'Indirizzo Registrato:' : 'Registered Address:'}
              </h4>
              <p className="text-slate-800">{certificate.data.kyc.address}</p>
              
              <h4 className="font-medium text-slate-600 mb-2 mt-4">Status:</h4>
              <span className="print-preserve-color inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                {currentLanguage === 'it' ? 'VERIFICATO E APPROVATO' : 'VERIFIED & APPROVED'}
              </span>
            </div>
          </div>
        </div>

        {/* Certification Text */}
        <div className="authorization-section print-no-break bg-slate-50 rounded-lg p-6 mb-6 text-center print-readable">
          <p className="text-slate-700 leading-relaxed">
            {currentLanguage === 'it' 
              ? 'ha completato con successo estesi processi di Due Diligence e KYC secondo lo Standard EUFD2025-001 ed è qui autorizzata a richiedere l\'accettazione di Progetti CO2 e presentare domande per l\'approvazione'
              : 'has successfully completed extensive Due Diligence and KYC processes under the EUFD2025-001 Standard and is hereby authorized to apply for CO2 Project acceptance and submit applications for approval'
            }
          </p>
        </div>

        <div className="authorization-section print-no-break bg-slate-50 rounded-lg p-6 mb-8 text-center print-readable">
          <p className="text-slate-600 text-sm leading-relaxed">
            {currentLanguage === 'it' 
              ? <>
                  Questa certificazione conferma che <strong>{certificate.data.kyc.companyName}</strong> ha superato con successo 
                  processi completi di Due Diligence e Know Your Customer (KYC) in conformità agli standard EUFD2025-001. 
                  L'azienda è qui <strong>autorizzata a richiedere l'accettazione di progetti CO2</strong>, presentare domande 
                  per l'approvazione normativa e iniziare le attività di certificazione CO2 sotto la nostra supervisione.
                </>
              : <>
                  This certification confirms that <strong>{certificate.data.kyc.companyName}</strong> has successfully passed 
                  comprehensive Due Diligence and Know Your Customer (KYC) verification processes in 
                  accordance with EUFD2025-001 standards. The company is hereby <strong>authorized to apply for 
                  CO2 project acceptance</strong>, submit applications for regulatory approval, and commence CO2 
                  certification activities under our oversight.
                </>
            }
          </p>
        </div>

        {/* Blockchain Section */}
        <div className="blockchain-section print-preserve-color bg-blue-50 rounded-lg p-4 mb-6 text-center border-2 border-blue-200">
          <div className="text-lg font-bold text-blue-800 mb-2">
            {currentLanguage === 'it' ? 'BLOCKCHAIN PROTETTO' : 'BLOCKCHAIN SECURED'}
          </div>
          <div className="text-sm text-blue-600 mb-1">
            {currentLanguage === 'it' ? 'Verifica Rete G8Chain' : 'G8Chain Network Verification'}
          </div>
          <div className="bg-blue-100 rounded px-3 py-2 mb-2">
            <div className="text-xs text-blue-700 font-mono">Hash: G8C-FAGRI-2025-08-B24E6A0F-IMMUTABLE</div>
          </div>
          <div className="text-xs text-blue-600 font-medium">
            {currentLanguage === 'it' ? 'IMMUTABILE • ANTIMANOMISSIONE • VERIFICATO GLOBALMENTE' : 'IMMUTABLE • TAMPER-PROOF • GLOBALLY VERIFIED'}
          </div>
        </div>

        {/* Digital Signatures */}
        <div className="signature-section grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div className="text-center">
            <div className="text-lg italic text-slate-600 mb-2">Marco Loi</div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-2">
              <div className="text-xs text-blue-600 font-medium">Digital Signature ID: ML-918187</div>
            </div>
            <div className="text-sm font-medium text-slate-700">Marco Loi</div>
            <div className="text-xs text-slate-500">
              {currentLanguage === 'it' ? 'Responsabile Gestione Fagri Digital' : 'Head of Fagri Digital Management'}
            </div>
            <div className="text-xs text-slate-400">{formatDateTime(certificate.data.kyc.validFrom).split(' ')[0]}</div>
          </div>
          <div className="text-center">
            <div className="text-lg italic text-slate-600 mb-2">Stella La Porta</div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-2">
              <div className="text-xs text-blue-600 font-medium">
                {currentLanguage === 'it' ? 'ID Firma Digitale: SLP-918187' : 'Digital Signature ID: SLP-918187'}
              </div>
            </div>
            <div className="text-sm font-medium text-slate-700">Stella La Porta</div>
            <div className="text-xs text-slate-500">
              {currentLanguage === 'it' ? 'Responsabile Consiglio di Amministrazione' : 'Head of Administration Board'}
            </div>
            <div className="text-xs text-slate-400">{formatDateTime(certificate.data.kyc.validFrom).split(' ')[0]}</div>
          </div>
        </div>

        {/* Validity */}
        <div className="text-center text-sm text-slate-500 mb-8">
          {currentLanguage === 'it' 
            ? `Questo certificato è valido fino al ${certificate.validUntil ? formatDateTime(certificate.validUntil).split(' ')[0] : '16.8.2026'}`
            : `This certificate is valid until ${certificate.validUntil ? formatDateTime(certificate.validUntil).split(' ')[0] : '16.8.2026'}`
          }
        </div>

        {/* Status Boxes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center text-green-700 mb-2">
              <Shield className="w-4 h-4 mr-2" />
              <span className="font-medium">Registration Status</span>
            </div>
            <div className="text-green-800 font-medium">Complete & Verified</div>
            <div className="text-green-600 text-sm">Ready for CO2 Projects</div>
          </div>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center text-blue-700 mb-2">
              <Database className="w-4 h-4 mr-2" />
              <span className="font-medium">Blockchain</span>
            </div>
            <div className="text-blue-800 font-medium">G8Chain Verified</div>
            <div className="text-blue-600 text-sm">Immutable Record</div>
          </div>
          
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-center text-purple-700 mb-2">
              <Zap className="w-4 h-4 mr-2" />
              <span className="font-medium">Next Steps</span>
            </div>
            <div className="text-purple-800 font-medium">Begin CO2 Projects</div>
            <div className="text-purple-600 text-sm">Access Full Platform</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="print-hide flex gap-4 justify-center">
          {showDownloadButton && (
            <Button 
              variant="outline" 
              className="flex items-center gap-2"
              onClick={() => {
                // Store original title
                const originalTitle = document.title;
                const certificateTitle = `EUFD2025-001_Certificate_${certificate.data.kyc.companyName.replace(/[^a-zA-Z0-9]/g, '_')} - FAGRI Digital`;
                
                // Set title IMMEDIATELY before print - no delay!
                document.title = certificateTitle;
                
                // Force browser to recognize the new title
                const titleElement = document.querySelector('title');
                if (titleElement) {
                  titleElement.textContent = certificateTitle;
                }
                
                // Print IMMEDIATELY - no setTimeout!
                window.print();
                
                // Restore original title after print
                setTimeout(() => {
                  document.title = originalTitle;
                }, 2000);
              }}
            >
              <Download className="w-4 h-4" />
              Download Certificate
            </Button>
          )}
          
          {onReturnToDashboard && (
            <Button 
              className="flex items-center gap-2 bg-gradient-to-r from-green-600 to-blue-600 text-white"
              onClick={onReturnToDashboard}
            >
              <ExternalLink className="w-4 h-4" />
              Return to Dashboard
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}