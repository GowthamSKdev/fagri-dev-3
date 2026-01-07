import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Receipt, FileText, AlertCircle, CheckCircle, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { it, enUS } from "date-fns/locale";

export default function AlphaInvoiceDashboard() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['/api/alpha/invoices'],
    enabled: !!user && user.email?.toLowerCase() === 'alpha@alphag8.com',
  });

  const { data: reminders = [] } = useQuery({
    queryKey: ['/api/alpha/reminders'],
    enabled: !!user && user.email?.toLowerCase() === 'alpha@alphag8.com',
  });

  const stats = {
    total: invoices.length,
    draft: invoices.filter((inv: any) => inv.status === 'draft').length,
    sent: invoices.filter((inv: any) => inv.status === 'sent').length,
    paid: invoices.filter((inv: any) => inv.status === 'paid').length,
    overdue: invoices.filter((inv: any) => inv.status === 'overdue').length,
    totalAmount: invoices.reduce((sum: number, inv: any) => sum + parseFloat(inv.totalAmount || '0'), 0),
    pendingAmount: invoices
      .filter((inv: any) => inv.status === 'sent' || inv.status === 'overdue')
      .reduce((sum: number, inv: any) => sum + parseFloat(inv.totalAmount || '0'), 0),
  };

  const getStatusBadge = (status: string) => {
    const statusMap = { draft: 'statusDraft', sent: 'statusSent', paid: 'statusPaid', overdue: 'statusOverdue' };
    const colorMap = {
      draft: 'bg-slate-100 text-slate-700',
      sent: 'bg-blue-100 text-blue-700',
      paid: 'bg-emerald-100 text-emerald-700',
      overdue: 'bg-red-100 text-red-700'
    };
    return <Badge className={colorMap[status as keyof typeof colorMap]}>{t(statusMap[status as keyof typeof statusMap])}</Badge>;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat(currentLanguage === 'it' ? 'it-IT' : 'en-US', { style: 'currency', currency: 'EUR' }).format(amount);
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

  return (
    <Layout>
      <div className="space-y-6 pb-8">
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-lg p-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-2" data-testid="text-title">{t('alphaInvoicingTitle')}</h1>
              <p className="text-white/80">{t('alphaInvoicingSubtitle')}</p>
            </div>
            <button
              onClick={() => setLocation('/tecbooking/invoices')}
              className="bg-white text-indigo-600 px-6 py-3 rounded-lg font-semibold hover:bg-indigo-50 transition-colors"
              data-testid="button-manage-invoices"
            >
              <FileText className="inline-block w-5 h-5 mr-2" />
              {t('manageInvoices')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">{t('totalInvoices')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold">{stats.total}</div>
                <Receipt className="w-8 h-8 text-indigo-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">{t('pending')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold text-blue-600">{stats.sent}</div>
                <Clock className="w-8 h-8 text-blue-500" />
              </div>
              <p className="text-sm text-slate-500 mt-2">{formatCurrency(stats.pendingAmount)}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">{t('paid')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold text-emerald-600">{stats.paid}</div>
                <CheckCircle className="w-8 h-8 text-emerald-500" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-slate-600">{t('overdue')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-3xl font-bold text-red-600">{stats.overdue}</div>
                <AlertCircle className="w-8 h-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {reminders.length > 0 && (
          <Card className="border-amber-200 bg-amber-50">
            <CardHeader>
              <CardTitle className="flex items-center text-amber-800">
                <Clock className="w-5 h-5 mr-2" />
                {t('paymentReminders')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {reminders.map((invoice: any) => (
                  <div key={invoice.id} className="flex items-center justify-between p-4 bg-white rounded-lg border border-amber-200" data-testid={`reminder-${invoice.invoiceNumber}`}>
                    <div className="flex-1">
                      <div className="font-semibold text-slate-800">{invoice.invoiceNumber}</div>
                      <div className="text-sm text-slate-600">
                        {t('dueDate')}: {format(new Date(invoice.dueDate), 'dd MMMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })}
                      </div>
                    </div>
                    <div className="text-right mr-4">
                      <div className="font-bold text-slate-800">{formatCurrency(parseFloat(invoice.totalAmount))}</div>
                      <div className="text-sm text-amber-700">{t('daysRemaining').replace('{{days}}', invoice.daysUntilDue)}</div>
                    </div>
                    {getStatusBadge(invoice.status)}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('recentInvoices')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-slate-500">{t('loadingInvoices')}</div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-8 text-slate-500">{t('noInvoicesFound')}</div>
            ) : (
              <div className="space-y-3">
                {invoices.slice(0, 5).map((invoice: any) => (
                  <div key={invoice.id} onClick={() => setLocation(`/tecbooking/invoices/${invoice.id}`)} className="flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50 cursor-pointer transition-colors" data-testid={`invoice-${invoice.invoiceNumber}`}>
                    <div className="flex-1">
                      <div className="font-semibold text-slate-800">{invoice.invoiceNumber}</div>
                      <div className="text-sm text-slate-600">
                        {t('issued')}: {format(new Date(invoice.issueDate), 'dd MMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })}
                      </div>
                    </div>
                    <div className="text-right mr-4">
                      <div className="font-bold text-slate-800">{formatCurrency(parseFloat(invoice.totalAmount))}</div>
                      {invoice.notes && <div className="text-sm text-slate-500">{invoice.notes}</div>}
                    </div>
                    {getStatusBadge(invoice.status)}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
