import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { 
  FileText, 
  Shield, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Smartphone,
  FileSignature,
  Lock,
  Trash2
} from 'lucide-react';
import type { ProjectContract } from '@shared/schema';

interface ProjectContractViewProps {
  projectId: string;
  contracts: ProjectContract[];
  onContractSigned?: () => void;
}

export function ProjectContractView({ projectId, contracts, onContractSigned }: ProjectContractViewProps) {
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const [selectedContract, setSelectedContract] = useState<ProjectContract | null>(null);
  const [showSignDialog, setShowSignDialog] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [isSigningContract, setIsSigningContract] = useState(false);
  const [isDeletingContract, setIsDeletingContract] = useState<string | null>(null);

  // Group contracts by status
  const pendingContracts = contracts.filter(c => c.status === 'pending');
  const customerSignedContracts = contracts.filter(c => c.status === 'customer_signed');
  const fullySignedContracts = contracts.filter(c => c.status === 'fully_signed');

  const handleDeleteContract = async (contractId: string) => {
    if (!confirm(currentLanguage === 'it' 
      ? 'Sei sicuro di voler eliminare questo contratto? Potrai rigenerarlo dopo.'
      : 'Are you sure you want to delete this contract? You can regenerate it afterwards.')) {
      return;
    }

    setIsDeletingContract(contractId);
    
    try {
      const response = await fetch(`/api/project-contracts/${contractId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Failed to delete contract');
      }

      toast({
        title: currentLanguage === 'it' ? 'Contratto Eliminato' : 'Contract Deleted',
        description: currentLanguage === 'it'
          ? 'Il contratto è stato eliminato con successo. Puoi rigenerarlo ora.'
          : 'Contract deleted successfully. You can regenerate it now.',
      });

      onContractSigned?.(); // Refresh the contract list
      
    } catch (error) {
      toast({
        title: currentLanguage === 'it' ? 'Errore di Eliminazione' : 'Deletion Error',
        description: currentLanguage === 'it'
          ? 'Impossibile eliminare il contratto.'
          : 'Unable to delete contract.',
        variant: 'destructive'
      });
    } finally {
      setIsDeletingContract(null);
    }
  };

  const handleSignContract = async () => {
    if (!selectedContract || !totpCode || totpCode.length !== 6) {
      toast({
        title: currentLanguage === 'it' ? 'Errore' : 'Error',
        description: currentLanguage === 'it' 
          ? 'Inserisci il codice a 6 cifre da Google Authenticator'
          : 'Please enter the 6-digit code from Google Authenticator',
        variant: 'destructive'
      });
      return;
    }

    setIsSigningContract(true);
    
    try {
      // API call to sign the contract with TOTP verification
      const response = await fetch(`/api/project-contracts/${selectedContract.id}/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          totpCode,
          browserFingerprint: navigator.userAgent // Simple fingerprint
        })
      });

      if (!response.ok) {
        throw new Error('Failed to sign contract');
      }

      toast({
        title: currentLanguage === 'it' ? 'Contratto Firmato!' : 'Contract Signed!',
        description: currentLanguage === 'it'
          ? 'Il contratto è stato firmato con successo. Fagri Digital controfirmerà automaticamente.'
          : 'Contract signed successfully. Fagri Digital will automatically co-sign.',
      });

      setShowSignDialog(false);
      setTotpCode('');
      onContractSigned?.();
      
    } catch (error) {
      toast({
        title: currentLanguage === 'it' ? 'Errore di Firma' : 'Signing Error',
        description: currentLanguage === 'it'
          ? 'Impossibile firmare il contratto. Verifica il codice.'
          : 'Unable to sign contract. Please verify your code.',
        variant: 'destructive'
      });
    } finally {
      setIsSigningContract(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'pending':
        return (
          <Badge variant="outline" className="border-yellow-500 text-yellow-700">
            <Clock className="w-3 h-3 mr-1" />
            {currentLanguage === 'it' ? 'Da Firmare' : 'Pending Signature'}
          </Badge>
        );
      case 'customer_signed':
        return (
          <Badge variant="outline" className="border-blue-500 text-blue-700">
            <AlertCircle className="w-3 h-3 mr-1" />
            {currentLanguage === 'it' ? 'In Attesa Co-Firma' : 'Awaiting Co-Sign'}
          </Badge>
        );
      case 'fully_signed':
        return (
          <Badge variant="outline" className="border-green-500 text-green-700">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            {currentLanguage === 'it' ? 'Completamente Firmato' : 'Fully Signed'}
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Contract Templates for this Project */}
      <div className="banking-surface p-6 rounded-lg">
        <h3 className="text-lg font-semibold text-slate-900 mb-2 flex items-center">
          {currentLanguage === 'it' 
            ? `Contratti Progetto ${projectId}`
            : `Project ${projectId} Contracts`}
          <Badge variant="secondary" className="ml-2">
            {currentLanguage === 'it' ? '1 di 9' : '1 of 9'}
          </Badge>
        </h3>
        <p className="text-sm text-slate-600">
          {currentLanguage === 'it'
            ? 'Tutti i contratti devono essere firmati prima dell\'attivazione del progetto (8 contratti aggiuntivi in arrivo)'
            : 'All contracts must be signed before project activation (8 additional contracts coming soon)'}
        </p>
      </div>

      {/* Pending Contracts */}
      {pendingContracts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center">
              <Clock className="w-5 h-5 mr-2 text-yellow-600" />
              {currentLanguage === 'it' ? 'Contratti da Firmare' : 'Contracts to Sign'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingContracts.map((contract) => (
              <div key={contract.id} className="flex items-center justify-between p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                <div className="flex items-center space-x-3">
                  <FileText className="w-8 h-8 text-yellow-600" />
                  <div>
                    <h4 className="font-semibold text-slate-900">{contract.contractNumber}</h4>
                    <p className="text-sm text-slate-600">
                      {currentLanguage === 'it' ? 'Dichiarazione Sostitutiva' : 'Substitute Declaration'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {getStatusBadge(contract.status)}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDeleteContract(contract.id)}
                    disabled={isDeletingContract === contract.id}
                    className="border-red-300 text-red-600 hover:bg-red-50"
                    data-testid={`button-delete-contract-${contract.id}`}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    {isDeletingContract === contract.id
                      ? (currentLanguage === 'it' ? 'Eliminazione...' : 'Deleting...')
                      : (currentLanguage === 'it' ? 'Elimina' : 'Delete')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSelectedContract(contract);
                      setShowSignDialog(true);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700"
                    data-testid={`button-sign-contract-${contract.id}`}
                  >
                    <FileSignature className="w-4 h-4 mr-2" />
                    {currentLanguage === 'it' ? 'Firma Digitalmente' : 'Sign Digitally'}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Customer Signed (Awaiting Fagri Co-Sign) */}
      {customerSignedContracts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center">
              <AlertCircle className="w-5 h-5 mr-2 text-blue-600" />
              {currentLanguage === 'it' ? 'In Attesa di Controfirma' : 'Awaiting Co-Signature'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {customerSignedContracts.map((contract) => (
              <div key={contract.id} className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center space-x-3">
                  <FileText className="w-8 h-8 text-blue-600" />
                  <div>
                    <h4 className="font-semibold text-slate-900">{contract.contractNumber}</h4>
                    <p className="text-sm text-slate-600">
                      {currentLanguage === 'it' 
                        ? `Firmato il ${new Date(contract.customerSignedAt!).toLocaleDateString('it-IT')}`
                        : `Signed on ${new Date(contract.customerSignedAt!).toLocaleDateString('en-GB')}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {getStatusBadge(contract.status)}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDeleteContract(contract.id)}
                    disabled={isDeletingContract === contract.id}
                    className="border-red-300 text-red-600 hover:bg-red-50"
                    data-testid={`button-delete-contract-${contract.id}`}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    {isDeletingContract === contract.id
                      ? (currentLanguage === 'it' ? 'Eliminazione...' : 'Deleting...')
                      : (currentLanguage === 'it' ? 'Elimina' : 'Delete')}
                  </Button>
                  <div className="text-xs text-slate-500">
                    {currentLanguage === 'it' ? 'Fagri firmerà automaticamente' : 'Fagri will auto-sign'}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Fully Signed Contracts */}
      {fullySignedContracts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center">
              <CheckCircle2 className="w-5 h-5 mr-2 text-green-600" />
              {currentLanguage === 'it' ? 'Contratti Completati' : 'Completed Contracts'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {fullySignedContracts.map((contract) => (
              <div key={contract.id} className="space-y-4 p-4 bg-green-50 rounded-lg border border-green-200">
                {/* Contract Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Shield className="w-8 h-8 text-green-600" />
                    <div>
                      <h4 className="font-semibold text-slate-900">{contract.contractNumber}</h4>
                      <p className="text-sm text-slate-600">
                        {currentLanguage === 'it' 
                          ? `Blockchain: ${contract.blockchainTxHash?.slice(0, 10)}...`
                          : `Blockchain: ${contract.blockchainTxHash?.slice(0, 10)}...`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    {getStatusBadge(contract.status)}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeleteContract(contract.id)}
                      disabled={isDeletingContract === contract.id}
                      className="border-red-300 text-red-600 hover:bg-red-50"
                      data-testid={`button-delete-contract-${contract.id}`}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      {isDeletingContract === contract.id
                        ? (currentLanguage === 'it' ? 'Eliminazione...' : 'Deleting...')
                        : (currentLanguage === 'it' ? 'Elimina' : 'Delete')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        // View signed contract
                        window.open(`/api/project-contracts/${contract.id}/pdf`, '_blank');
                      }}
                      data-testid={`button-view-pdf-${contract.id}`}
                    >
                      {currentLanguage === 'it' ? 'Visualizza PDF' : 'View PDF'}
                    </Button>
                  </div>
                </div>

                {/* Signature Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-green-200">
                  {/* Company Representative */}
                  <div className="bg-white p-3 rounded-md">
                    <div className="text-xs text-slate-500 mb-1">
                      {currentLanguage === 'it' ? 'Rappresentante Aziendale' : 'Company Representative'}
                    </div>
                    <div className="font-semibold text-sm">{(contract.contractData as any)?.companyRepresentative || 'N/A'}</div>
                    {contract.customerSignedAt && (
                      <div className="text-xs text-slate-600 mt-1">
                        {new Date(contract.customerSignedAt).toLocaleString('en-GB', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    )}
                  </div>

                  {/* Witness */}
                  <div className="bg-white p-3 rounded-md">
                    <div className="text-xs text-slate-500 mb-1">
                      {currentLanguage === 'it' ? 'Testimone Fagri' : 'Fagri Witness'}
                    </div>
                    <div className="font-semibold text-sm">{contract.witnessEmail || 'N/A'}</div>
                    {contract.witnessSignedAt && (
                      <div className="text-xs text-slate-600 mt-1">
                        {new Date(contract.witnessSignedAt).toLocaleString('en-GB', {
                          year: 'numeric',
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Digital Signature Dialog */}
      <Dialog open={showSignDialog} onOpenChange={setShowSignDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Lock className="w-5 h-5 mr-2 text-emerald-600" />
              {currentLanguage === 'it' ? 'Firma Digitale Sicura' : 'Secure Digital Signature'}
            </DialogTitle>
            <DialogDescription>
              {currentLanguage === 'it'
                ? 'Usa Google Authenticator per firmare il contratto'
                : 'Use Google Authenticator to sign the contract'}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="bg-slate-50 p-4 rounded-lg">
              <h4 className="font-semibold text-slate-900 mb-2">
                {selectedContract?.contractNumber}
              </h4>
              <p className="text-sm text-slate-600">
                {currentLanguage === 'it'
                  ? 'Confermando, accetti tutti i termini del contratto.'
                  : 'By confirming, you accept all contract terms.'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="totp">
                <div className="flex items-center space-x-2">
                  <Smartphone className="w-4 h-4" />
                  <span>
                    {currentLanguage === 'it' 
                      ? 'Codice Google Authenticator (6 cifre)'
                      : 'Google Authenticator Code (6 digits)'}
                  </span>
                </div>
              </Label>
              <Input
                id="totp"
                type="text"
                maxLength={6}
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                className="text-center text-2xl font-mono tracking-widest"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowSignDialog(false);
                setTotpCode('');
              }}
            >
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </Button>
            <Button
              onClick={handleSignContract}
              disabled={isSigningContract || totpCode.length !== 6}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isSigningContract
                ? (currentLanguage === 'it' ? 'Firma in corso...' : 'Signing...')
                : (currentLanguage === 'it' ? 'Conferma Firma' : 'Confirm Signature')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}