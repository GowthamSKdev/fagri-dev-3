import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ArrowLeft, Download, Send, CheckCircle, Trash2, Printer, FileText, Clock, User, Calendar } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { it, enUS } from "date-fns/locale";
import { useLocation, useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useState, useRef } from "react";

export default function AlphaInvoiceDetail() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const invoiceId = params.id;
  const [isDownloading, setIsDownloading] = useState(false);
  const pdfIframeRef = useRef<HTMLIFrameElement>(null);

  const { data: invoice, isLoading: loadingInvoice } = useQuery<any>({
    queryKey: ['/api/alpha/invoices', invoiceId],
    enabled: !!user && !!invoiceId && user.email?.toLowerCase() === 'alpha@alphag8.com',
  });

  const { data: items = [], isLoading: loadingItems } = useQuery<any[]>({
    queryKey: [`/api/alpha/invoices/${invoiceId}/items`],
    enabled: !!user && !!invoiceId && user.email?.toLowerCase() === 'alpha@alphag8.com',
  });

  const sendMutation = useMutation({
    mutationFn: () => apiRequest(`/api/alpha/invoices/${invoiceId}/send`, 'POST', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices', invoiceId] });
      toast({ 
        title: 'Success', 
        description: 'Invoice marked as sent. The invoice has been recorded as dispatched to companies.',
        className: 'bg-emerald-50 border-emerald-200'
      });
    },
  });

  const paidMutation = useMutation({
    mutationFn: () => apiRequest(`/api/alpha/invoices/${invoiceId}/paid`, 'POST', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices', invoiceId] });
      toast({ 
        title: 'Success', 
        description: 'Invoice marked as paid. Payment has been confirmed and recorded.',
        className: 'bg-emerald-50 border-emerald-200'
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest(`/api/alpha/invoices/${invoiceId}`, 'DELETE', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices'] });
      toast({ title: 'Success', description: 'Invoice draft deleted successfully' });
      setLocation('/tecbooking/invoices');
    },
  });

  const handleOpenInvoice = () => {
    window.open(`/api/alpha/invoices/${invoiceId}/pdf`, '_blank');
  };

  const handlePrintInvoice = () => {
    try {
      // Try to print from the embedded iframe first (best UX - no popup needed)
      if (pdfIframeRef.current?.contentWindow) {
        pdfIframeRef.current.contentWindow.print();
      } else {
        // Fallback: open in new window and print
        const printWindow = window.open(`/api/alpha/invoices/${invoiceId}/pdf`, '_blank');
        if (printWindow) {
          printWindow.onload = function() {
            printWindow.focus();
            printWindow.print();
          };
        } else {
          toast({ 
            title: 'Error', 
            description: 'Please allow popups to print the invoice',
            variant: 'destructive'
          });
        }
      }
    } catch (error) {
      console.error('Print error:', error);
      toast({ 
        title: 'Error', 
        description: 'Could not print invoice. Please try "Open in new tab" instead.',
        variant: 'destructive'
      });
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat(currentLanguage === 'it' ? 'it-IT' : 'en-US', { style: 'currency', currency: 'EUR' }).format(amount);
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'sent': return 'bg-blue-500 text-white border-blue-600';
      case 'paid': return 'bg-emerald-500 text-white border-emerald-600';
      default: return 'bg-blue-100 text-blue-800 border-blue-300';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'draft': return <FileText className="w-4 h-4" />;
      case 'sent': return <Send className="w-4 h-4" />;
      case 'paid': return <CheckCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  if (!user || user.email?.toLowerCase() !== 'alpha@alphag8.com') {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <p className="text-slate-500">{t('accessDeniedAlpha')}</p>
        </div>
      </Layout>
    );
  }

  if (loadingInvoice || loadingItems) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="text-slate-500">Loading invoice details...</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (!invoice) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <div className="text-center space-y-4">
            <FileText className="w-16 h-16 text-slate-300 mx-auto" />
            <p className="text-slate-500">Invoice not found</p>
            <Button variant="outline" onClick={() => setLocation('/tecbooking/invoices')}>
              Back to Invoices
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  // Status Timeline Component
  const StatusTimeline = () => {
    const statuses = [
      { key: 'draft', label: 'Created', icon: FileText, description: 'Invoice created as draft' },
      { key: 'sent', label: 'Sent', icon: Send, description: 'Invoice sent to companies' },
      { key: 'paid', label: 'Paid', icon: CheckCircle, description: 'Payment received and confirmed' }
    ];

    const currentStatusIndex = statuses.findIndex(s => s.key === invoice.status);

    return (
      <div className="space-y-4">
        {statuses.map((status, index) => {
          const Icon = status.icon;
          const isCompleted = index <= currentStatusIndex;
          const isCurrent = index === currentStatusIndex;
          
          return (
            <div key={status.key} className="flex items-start space-x-3">
              <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                isCompleted 
                  ? isCurrent 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-emerald-500 text-white'
                  : 'bg-blue-100 text-blue-300'
              }`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold ${isCompleted ? 'text-blue-900' : 'text-blue-400'}`}>
                  {status.label}
                </p>
                <p className={`text-xs ${isCompleted ? 'text-blue-700' : 'text-blue-400'}`}>
                  {status.description}
                </p>
                {isCurrent && (
                  <p className="text-xs text-blue-600 font-medium mt-1">
                    {format(new Date(invoice.issueDate), 'dd MMM yyyy HH:mm', { locale: currentLanguage === 'it' ? it : enUS })}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <Layout>
      <TooltipProvider>
        <div className="space-y-6 pb-8">
          {/* Sticky Action Bar Header - Banking Style */}
          <div className="sticky top-0 z-10 bg-gradient-to-r from-blue-50 to-white border-b border-blue-200 -mx-6 px-6 py-4 shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Button 
                  variant="default" 
                  onClick={() => setLocation('/tecbooking/invoices')} 
                  className="bg-blue-700 hover:bg-blue-800 text-white"
                  data-testid="button-back"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Invoices
                </Button>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="default" 
                      onClick={handlePrintInvoice}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                      data-testid="button-print"
                    >
                      <Printer className="w-4 h-4 mr-2" />
                      Print Invoice
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Print directly from embedded PDF or save as PDF via print dialog</p>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button 
                      variant="outline" 
                      onClick={handleOpenInvoice}
                      className="border-blue-300 text-blue-700 hover:bg-blue-50"
                      data-testid="button-open-invoice"
                    >
                      <FileText className="w-4 h-4 mr-2" />
                      Open in New Tab
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Open PDF in new browser tab</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="flex items-center space-x-3">
                <div className="text-right mr-4">
                  <div className="text-sm text-blue-600">Invoice</div>
                  <div className="font-semibold text-blue-900">{invoice.invoiceNumber}</div>
                </div>
                <Badge className={`${getStatusBadgeColor(invoice.status)} border px-3 py-1.5 font-semibold`}>
                  {getStatusIcon(invoice.status)}
                  <span className="ml-2">{invoice.status.toUpperCase()}</span>
                </Badge>
              </div>
            </div>
          </div>

          {/* Banking-Style Two-Column Layout */}
          <div className="grid grid-cols-3 gap-6">
            
            {/* LEFT: PDF Preview (60% - 2 columns) */}
            <div className="col-span-2 space-y-4">
              <Card className="border-blue-200 shadow-md">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-white border-b border-blue-200">
                  <CardTitle className="text-lg font-semibold text-blue-900 flex items-center">
                    <FileText className="w-5 h-5 mr-2 text-blue-600" />
                    Invoice Preview
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Responsive PDF Preview - full height, scrollable */}
                  <div className="w-full min-h-[calc(100vh-220px)] max-h-[calc(100vh-220px)] bg-blue-50 overflow-auto">
                    <iframe
                      ref={pdfIframeRef}
                      src={`/api/alpha/invoices/${invoiceId}/pdf`}
                      className="w-full h-full min-h-[1000px] border-0"
                      title="Invoice PDF Preview"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Company Details Table */}
              <Card className="border-blue-200 shadow-md">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-white border-b border-blue-200">
                  <CardTitle className="text-base font-semibold text-blue-900">
                    Invoice Items ({items.length} companies)
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-blue-100 border-b border-blue-200">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-blue-900 uppercase">Company</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-blue-900 uppercase">P.IVA</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-blue-900 uppercase">City</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-blue-900 uppercase">Digital FP</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold text-blue-900 uppercase">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-blue-100 bg-white">
                        {items.map((item: any) => (
                          <tr key={item.id} className="hover:bg-blue-50">
                            <td className="px-4 py-3 font-medium text-blue-900">{item.companyName}</td>
                            <td className="px-4 py-3 text-blue-700 font-mono text-xs">{item.companyVat || '-'}</td>
                            <td className="px-4 py-3 text-blue-700">{item.companyCity || '-'}</td>
                            <td className="px-4 py-3 text-blue-700 font-mono text-xs">{item.companyDigitalFingerprint?.slice(-8) || '-'}</td>
                            <td className="px-4 py-3 text-right font-semibold text-blue-700">{formatCurrency(parseFloat(item.invoiceLineAmount || item.feeAmount))}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-blue-50 border-t-2 border-blue-300">
                        <tr>
                          <td colSpan={4} className="px-4 py-3 text-right font-bold text-blue-900">Total:</td>
                          <td className="px-4 py-3 text-right text-lg font-bold text-blue-700">
                            {formatCurrency(items.reduce((sum: number, item: any) => sum + parseFloat(item.invoiceLineAmount || item.feeAmount || '0'), 0))}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* RIGHT: Details Sidebar (40% - 1 column) */}
            <div className="col-span-1 space-y-4">
              
              {/* Invoice Summary */}
              <Card className="border-blue-200 shadow-md">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-white border-b border-blue-200">
                  <CardTitle className="text-base font-semibold text-blue-900">Invoice Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-blue-600">Invoice Number</span>
                    <span className="font-semibold text-blue-900 font-mono">{invoice.invoiceNumber}</span>
                  </div>
                  <Separator className="bg-blue-200" />
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-blue-600">Issue Date</span>
                    <span className="font-medium text-blue-900">{format(new Date(invoice.issueDate), 'dd MMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-blue-600">Due Date</span>
                    <span className="font-medium text-blue-900">{format(new Date(invoice.dueDate), 'dd MMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })}</span>
                  </div>
                  <Separator className="bg-blue-200" />
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-blue-600">Companies</span>
                    <span className="font-semibold text-blue-900">{items.length}</span>
                  </div>
                  <div className="flex items-center justify-between py-3 bg-blue-50 rounded-lg px-4 border border-blue-300">
                    <span className="text-sm font-semibold text-blue-900">Total Amount</span>
                    <span className="text-xl font-bold text-blue-700">{formatCurrency(parseFloat(invoice.totalAmount))}</span>
                  </div>
                  {invoice.notes && (
                    <>
                      <Separator className="bg-blue-200" />
                      <div>
                        <p className="text-sm text-blue-600 mb-2">Notes</p>
                        <p className="text-sm text-blue-800 bg-blue-50 p-3 rounded border border-blue-200">{invoice.notes}</p>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Status Timeline */}
              <Card className="border-blue-200 shadow-md">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-white border-b border-blue-200">
                  <CardTitle className="text-base font-semibold text-blue-900">Status Timeline</CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <StatusTimeline />
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <Card className="border-blue-200 shadow-md">
                <CardHeader className="bg-gradient-to-r from-blue-50 to-white border-b border-blue-200">
                  <CardTitle className="text-base font-semibold text-blue-900">Actions</CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-3">
                  {invoice.status === 'draft' && (
                    <>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button 
                            onClick={() => sendMutation.mutate()} 
                            disabled={sendMutation.isPending}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                            data-testid="button-mark-sent"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            {sendMutation.isPending ? 'Processing...' : 'Mark as Sent'}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-xs">Click this when you have sent the invoice to companies via email. This records the dispatch and moves the invoice to "Sent" status.</p>
                        </TooltipContent>
                      </Tooltip>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button 
                            variant="destructive" 
                            onClick={() => deleteMutation.mutate()} 
                            disabled={deleteMutation.isPending}
                            className="w-full"
                            data-testid="button-delete"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            {deleteMutation.isPending ? 'Deleting...' : 'Delete Draft'}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs max-w-xs">Permanently delete this draft invoice. Only draft invoices can be deleted.</p>
                        </TooltipContent>
                      </Tooltip>
                    </>
                  )}

                  {invoice.status === 'sent' && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          onClick={() => paidMutation.mutate()} 
                          disabled={paidMutation.isPending}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                          data-testid="button-mark-paid"
                        >
                          <CheckCircle className="w-4 h-4 mr-2" />
                          {paidMutation.isPending ? 'Processing...' : 'Mark as Paid'}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-xs max-w-xs">Click this when payment has been received from companies. This confirms payment and archives the invoice.</p>
                      </TooltipContent>
                    </Tooltip>
                  )}

                  {invoice.status === 'paid' && (
                    <div className="text-center py-4 bg-emerald-50 rounded-lg border border-emerald-200">
                      <CheckCircle className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-emerald-900">Payment Confirmed</p>
                      <p className="text-xs text-emerald-700 mt-1">Invoice archived for tax records</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Metadata */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-slate-50 border-b border-slate-200">
                  <CardTitle className="text-base font-semibold text-slate-800">Metadata</CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-3">
                  <div className="flex items-center space-x-3 text-sm">
                    <User className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-600">Created by:</span>
                    <span className="font-medium text-slate-900">{user?.email}</span>
                  </div>
                  <div className="flex items-center space-x-3 text-sm">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-600">Created at:</span>
                    <span className="font-medium text-slate-900">
                      {format(new Date(invoice.issueDate), 'dd MMM yyyy HH:mm', { locale: currentLanguage === 'it' ? it : enUS })}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </TooltipProvider>
    </Layout>
  );
}
