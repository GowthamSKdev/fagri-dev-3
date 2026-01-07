import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CertificateView } from "./CertificateView";

interface CorporateCertificate {
  id: string;
  certificateId: string;
  type: string;
  title: string;
  description: string;
  status: string;
  blockchainHash: string;
  blockchainTransactionId: string | null;
  blockHeight: number | null;
  issuer: string;
  validFrom: string;
  validUntil: string | null;
  metadata: any;
}

interface CertificateModalProps {
  certificate: CorporateCertificate | null;
  isOpen: boolean;
  onClose: () => void;
}

export function CertificateModal({ certificate, isOpen, onClose }: CertificateModalProps) {
  if (!certificate) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0 border-0">
        <CertificateView 
          certificate={certificate}
          showDownloadButton={true}
          onClose={onClose}
          onReturnToDashboard={() => {
            onClose();
            // Navigate to dashboard here if needed
          }}
        />
      </DialogContent>
    </Dialog>
  );
}