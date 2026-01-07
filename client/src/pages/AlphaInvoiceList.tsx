import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, FileText, Send, CheckCircle, Trash2, Calendar, Filter, User } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { it, enUS } from "date-fns/locale";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function AlphaInvoiceList() {
  const { t, currentLanguage } = useLanguage();
  const { user, isLoading: isAuthLoading } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedCompany, setSelectedCompany] = useState<string>("all");

  const { data: invoices = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/alpha/invoices'],
    enabled: !!user && user.email?.toLowerCase() === 'alpha@alphag8.com',
  });


  const sendInvoiceMutation = useMutation({
    mutationFn: (invoiceId: string) => apiRequest(`/api/alpha/invoices/${invoiceId}/send`, 'POST', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices'] });
      toast({ title: t('invoiceSent'), description: t('invoiceSentSuccess') });
    },
  });

  const markAsPaidMutation = useMutation({
    mutationFn: (invoiceId: string) => apiRequest(`/api/alpha/invoices/${invoiceId}/paid`, 'POST', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices'] });
      toast({ title: t('invoicePaidTitle'), description: t('invoicePaidSuccess') });
    },
  });

  const deleteInvoiceMutation = useMutation({
    mutationFn: (invoiceId: string) => apiRequest(`/api/alpha/invoices/${invoiceId}`, 'DELETE', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices'] });
      toast({ title: t('invoiceDeleted'), description: t('invoiceDeletedSuccess') });
    },
  });

  // Extract available months from invoices
  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    invoices.forEach((invoice: any) => {
      const date = new Date(invoice.issueDate);
      const monthKey = format(date, 'yyyy-MM');
      months.add(monthKey);
    });
    return Array.from(months).sort().reverse();
  }, [invoices]);

  // Extract available companies from invoices
  const availableCompanies = useMemo(() => {
    const companies = new Set<string>();
    invoices.forEach((invoice: any) => {
      if (invoice.companyNames && Array.isArray(invoice.companyNames)) {
        invoice.companyNames.forEach((name: string) => companies.add(name));
      }
    });
    return Array.from(companies).sort();
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    let filtered = invoices;

    // Filter by month
    if (selectedMonth !== "all") {
      filtered = filtered.filter((invoice: any) => {
        const monthKey = format(new Date(invoice.issueDate), 'yyyy-MM');
        return monthKey === selectedMonth;
      });
    }

    // Filter by status
    if (selectedStatus !== "all") {
      filtered = filtered.filter((invoice: any) => invoice.status === selectedStatus);
    }

    // Filter by company
    if (selectedCompany !== "all") {
      filtered = filtered.filter((invoice: any) => 
        invoice.companyNames && invoice.companyNames.includes(selectedCompany)
      );
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((invoice: any) => 
        invoice.invoiceNumber?.toLowerCase().includes(query) ||
        invoice.notes?.toLowerCase().includes(query) ||
        invoice.status?.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [invoices, searchQuery, selectedMonth, selectedStatus, selectedCompany]);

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

  if (isAuthLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-screen">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </Layout>
    );
  }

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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-800" data-testid="text-title">{t('allInvoicesTitle')}</h1>
            <p className="text-slate-600 mt-1">{t('allInvoicesSubtitle')}</p>
          </div>
          <Button onClick={() => setLocation('/tecbooking/invoices/create')} className="bg-indigo-600 hover:bg-indigo-700" data-testid="button-create-invoice">
            <Plus className="w-4 h-4 mr-2" />
            {t('createNewInvoice')}
          </Button>
        </div>

        <Card className="bg-gradient-to-br from-blue-50 to-white border-blue-100">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-400 w-5 h-5" />
                <Input 
                  placeholder={t('searchPlaceholder')} 
                  value={searchQuery} 
                  onChange={(e) => setSearchQuery(e.target.value)} 
                  className="pl-10 border-blue-200 focus:border-blue-400 focus:ring-blue-400" 
                  data-testid="input-search" 
                />
              </div>
              
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-400 w-5 h-5 pointer-events-none z-10" />
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="pl-10 border-blue-200 focus:border-blue-400 focus:ring-blue-400" data-testid="select-month">
                    <SelectValue placeholder={t('filterByMonth') || 'Filter by Month'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('allMonths') || 'All Months'}</SelectItem>
                    {availableMonths.map((month) => (
                      <SelectItem key={month} value={month}>
                        {format(new Date(month + '-01'), 'MMMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-400 w-5 h-5 pointer-events-none z-10" />
                <Select value={selectedCompany} onValueChange={setSelectedCompany}>
                  <SelectTrigger className="pl-10 border-blue-200 focus:border-blue-400 focus:ring-blue-400" data-testid="select-company">
                    <SelectValue placeholder={t('filterByCompany') || 'Filter by Company'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('allCompanies') || 'All Companies'}</SelectItem>
                    {availableCompanies.map((company) => (
                      <SelectItem key={company} value={company}>
                        {company}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="relative">
                <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-blue-400 w-5 h-5 pointer-events-none z-10" />
                <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                  <SelectTrigger className="pl-10 border-blue-200 focus:border-blue-400 focus:ring-blue-400" data-testid="select-status">
                    <SelectValue placeholder={t('filterByStatus') || 'Filter by Status'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('allStatuses') || 'All Statuses'}</SelectItem>
                    <SelectItem value="draft">{t('statusDraft')}</SelectItem>
                    <SelectItem value="sent">{t('statusSent')}</SelectItem>
                    <SelectItem value="paid">{t('statusPaid')}</SelectItem>
                    <SelectItem value="overdue">{t('statusOverdue')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-100">
          <CardHeader className="bg-gradient-to-r from-blue-50 to-white border-b border-blue-100">
            <CardTitle className="text-blue-900">{t('allInvoices')} ({filteredInvoices.length})</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {isLoading ? (
              <div className="text-center py-8 text-blue-500">{t('loadingInvoices')}</div>
            ) : filteredInvoices.length === 0 ? (
              <div className="text-center py-8 text-blue-600">{searchQuery || selectedMonth !== 'all' || selectedStatus !== 'all' ? t('noInvoicesFound') : t('noInvoicesAvailable')}</div>
            ) : (
              <div className="space-y-3">
                {filteredInvoices.map((invoice: any) => (
                  <div key={invoice.id} onClick={() => setLocation(`/tecbooking/invoices/${invoice.id}`)} className="flex items-center justify-between p-4 border border-blue-100 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-all cursor-pointer shadow-sm hover:shadow-md" data-testid={`invoice-${invoice.invoiceNumber}`}>
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <div className="bg-blue-100 p-2 rounded-lg">
                          <FileText className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-semibold text-blue-900">{invoice.invoiceNumber}</div>
                          <div className="text-sm text-blue-700">
                            {t('issued')}: {format(new Date(invoice.issueDate), 'dd MMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })} • {t('dueDate')}: {format(new Date(invoice.dueDate), 'dd MMM yyyy', { locale: currentLanguage === 'it' ? it : enUS })}
                          </div>
                          {invoice.notes && <div className="text-xs text-blue-500 mt-1">{invoice.notes}</div>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <div className="font-bold text-lg text-blue-900">{formatCurrency(parseFloat(invoice.totalAmount))}</div>
                      </div>
                      {getStatusBadge(invoice.status)}
                      <div className="flex items-center space-x-2">
                        {invoice.status === 'draft' && (
                          <Button size="sm" variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-50 hover:text-blue-900" onClick={(e) => { e.stopPropagation(); sendInvoiceMutation.mutate(invoice.id); }} disabled={sendInvoiceMutation.isPending} data-testid={`button-send-${invoice.invoiceNumber}`}>
                            <Send className="w-4 h-4 mr-1" />
                            {t('markAsSent')}
                          </Button>
                        )}
                        {invoice.status === 'sent' && (
                          <Button size="sm" variant="outline" className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" onClick={(e) => { e.stopPropagation(); markAsPaidMutation.mutate(invoice.id); }} disabled={markAsPaidMutation.isPending} data-testid={`button-paid-${invoice.invoiceNumber}`}>
                            <CheckCircle className="w-4 h-4 mr-1" />
                            {t('markAsPaid')}
                          </Button>
                        )}
                        {invoice.status === 'draft' && (
                          <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={(e) => { e.stopPropagation(); deleteInvoiceMutation.mutate(invoice.id); }} disabled={deleteInvoiceMutation.isPending} data-testid={`button-delete-${invoice.invoiceNumber}`}>
                            <Trash2 className="w-4 h-4 mr-1" />
                            {t('delete')}
                          </Button>
                        )}
                      </div>
                    </div>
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
