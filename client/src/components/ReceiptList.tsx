import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  FileText, 
  Download, 
  Eye, 
  Calendar, 
  CheckCircle, 
  Clock, 
  XCircle,
  Trash2,
  Image,
  X
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/hooks/useLanguage";
import { useToast } from "@/hooks/use-toast";

interface Receipt {
  id: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  amount?: number;
  paymentDate?: string;
  status: 'uploaded' | 'verified' | 'rejected';
  createdAt: string;
  uploadedBy: string;
}

interface ReceiptListProps {
  companyId: string;
  invoiceNumber: string;
}

export function ReceiptList({ companyId, invoiceNumber }: ReceiptListProps) {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const { data: receipts = [], isLoading, refetch } = useQuery({
    queryKey: ['/api/payment-receipts', companyId, invoiceNumber],
    queryFn: async () => {
      const response = await fetch(`/api/payment-receipts?companyId=${companyId}&invoiceNumber=${encodeURIComponent(invoiceNumber)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch receipts');
      }
      return response.json() as Promise<Receipt[]>;
    },
  });

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'verified':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'rejected':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4 text-yellow-500" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'verified':
        return currentLanguage === 'it' ? 'Verificato' : 'Verifiziert';
      case 'rejected':
        return currentLanguage === 'it' ? 'Rifiutato' : 'Abgelehnt';
      default:
        return currentLanguage === 'it' ? 'In attesa' : 'Wartend';
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType?.startsWith('image/')) {
      return <Image className="w-8 h-8 text-blue-500" />;
    }
    return <FileText className="w-8 h-8 text-blue-500" />;
  };

  const handleView = async (receipt: Receipt) => {
    try {
      // Get the file via our API route
      const response = await fetch(`/api/payment-receipts/${receipt.id}/file`);
      if (!response.ok) {
        throw new Error('Failed to load file');
      }
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      
      if (receipt.mimeType?.startsWith('image/')) {
        setPreviewUrl(url);
      } else {
        // For PDFs and other files, open in new tab
        window.open(url, '_blank');
      }
    } catch (error) {
      console.error('Error viewing file:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Impossibile aprire il file' 
          : 'Unable to open file',
        variant: "destructive",
      });
    }
  };

  const handleDownload = async (receipt: Receipt) => {
    try {
      const response = await fetch(`/api/payment-receipts/${receipt.id}/file`);
      if (!response.ok) {
        throw new Error('Failed to download file');
      }
      
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = receipt.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading file:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Impossibile scaricare il file' 
          : 'Unable to download file',
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (receipt: Receipt) => {
    try {
      const response = await fetch(`/api/payment-receipts/${receipt.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete receipt');
      }

      toast({
        title: currentLanguage === 'it' ? 'Successo' : 'Success',
        description: currentLanguage === 'it' 
          ? 'Ricevuta eliminata con successo' 
          : 'Receipt deleted successfully',
      });

      // Refresh the receipts list
      refetch();
    } catch (error) {
      console.error('Error deleting receipt:', error);
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Impossibile eliminare la ricevuta' 
          : 'Unable to delete receipt',
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (receipts.length === 0) {
    return (
      <div className="text-center p-8 text-gray-500">
        <FileText className="mx-auto h-12 w-12 text-gray-300 mb-4" />
        <p>{currentLanguage === 'it' ? 'Nessuna ricevuta caricata' : 'No receipts uploaded'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">
        {currentLanguage === 'it' ? 'Ricevute Caricate' : 'Uploaded Receipts'}
      </h3>
      
      {receipts.map((receipt) => (
        <div key={receipt.id} className="border rounded-lg p-4 bg-white shadow-sm">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              {getFileIcon(receipt.mimeType)}
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-gray-900 truncate">
                  {receipt.fileName}
                </h4>
                <div className="text-sm text-gray-500 space-y-1">
                  <p>{formatFileSize(receipt.fileSize)}</p>
                  <p className="flex items-center gap-2">
                    <Calendar className="w-3 h-3" />
                    {new Date(receipt.createdAt).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')}
                  </p>
                  <p>{currentLanguage === 'it' ? 'Caricato da:' : 'Uploaded by:'} {receipt.uploadedBy}</p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <Badge variant={receipt.status === 'verified' ? 'default' : receipt.status === 'rejected' ? 'destructive' : 'secondary'} className="flex items-center gap-1">
                {getStatusIcon(receipt.status)}
                {getStatusText(receipt.status)}
              </Badge>
              
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleView(receipt)}
                  className="flex items-center gap-1"
                >
                  <Eye className="w-4 h-4" />
                  {currentLanguage === 'it' ? 'Visualizza' : 'View'}
                </Button>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownload(receipt)}
                  className="flex items-center gap-1"
                >
                  <Download className="w-4 h-4" />
                  {currentLanguage === 'it' ? 'Scarica' : 'Download'}
                </Button>
                
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-1 text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                      {currentLanguage === 'it' ? 'Elimina' : 'Löschen'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        {currentLanguage === 'it' ? 'Elimina Ricevuta' : 'Delete Receipt'}
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {currentLanguage === 'it' 
                          ? 'Sei sicuro di voler eliminare questa ricevuta? Questa azione non può essere annullata.' 
                          : 'Are you sure you want to delete this receipt? This action cannot be undone.'}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>
                        {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                      </AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDelete(receipt)}
                        className="bg-red-600 hover:bg-red-700 text-white"
                      >
                        {currentLanguage === 'it' ? 'Elimina' : 'Delete'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </div>
        </div>
      ))}
      
      {/* Image Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50" onClick={() => setPreviewUrl(null)}>
          <div className="max-w-4xl max-h-4xl p-4">
            <img src={previewUrl} alt="Receipt preview" className="max-w-full max-h-full object-contain" />
            <Button 
              className="absolute top-4 right-4 bg-red-600 hover:bg-red-700"
              onClick={() => setPreviewUrl(null)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}