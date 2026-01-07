import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Shield,
  FileText,
  Lock,
  CheckCircle,
  Loader2,
  User,
  UserCheck,
  Building,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";

interface ContractSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  contract: any;
  onSignComplete: () => void;
  companyId: string;
  projectId?: string;
}

export function ContractSignatureModal({
  isOpen,
  onClose,
  contract,
  onSignComplete,
  companyId,
  projectId,
}: ContractSignatureModalProps) {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();

  // Fetch company data for representative name
  const { data: company } = useQuery({
    queryKey: [`/api/companies/${companyId}`],
    enabled: isOpen && !!companyId,
  });

  // Fetch the Fagri employee who created this company (for witness signature)
  const { data: companyCreator } = useQuery({
    queryKey: [`/api/users/${(company as any)?.createdBy}`],
    enabled: isOpen && !!companyId && !!(company as any)?.createdBy,
  });

  // Company Representative States
  const [companyTotpCode, setCompanyTotpCode] = useState("");
  const [hasReadDocument, setHasReadDocument] = useState(false);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);

  // Witness (Fagri Employee) States
  const [witnessTotpCode, setWitnessTotpCode] = useState("");
  const [hasWitnessed, setHasWitnessed] = useState(false);

  // General States
  const [isSigning, setIsSigning] = useState(false);
  const [signatureStep, setSignatureStep] = useState<
    "pending" | "company" | "witness" | "complete"
  >("pending");
  const [companySignature, setCompanySignature] = useState<any>(null);
  const [witnessSignature, setWitnessSignature] = useState<any>(null);

  // Get current user (Fagri employee) from session
  const { data: currentUser } = useQuery({
    queryKey: ["/api/auth/user"],
    enabled: isOpen,
  });

  // Check if company representative can signs (both checkboxes checked)
  const canCompanySign =
    hasReadDocument && hasAcceptedTerms && companyTotpCode.length === 6;

  // Check if witness can sign (checkbox checked)
  const canWitnessSign =
    hasWitnessed && witnessTotpCode.length === 6 && companySignature;

  // Generate browser fingerprint
  const getBrowserFingerprint = () => {
    const screen = `${window.screen.width}x${window.screen.height}`;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const language = navigator.language;
    const userAgent = navigator.userAgent;
    return btoa(`${screen}-${timezone}-${language}-${userAgent}`).slice(0, 32);
  };

  // Handle company representative signatures
  const handleCompanySign = async () => {
    if (!canCompanySign) return;

    setIsSigning(true);
    setSignatureStep("company");

    try {
      const response = await fetch(
        `/api/project-contracts/${contract.id}/sign-company`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            totpCode: companyTotpCode,
            browserFingerprint: getBrowserFingerprint(),
            signatureType: "company",
            hasReadDocument,
            hasAcceptedTerms,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to sign");
      }

      const result = await response.json();
      setCompanySignature(result.signature);

      // 🔄 IMMEDIATE cache invalidation - update contract list instantly
      if (projectId) {
        await queryClient.invalidateQueries({
          queryKey: [`/api/projects/${projectId}/contracts`],
        });
      }

      toast({
        title:
          currentLanguage === "it"
            ? "Prima firma completata!"
            : "First signature complete!",
        description:
          currentLanguage === "it"
            ? "Il rappresentante aziendale ha firmato il documento"
            : "Company representative has signed the document",
      });
    } catch (error: any) {
      console.error("Company signature error:", error);
      toast({
        title: currentLanguage === "it" ? "Errore di firma" : "Signature error",
        description:
          error?.message ||
          (currentLanguage === "it"
            ? "Impossibile firmare il documento. Verifica il codice 2FA."
            : "Failed to sign document. Please check your 2FA code."),
        variant: "destructive",
      });
      setSignatureStep("pending");
    } finally {
      setIsSigning(false);
    }
  };

  // Handle witness signature
  const handleWitnessSign = async () => {
    if (!canWitnessSign) return;

    setIsSigning(true);
    setSignatureStep("witness");

    try {
      const response = await fetch(
        `/api/project-contracts/${contract.id}/sign-witness`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            totpCode: witnessTotpCode,
            browserFingerprint: getBrowserFingerprint(),
            signatureType: "witness",
            hasWitnessed,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to sign");
      }

      const result = await response.json();
      setWitnessSignature(result.signature);
      setSignatureStep("complete");

      // 🔄 IMMEDIATE cache invalidation - update contract list instantly
      if (projectId) {
        await queryClient.invalidateQueries({
          queryKey: [`/api/projects/${projectId}/contracts`],
        });
      }

      toast({
        title:
          currentLanguage === "it"
            ? "Processo completato!"
            : "Process complete!",
        description:
          currentLanguage === "it"
            ? "Contratto firmato con successo e registrato su blockchain."
            : "Contract successfully signed and recorded on blockchain.",
      });

      // Wait a moment then close
      setTimeout(() => {
        onSignComplete();
        onClose();
      }, 3000);
    } catch (error: any) {
      console.error("Witness signature error:", error);
      toast({
        title: currentLanguage === "it" ? "Errore di firma" : "Signature error",
        description:
          error?.message ||
          (currentLanguage === "it"
            ? "Impossibile completare la firma del testimone."
            : "Failed to complete witness signature."),
        variant: "destructive",
      });
    } finally {
      setIsSigning(false);
    }
  };

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setCompanyTotpCode("");
      setWitnessTotpCode("");
      setHasReadDocument(false);
      setHasAcceptedTerms(false);
      setHasWitnessed(false);
      setSignatureStep("pending");
      setCompanySignature(null);
      setWitnessSignature(null);
    } else if (isOpen && contract) {
      // ✅ FIX: Check customerSignedAt instead of status to handle incomplete contract objects
      // Check contract status and set initial state accordingly
      if (contract.customerSignedAt && !contract.witnessSignedAt) {
        // Contract already signed by customer, enable witness signature
        setCompanySignature({
          signed: true,
          timestamp: contract.customerSignedAt,
        });
        setSignatureStep("company"); // Company already signed
        setHasReadDocument(true);
        setHasAcceptedTerms(true);
      } else if (contract.customerSignedAt && contract.witnessSignedAt) {
        // Contract already fully signed
        setCompanySignature({
          signed: true,
          timestamp: contract.customerSignedAt,
        });
        setWitnessSignature({
          signed: true,
          timestamp: contract.witnessSignedAt,
        });
        setSignatureStep("complete");
      }
    }
  }, [isOpen, contract]);

  if (!contract || !contract.id) return null;

  const pdfUrl = `/api/project-contracts/${contract.id}/pdf`;
  const companyRepName =
    (company as any)?.legalRepresentative || "Rappresentante Aziendale";
  
  // ✅ FIX: Use the Fagri employee who registered the company (created_by) as witness
  // This shows the account that created the company in the witness signature section
  const witnessName = (companyCreator as any)?.email || "team@fagri.digital";
  const witnessDigitalId = (companyCreator as any)?.alphag8IdKey || "FAGRI-DF-WITNESS";

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="max-w-7xl max-h-[90vh] overflow-hidden flex flex-col"
        aria-describedby="contract-signature-dialog-description"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-emerald-600" />
            {currentLanguage === "it"
              ? "Firma Digitale con Validazione"
              : "Digital Signature with Validation"}
          </DialogTitle>
          <div id="contract-signature-dialog-description" className="sr-only">
            {currentLanguage === "it"
              ? "Finestra per la firma digitale del contratto con validazione a due fattori"
              : "Digital contract signature window with two-factor validation"}
          </div>
        </DialogHeader>

        <div className="flex-1 flex flex-col gap-4 overflow-hidden">
          {/* PDF Viewer */}
          <div className="flex-1 min-h-0 border rounded-lg overflow-hidden bg-gray-50">
            <iframe
              src={pdfUrl}
              className="w-full h-full"
              title="Contract PDF"
              style={{ minHeight: "400px" }}
            />
          </div>

          {/* Signature Section */}
          <div className="border-t pt-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Company Representative (Left) */}
              <Card
                className={`${companySignature ? "border-green-400 bg-green-50/50" : "border-blue-200"}`}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Building className="w-4 h-4" />
                    {currentLanguage === "it"
                      ? "Rappresentante Aziendale"
                      : "Company Representative"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-xs">
                    <p className="font-semibold">{companyRepName}</p>
                    <p className="text-gray-500">
                      Digital ID:{" "}
                      {(currentUser as any)?.digitalFingerprintId ||
                        "Non disponibile"}
                    </p>
                  </div>

                  {!companySignature ? (
                    <>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="read"
                            checked={hasReadDocument}
                            onCheckedChange={(checked) =>
                              setHasReadDocument(checked as boolean)
                            }
                            disabled={isSigning}
                          />
                          <Label
                            htmlFor="read"
                            className="text-xs cursor-pointer"
                          >
                            {currentLanguage === "it"
                              ? "Ho letto e compreso il contenuto del documento"
                              : "I have read and understood the document content"}
                          </Label>
                        </div>

                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="accept"
                            checked={hasAcceptedTerms}
                            onCheckedChange={(checked) =>
                              setHasAcceptedTerms(checked as boolean)
                            }
                            disabled={isSigning}
                          />
                          <Label
                            htmlFor="accept"
                            className="text-xs cursor-pointer"
                          >
                            {currentLanguage === "it"
                              ? "Accetto il contenuto e confermo con il mio codice di autenticazione"
                              : "I accept the content and confirm with my authentication code"}
                          </Label>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="company-2fa" className="text-xs">
                          2FA Code
                        </Label>
                        <Input
                          id="company-2fa"
                          type="text"
                          maxLength={6}
                          placeholder="123456"
                          value={companyTotpCode}
                          onChange={(e) =>
                            setCompanyTotpCode(
                              e.target.value.replace(/\D/g, ""),
                            )
                          }
                          disabled={
                            !hasReadDocument || !hasAcceptedTerms || isSigning
                          }
                          autoComplete="off"
                          className="h-8 text-sm"
                        />
                      </div>

                      <Button
                        size="sm"
                        onClick={handleCompanySign}
                        disabled={!canCompanySign || isSigning}
                        className="w-full bg-blue-600 hover:bg-blue-700"
                      >
                        {isSigning && signatureStep === "company" ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            {currentLanguage === "it"
                              ? "Firma..."
                              : "Signing..."}
                          </>
                        ) : (
                          <>
                            <User className="w-3 h-3 mr-1" />
                            {currentLanguage === "it" ? "Firma" : "Sign"}
                          </>
                        )}
                      </Button>
                    </>
                  ) : (
                    <div className="text-center py-4">
                      <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-green-700">
                        {currentLanguage === "it" ? "Firmato" : "Signed"}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date().toLocaleString("it-IT")}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Fagri Employee Witness (Right) */}
              <Card
                className={`${witnessSignature ? "border-green-400 bg-green-50/50" : "border-purple-200"}`}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <UserCheck className="w-4 h-4" />
                    {currentLanguage === "it"
                      ? "Testimone Fagri Digital"
                      : "Fagri Digital Witness"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="text-xs">
                    <p className="font-semibold">{witnessName}</p>
                    <p className="text-gray-500">
                      Digital ID: {witnessDigitalId}
                    </p>
                  </div>

                  {!witnessSignature && companySignature ? (
                    <>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="witness"
                            checked={hasWitnessed}
                            onCheckedChange={(checked) =>
                              setHasWitnessed(checked as boolean)
                            }
                            disabled={isSigning || !companySignature}
                          />
                          <Label
                            htmlFor="witness"
                            className="text-xs cursor-pointer"
                          >
                            {currentLanguage === "it"
                              ? "Confermo di aver assistito a questo processo e che la firma è autentica"
                              : "I confirm that I witnessed this process and that the signature is authentic"}
                          </Label>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="witness-2fa" className="text-xs">
                          2FA Code
                        </Label>
                        <Input
                          id="witness-2fa"
                          type="text"
                          maxLength={6}
                          placeholder="123456"
                          value={witnessTotpCode}
                          onChange={(e) =>
                            setWitnessTotpCode(
                              e.target.value.replace(/\D/g, ""),
                            )
                          }
                          disabled={!hasWitnessed || isSigning}
                          autoComplete="off"
                          className="h-8 text-sm"
                        />
                      </div>

                      <Button
                        size="sm"
                        onClick={handleWitnessSign}
                        disabled={!canWitnessSign || isSigning}
                        className="w-full bg-purple-600 hover:bg-purple-700"
                      >
                        {isSigning && signatureStep === "witness" ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            {currentLanguage === "it"
                              ? "Testimonio..."
                              : "Witnessing..."}
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3 mr-1" />
                            {currentLanguage === "it"
                              ? "Testimonia"
                              : "Witness"}
                          </>
                        )}
                      </Button>
                    </>
                  ) : witnessSignature ? (
                    <div className="text-center py-4">
                      <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-green-700">
                        {currentLanguage === "it"
                          ? "Testimoniato"
                          : "Witnessed"}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date().toLocaleString("it-IT")}
                      </p>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Lock className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                      <p className="text-xs text-gray-500">
                        {currentLanguage === "it"
                          ? "In attesa della firma aziendale"
                          : "Waiting for company signature"}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
