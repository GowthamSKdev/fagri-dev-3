import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/Layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Search, ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export default function CreateInvoicePage() {
  const { t, currentLanguage } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [formData, setFormData] = useState({
    invoiceNumber: '',
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    notes: '',
  });

  const itemsPerPage = 50;

  const { data: readyProjects = [] } = useQuery({
    queryKey: ['/api/alpha/projects-ready'],
    enabled: !!user && user.email?.toLowerCase() === 'alpha@alphag8.com',
  });

  const createInvoiceMutation = useMutation({
    mutationFn: async (data: any) => {
      const invoice = await apiRequest('POST', '/api/alpha/invoices', data);
      if (selectedCompanies.length > 0) {
        const items = selectedCompanies.map(projectId => {
          const project = readyProjects.find((p: any) => p.projectId === projectId);
          return {
            invoiceId: invoice.id,
            carbonFarmingProjectId: project?.carbonFarmingProjectDbId || null,
            companyName: project?.companyName || '',
            companyVat: project?.companyVat || '',
            companyCity: project?.companyCity || '',
            companyDigitalFingerprint: project?.digitalFingerprint || '',
            kycCertificateNumber: project?.kycCertificateNumber || '',
            conformityCertificateNumber: project?.conformityCertificateNumber || '',
            invoiceLineAmount: project?.lineAmount || '42.00',
            projectType: 'carbon_farming',
            projectTitle: project?.projectId || '',
            feeAmount: project?.lineAmount || '42.00',
          };
        });
        await apiRequest('POST', `/api/alpha/invoices/${invoice.id}/items`, items);
      }
      return invoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/invoices'] });
      queryClient.invalidateQueries({ queryKey: ['/api/alpha/projects-ready'] });
      toast({ title: t('invoiceCreated'), description: t('invoiceCreatedSuccess') });
      setLocation('/tecbooking/invoices');
    },
    onError: (error: any) => {
      toast({ title: t('error'), description: error.message || t('errorCreatingInvoice'), variant: "destructive" });
    },
  });

  const filteredProjects = useMemo(() => {
    if (!searchQuery.trim()) return readyProjects;
    const query = searchQuery.toLowerCase();
    return readyProjects.filter((project: any) => 
      project.companyName?.toLowerCase().includes(query) ||
      project.companyVat?.toLowerCase().includes(query) ||
      project.digitalFingerprint?.toLowerCase().includes(query) ||
      project.projectId?.toLowerCase().includes(query)
    );
  }, [readyProjects, searchQuery]);

  const totalPages = Math.ceil(filteredProjects.length / itemsPerPage);
  const paginatedProjects = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredProjects.slice(start, start + itemsPerPage);
  }, [filteredProjects, currentPage]);

  const totalAmount = selectedCompanies.reduce((sum, projectId) => {
    const project = readyProjects.find((p: any) => p.projectId === projectId);
    return sum + parseFloat(project?.lineAmount || '0');
  }, 0);

  const handleCreateInvoice = () => {
    if (!formData.invoiceNumber.trim()) {
      toast({ title: t('error'), description: t('invoiceNumberRequired'), variant: "destructive" });
      return;
    }
    if (selectedCompanies.length === 0) {
      toast({ title: t('error'), description: 'Please select at least one company', variant: "destructive" });
      return;
    }
    createInvoiceMutation.mutate({ ...formData, totalAmount: totalAmount.toFixed(2), status: 'draft' });
  };

  const toggleSelectAll = () => {
    if (selectedCompanies.length === paginatedProjects.length) {
      setSelectedCompanies([]);
    } else {
      setSelectedCompanies(paginatedProjects.map((p: any) => p.projectId));
    }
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
      <div className="h-full flex flex-col">
        <div className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={() => setLocation('/tecbooking/invoices')} className="flex items-center space-x-2">
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Invoices</span>
              </Button>
              <h1 className="text-2xl font-bold text-slate-900">Create New Invoice</h1>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div>
              <Label className="text-sm font-medium text-slate-700">Invoice Number *</Label>
              <Input value={formData.invoiceNumber} onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })} placeholder="INV-2025-001" className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-medium text-slate-700">Issue Date</Label>
              <Input type="date" value={formData.issueDate} onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-medium text-slate-700">Due Date</Label>
              <Input type="date" value={formData.dueDate} onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })} className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-medium text-slate-700">Notes</Label>
              <Textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} placeholder="Additional notes..." className="mt-1 h-10" />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col bg-slate-50 p-6">
          <Card className="flex-1 flex flex-col">
            <div className="border-b border-slate-200 p-4 bg-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <Input placeholder="Search by company, certificate, VAT..." value={searchQuery} onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }} className="pl-10" />
                  </div>
                  <div className="text-sm text-slate-600">
                    {filteredProjects.length} projects available
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="text-sm font-medium text-slate-700">
                    {selectedCompanies.length} companies selected
                  </div>
                  <div className="text-lg font-bold text-emerald-600">
                    Total: {formatCurrency(totalAmount)}
                  </div>
                </div>
              </div>
            </div>

            <CardContent className="flex-1 overflow-auto p-0">
              <table className="w-full">
                <thead className="bg-slate-100 sticky top-0 z-10">
                  <tr className="border-b border-slate-200">
                    <th className="w-12 px-4 py-3">
                      <Checkbox checked={selectedCompanies.length === paginatedProjects.length && paginatedProjects.length > 0} onCheckedChange={toggleSelectAll} />
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">Company Name</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">Project ID</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">P.IVA</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">City</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">Digital Fingerprint</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 uppercase tracking-wider">Amount</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {paginatedProjects.map((project: any) => (
                    <tr key={project.projectId} className="hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => {
                      if (selectedCompanies.includes(project.projectId)) {
                        setSelectedCompanies(selectedCompanies.filter(id => id !== project.projectId));
                      } else {
                        setSelectedCompanies([...selectedCompanies, project.projectId]);
                      }
                    }}>
                      <td className="px-4 py-3">
                        <Checkbox checked={selectedCompanies.includes(project.projectId)} onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedCompanies([...selectedCompanies, project.projectId]);
                          } else {
                            setSelectedCompanies(selectedCompanies.filter(id => id !== project.projectId));
                          }
                        }} onClick={(e) => e.stopPropagation()} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{project.companyName}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-indigo-600 font-mono">{project.projectId || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{project.companyVat || '-'}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{project.companyCity || '-'}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 font-mono">{project.digitalFingerprint || '-'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatCurrency(parseFloat(project.lineAmount || '0'))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>

            {totalPages > 1 && (
              <div className="border-t border-slate-200 p-4 bg-white flex items-center justify-between">
                <div className="text-sm text-slate-600">
                  Page {currentPage} of {totalPages}
                </div>
                <div className="flex items-center space-x-2">
                  <Button variant="outline" size="sm" onClick={() => setCurrentPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="bg-white border-t border-slate-200 px-6 py-4 flex items-center justify-end space-x-4">
          <Button variant="outline" onClick={() => setLocation('/tecbooking/invoices')}>Cancel</Button>
          <Button onClick={handleCreateInvoice} disabled={createInvoiceMutation.isPending || selectedCompanies.length === 0} className="bg-indigo-600 hover:bg-indigo-700">
            {createInvoiceMutation.isPending ? 'Creating...' : `Create Invoice (${selectedCompanies.length} companies)`}
          </Button>
        </div>
      </div>
    </Layout>
  );
}
