import { useState, useEffect } from "react";
import { SimpleUploader } from "./SimpleUploader";
import { FileText, Check, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";

interface ReceiptUploadProps {
  companyId: string;
  invoiceNumber: string;
  onUploadSuccess?: () => void;
}

interface PaymentReceipt {
  id: string;
  filePath: string;
  receiptType: string;
  createdAt: string;
  fileName?: string;
  receiptNumber?: string;
}

export function ReceiptUpload({ companyId, invoiceNumber, onUploadSuccess }: ReceiptUploadProps) {
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { currentLanguage } = useLanguage();

  // Load existing receipts
  useEffect(() => {
    fetchReceipts();
  }, [companyId, invoiceNumber]);

  const fetchReceipts = async () => {
    try {
      const response = await fetch(`/api/payment-receipts?companyId=${companyId}&invoiceNumber=${invoiceNumber}`);
      if (response.ok) {
        const data = await response.json();
        setReceipts(data);
      }
    } catch (error) {
      console.error('Error fetching receipts:', error);
    } finally {
      setLoading(false);
    }
  };


  const handlePaymentUpload = async (fileUrl: string, fileInfo?: { size: number; type: string; name: string }) => {
    try {
      // Extract just the path from the full URL
      const urlPath = fileUrl.includes('storage.googleapis.com') 
        ? fileUrl 
        : fileUrl;
        
      // Save receipt to database
      const response = await fetch('/api/payment-receipts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyId,
          invoiceNumber,
          receiptType: 'payment',
          filePath: urlPath,
          fileName: fileInfo?.name || 'Payment Receipt',
          fileSize: fileInfo?.size || 0,
          fileType: fileInfo?.type || 'application/octet-stream',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save payment receipt');
      }

      // Refresh the list
      await fetchReceipts();
      
      toast({
        title: currentLanguage === 'it' ? 'Successo' : 'Success',
        description: currentLanguage === 'it' 
          ? 'Ricevuta di pagamento caricata con successo' 
          : 'Payment receipt uploaded successfully',
      });
      
      onUploadSuccess?.();
    } catch (error) {
      console.error('Error saving payment receipt:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Impossibile salvare la ricevuta di pagamento' 
          : 'Could not save payment receipt',
        variant: "destructive",
      });
    }
  };

  const paymentReceipts = receipts.filter(r => r.receiptType === 'payment');

  return (
    <div className="space-y-4">
      <div className="border rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold">
              {currentLanguage === 'it' ? 'Ricevuta di Pagamento' : 'Payment Receipt'}
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              {currentLanguage === 'it' 
                ? 'Carica la ricevuta di pagamento (bonifico, assegno, ecc.)' 
                : 'Upload the payment receipt (bank transfer, check, etc.)'}
            </p>
          </div>
          {paymentReceipts.length > 0 && (
            <div className="text-slate-700">
              <span className="text-sm font-medium">
                {paymentReceipts.length} {currentLanguage === 'it' ? 'Caricato' : 'Uploaded'}
              </span>
            </div>
          )}
        </div>
        
        <SimpleUploader
          onUploadComplete={handlePaymentUpload}
          buttonText={currentLanguage === 'it' ? 'Carica Ricevuta' : 'Upload Receipt'}
          acceptedFileTypes=".pdf,.jpg,.jpeg,.png"
        />
      </div>

      {/* Display uploaded receipts */}
      {paymentReceipts.length > 0 && (
        <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
          <h4 className="font-medium mb-3 text-blue-800">
            {currentLanguage === 'it' ? 'Ricevute Caricate' : 'Uploaded Receipts'}
          </h4>
          <div className="space-y-3">
            {paymentReceipts.map((receipt, index) => (
              <div key={receipt.id} className="flex items-center justify-between p-4 rounded border border-blue-200 bg-white hover:bg-blue-50">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {receipt.fileName || (currentLanguage === 'it' ? 'Ricevuta' : 'Receipt')}
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(receipt.createdAt).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')}
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-blue-300 text-blue-800 hover:bg-blue-100"
                  onClick={async () => {
                    try {
                      // Use our server endpoint instead of direct GCS URL
                      const response = await fetch(`/api/payment-receipts/${receipt.id}/file`);
                      if (!response.ok) {
                        throw new Error('Failed to load file');
                      }
                      const blob = await response.blob();
                      const url = URL.createObjectURL(blob);
                      window.open(url, '_blank');
                      // Clean up the blob URL after a short delay
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                    } catch (error) {
                      console.error('Error opening file:', error);
                    }
                  }}
                >
                  {currentLanguage === 'it' ? 'Apri' : 'Open'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}