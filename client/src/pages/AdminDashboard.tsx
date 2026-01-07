import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatLocalDateTime, formatLocalDate } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { EmployeeAccountModal } from '@/components/EmployeeAccountModal';
import { MastermindChat } from '@/components/MastermindChat';
import { 
  Building2, 
  Users, 
  Search, 
  Plus, 
  Shield, 
  ShieldCheck,
  UserPlus,
  Settings,
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  Mail,
  Eye,
  Ban,
  UnlockKeyhole,
  Building,
  MapPin,
  Upload,
  User,
  FileText,
  Brain
} from 'lucide-react';
import { useLocation } from 'wouter';

export default function AdminDashboard() {
  const { user } = useAuth();
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');
  const [employeeSearchFilter, setEmployeeSearchFilter] = useState<'all' | 'name' | 'alphag8' | 'codice' | 'region'>('all');
  const [selectedCompany, setSelectedCompany] = useState<any>(null);
  const [showCompanyDetails, setShowCompanyDetails] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [showEmployeeDetails, setShowEmployeeDetails] = useState(false);
  // AUTO-DETECT VIEW basierend auf aktueller URL 
  const getViewFromLocation = (loc: string): 'dashboard' | 'companies' | 'employees' | 'pending' | 'mastermind' => {
    if (loc.includes('/pending-payment')) {
      return 'pending';  // PENDING PAYMENTS = PENDING VIEW!
    }
    if (loc.includes('/active-companies') || loc.includes('/inactive-companies') || loc.includes('/blocked-companies')) {
      return 'companies';
    }
    return 'dashboard';
  };
  
  const [currentView, setCurrentView] = useState<'dashboard' | 'companies' | 'employees' | 'pending' | 'mastermind'>(
    getViewFromLocation(location)
  );
  
  // UPDATE VIEW beim URL-Wechsel
  useEffect(() => {
    const newView = getViewFromLocation(location);
    if (newView !== currentView) {
      setCurrentView(newView);
    }
  }, [location]);
  const [showEmployeeInvitationModal, setShowEmployeeInvitationModal] = useState(false);
  
  // Pagination State
  const [itemsPerPage, setItemsPerPage] = useState(25); // Default: 25 items
  const [currentPage, setCurrentPage] = useState(1);
  
  // Pending Confirmations state (moved here to fix hooks error)
  const [pendingProjects, setPendingProjects] = useState<any[]>([]);
  const [pendingLoading, setPendingLoading] = useState(false);
  const [pendingSearchQuery, setPendingSearchQuery] = useState('');
  const [pendingCurrentPage, setPendingCurrentPage] = useState(1);
  const [pendingItemsPerPage, setPendingItemsPerPage] = useState(25);

  // Fetch admin statistics
  const { data: stats } = useQuery({
    queryKey: ['/api/admin/stats'],
    enabled: user?.role === 'admin'
  });

  // Fetch companies for admin management
  const { data: companiesData, refetch: refetchCompanies } = useQuery<{companies: any[]}>({
    queryKey: ['/api/admin/companies'],
    enabled: user?.role === 'admin'
  });

  // Fetch employee accounts
  const { data: employeesData } = useQuery<{employees: any[]}>({
    queryKey: ['/api/admin/employees'],
    enabled: user?.role === 'admin'
  });

  // Fetch real employee activities for selected employee
  const { data: employeeActivitiesData } = useQuery<{activities: any[], total: number}>({
    queryKey: ['/api/employee-activities', selectedEmployee?.id],
    enabled: !!selectedEmployee?.id,  // Query wird ausgeführt sobald Employee ausgewählt ist
    staleTime: 5 * 60 * 1000,  // 5 Minuten Cache für bessere Performance
  });

  const companies = companiesData?.companies || [];
  const employees = employeesData?.employees || [];
  const employeeActivities = employeeActivitiesData?.activities || [];
  
  // Activities loaded successfully
  
  // Role capitalization function
  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin': return 'Admin';
      case 'team': return 'Team';
      case 'employee': return 'Employee';
      case 'certification_manager': return 'Certification Manager';
      case 'team_manager': return 'Team Manager';
      case 'technician': return 'Technician';
      case 'company_owner': return 'Company Owner';
      default: return role.charAt(0).toUpperCase() + role.slice(1);
    }
  };
  
  // Fetch pending projects when view changes to pending
  useEffect(() => {
    if (currentView === 'pending' && !pendingLoading && pendingProjects.length === 0) {
      fetchPendingProjects();
    }
  }, [currentView]);
  
  // Fetch pending projects function
  const fetchPendingProjects = async () => {
    setPendingLoading(true);
    try {
      const response = await fetch('/api/admin/projects-pending-payment?includeBlocked=false', {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        // Extract the projects array from the API response object
        setPendingProjects(data.projects || []);
      }
    } catch (error) {
      console.error('Error fetching pending projects:', error);
      toast({
        title: 'Fehler',
        description: 'Konnte ausstehende Projekte nicht laden',
        variant: 'destructive'
      });
    } finally {
      setPendingLoading(false);
    }
  };
  
  // REMOVED: Receipt upload is no longer required for admin payment confirmation
  // FAGRI Digital is the payment receiver and doesn't need to upload receipts

  // Confirm payment for a project directly (no receipt required)
  const handleConfirmPayment = async (projectId: string, projectType: string) => {
    try {
      // CRITICAL: Convert frontend projectType to API expected format
      const apiProjectType = projectType === 'carbon_farming' ? 'carbon' : projectType;
      
      const response = await fetch(`/api/admin/confirm-payment/${projectId}/${apiProjectType}`, {
        method: 'POST',
        credentials: 'include'
      });
      
      if (response.ok) {
        toast({
          title: t('successful'),
          description: t('paymentConfirmedCertificateActivated'),
          duration: 3000,
        });
        fetchPendingProjects(); // Reload list
        queryClient.invalidateQueries({ queryKey: ['/api/admin/stats'] }); // ✅ FIX: Invalidate stats cache!
      } else {
        // Enhanced error parsing with JSON response handling
        let errorData;
        const contentType = response.headers.get('content-type');
        
        if (contentType && contentType.includes('application/json')) {
          errorData = await response.json();
        } else {
          const errorText = await response.text();
          errorData = { message: errorText, status: response.status };
        }
        
        console.error('Server error:', response.status, errorData);
        
        // Handle specific error types with actionable messaging
        if (errorData.blockers && errorData.blockers.length > 0) {
          const contractBlockers = errorData.blockers.filter((b: any) => b.type === 'missing_contracts');
          const receiptBlockers = errorData.blockers.filter((b: any) => b.type === 'missing_receipt');
          
          if (contractBlockers.length > 0) {
            const missingContracts = contractBlockers[0].details?.missingContracts || [];
            const contractNames = missingContracts.join(', ');
            
            toast({
              title: t('contractsMustBeSigned'),
              description: currentLanguage === 'it' 
                ? `${missingContracts.length} contratti devono essere firmati prima del pagamento: ${contractNames}`
                : `${missingContracts.length} contracts must be signed before payment: ${contractNames}`,
              variant: 'destructive',
              duration: 5000,
            });
            return;
          }
          
          // Receipt upload is no longer required - removed receipt blocker handling
          
          // Generic blocker message if type not specifically handled
          const blockerReasons = errorData.blockers.map((b: any) => b.reason || b.type).join(', ');
          toast({
            title: t('actionRequired'),
            description: currentLanguage === 'it' 
              ? `Azione richiesta prima della conferma: ${blockerReasons}`
              : `Action required before confirmation: ${blockerReasons}`,
            variant: 'destructive',
            duration: 5000,
          });
        } else if (errorData.missingContracts && errorData.missingContracts.length > 0) {
          // Legacy fallback for direct missingContracts format
          const contractNames = errorData.missingContracts.join(', ');
          toast({
            title: t('contractsMustBeSigned'),
            description: currentLanguage === 'it' 
              ? `${errorData.missingContracts.length} contratti devono essere firmati: ${contractNames}`
              : `${errorData.missingContracts.length} contracts must be signed: ${contractNames}`,
            variant: 'destructive',
            duration: 5000,
          });
        } else {
          // Fallback to generic error message
          const errorMessage = errorData.message || errorData.error || t('couldNotConfirmPayment');
          toast({
            title: t('error'),
            description: errorMessage,
            variant: 'destructive',
            duration: 5000,
          });
        }
      }
    } catch (error) {
      console.error('Error confirming payment:', error);
      toast({
        title: t('error'),
        description: t('couldNotConfirmPayment'),
        variant: 'destructive'
      });
    }
  };


  const handleShowCompanyDetails = (company: any) => {
    setSelectedCompany(company);
    setShowCompanyDetails(true);
  };

  const handleShowEmployeeDetails = (employee: any) => {
    setSelectedEmployee(employee);
    setShowEmployeeDetails(true);
  };

  const handleSuspendEmployee = async (employeeId: string) => {
    try {
      const response = await fetch(`/api/admin/employees/${employeeId}/suspend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        toast({
          title: 'Successo',
          description: 'Dipendente sospeso con successo',
          duration: 3000,
        });
        // refetchEmployees();
      } else {
        throw new Error('Failed to suspend employee');
      }
    } catch (error) {
      console.error('Error suspending employee:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile sospendere il dipendente',
        variant: 'destructive',
        duration: 3000,
      });
    }
  };

  // Navigation handlers for statistics cards
  const handleNavigateToCompanies = () => {
    setCurrentView('companies');
  };

  const handleNavigateToEmployees = () => {
    setCurrentView('employees');
  };

  const handleNavigateToPending = () => {
    setCurrentView('pending');
  };

  // INTELLIGENTE NAVIGATION - URL-basierte View-Steuerung
  useEffect(() => {
    // Direkter Link zu Employees View
    if (location.includes('/admin-employees')) {
      setCurrentView('employees');
      return;
    }
    
    // Prüfe ob User von Company Details zurückkommt (mit ?from=admin-companies)
    const urlParams = new URLSearchParams(location.split('?')[1] || '');
    const fromAdminCompanies = urlParams.get('from') === 'admin-companies';
    
    if (location.includes('/admin-dashboard') && fromAdminCompanies && currentView === 'dashboard') {
      setCurrentView('companies');
    }
  }, [location]);

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
  };

  if (user?.role !== 'admin') {
    return (
      <Layout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('accessDenied')}</h1>
            <p className="text-gray-600">{t('noAdminPermission')}</p>
          </div>
        </div>
      </Layout>
    );
  }

  // Dashboard View (Main Statistics Dashboard)
  const renderDashboardView = () => (
    <div className="p-6 bg-slate-50 min-h-screen">
      {/* Admin Statistics Cards - Modern Design */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card 
          className="cursor-pointer hover:shadow-lg transition-all duration-200 bg-white border-slate-200" 
          onClick={handleNavigateToCompanies}
        >
          <CardContent className="pt-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-600 mb-2">{t('totalCompanies')}</p>
                <div className="text-3xl font-bold text-slate-900 mb-1">{(stats as any)?.totalCompanies || 0}</div>
                <p className="text-xs text-slate-500">{t('allRegisteredCompanies')}</p>
              </div>
              <div className="bg-emerald-100 p-3 rounded-full">
                <Building2 className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-lg transition-all duration-200 bg-white border-slate-200"
          onClick={handleNavigateToEmployees}
        >
          <CardContent className="pt-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-600 mb-2">{t('activeEmployees')}</p>
                <div className="text-3xl font-bold text-slate-900 mb-1">{(stats as any)?.activeEmployees || 0}</div>
                <p className="text-xs text-slate-500">{t('activeFagriEmployees')}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-full">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-lg transition-all duration-200 bg-white border-slate-200"
          onClick={handleNavigateToPending}
        >
          <CardContent className="pt-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-600 mb-2">{t('pendingPaymentProjects')}</p>
                <div className="text-3xl font-bold text-slate-900 mb-1">
                  {(stats as any)?.pendingConfirmations || 0}
                </div>
                <p className="text-xs text-slate-500">{t('waitingPaymentConfirmation')}</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-full">
                <Clock className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:shadow-lg transition-all duration-200 bg-white border-slate-200"
          onClick={() => {
            setCurrentView('companies');
            setLocation('/admin-dashboard/active-companies');
          }}
        >
          <CardContent className="pt-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-600 mb-2">{t('activeCompaniesCount')}</p>
                <div className="text-3xl font-bold text-slate-900 mb-1">
                  {(stats as any)?.activeCompanies || 0}
                </div>
                <p className="text-xs text-slate-500">{t('confirmedAndActive')}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <CheckCircle className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions - Modern Design */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="bg-white border-slate-200 hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="bg-emerald-100 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
                <UserPlus className="w-8 h-8 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">{t('employeeManagement')}</h3>
                <p className="text-xs text-slate-500 mb-4">
                  {currentLanguage === 'it' ? 'Invita collaboratori' : 'Invite team members'}
                </p>
              </div>
              <Button 
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" 
                onClick={() => setShowEmployeeInvitationModal(true)}
              >
                <UserPlus className="w-4 h-4 mr-2" />
                {t('inviteNewEmployee')}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border-slate-200 hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="bg-purple-100 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
                <Brain className="w-8 h-8 text-purple-600" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">Mastermind KI</h3>
                <p className="text-xs text-slate-500 mb-4">
                  {currentLanguage === 'it' ? 'Avvia assistente AI' : 'Start AI assistant'}
                </p>
              </div>
              <Button 
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700" 
                onClick={() => setCurrentView('mastermind')}
              >
                <Brain className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Avvia Chat' : 'Start Chat'}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border-slate-200 hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="bg-blue-100 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
                <Building2 className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">{t('companyControl')}</h3>
                <p className="text-xs text-slate-500 mb-4">
                  {currentLanguage === 'it' ? 'Gestisci certificati' : 'Manage certificates'}
                </p>
              </div>
              <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                <CheckCircle className="w-4 h-4 mr-2" />
                {t('conformityCertificates')}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border-slate-200 hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="bg-indigo-100 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
                <Search className="w-8 h-8 text-indigo-600" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">{t('superSearch')}</h3>
                <p className="text-xs text-slate-500 mb-4">
                  {currentLanguage === 'it' ? 'Ricerca intelligente' : 'Intelligent search'}
                </p>
              </div>
              <Input
                placeholder={t('intelligentSearch')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="mb-2"
              />
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" variant="default">
                <Search className="w-4 h-4 mr-2" />
                {t('advancedSearch')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  // Filter companies based on URL route AND search query
  const getStatusFromLocation = (loc: string): string | null => {
    if (loc.includes('/active-companies')) return 'blockchain_certified'; // Active = Blockchain Certified
    if (loc.includes('/inactive-companies')) return 'inactive';
    if (loc.includes('/blocked-companies')) return 'blocked';
    return null; // Show all companies for general company management
  };

  const statusFilter = getStatusFromLocation(location);
  
  const filteredCompanies = companies.filter((company: any) => {
    // First filter by status based on URL
    if (statusFilter && company.status !== statusFilter) {
      return false;
    }
    
    // Then filter by search query
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      company.companyName?.toLowerCase().includes(query) ||
      company.partitaIva?.toLowerCase().includes(query) ||
      company.representativeFirstName?.toLowerCase().includes(query) ||
      company.representativeLastName?.toLowerCase().includes(query) ||
      `${company.representativeFirstName} ${company.representativeLastName}`.toLowerCase().includes(query) ||
      company.province?.toLowerCase().includes(query) ||
      company.region?.toLowerCase().includes(query) ||
      company.businessSector?.toLowerCase().includes(query)
    );
  });

  // Pagination Logic
  const totalItems = filteredCompanies.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedCompanies = filteredCompanies.slice(startIndex, endIndex);

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Companies Management View  
  const renderCompaniesView = () => (
    <div className="p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-2xl">
            <Building2 className="w-8 h-8 mr-3 text-emerald-600" />
            {statusFilter === 'blocked' ? 'Blocked Companies' : 
             statusFilter === 'blockchain_certified' ? 'Active Companies' : 
             statusFilter === 'inactive' ? 'Inactive Companies' : 
             t('companyManagement')}
            <Badge className="ml-4 bg-emerald-100 text-emerald-800">
              {totalItems} {statusFilter === 'blockchain_certified' ? 'active companies' : statusFilter ? `${statusFilter} companies` : t('ofCompanies', { count: String(companies.length) })}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Intelligente Suchfunktion */}
          <div className="mb-6 bg-gradient-to-r from-emerald-50 to-blue-50 p-4 rounded-lg border border-emerald-200">
            <div className="flex items-center mb-3">
              <Search className="w-5 h-5 text-emerald-600 mr-2" />
              <h3 className="font-semibold text-emerald-900">{t('intelligentCompanySearch')}</h3>
            </div>
            <div className="relative">
              <Input
                placeholder={t('searchCompanyPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-3 text-lg border-2 border-emerald-300 focus:border-emerald-500"
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-emerald-500" />
            </div>
            {searchQuery && (
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-emerald-700">
                  🔍 {totalItems} {t('resultsFor')} "{searchQuery}"
                </span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setSearchQuery('')}
                  className="text-emerald-600 hover:text-emerald-800"
                >
                  ✕ {t('clear')}
                </Button>
              </div>
            )}
          </div>

          {/* Pagination Controls Top */}
          <div className="flex items-center justify-between mb-6 bg-slate-50 p-4 rounded-lg border">
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-slate-700">{t('show')}</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-slate-300 rounded-md px-3 py-1 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span className="text-sm text-slate-700">
                {t('ofCompanies', { count: String(totalItems) })}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-slate-700">
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex space-x-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                >
                  ←
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                >
                  →
                </Button>
              </div>
            </div>
          </div>

          {/* Table View - Professional Admin Interface */}
          {filteredCompanies.length === 0 ? (
            <div className="border border-slate-200 rounded-lg p-8 text-center">
              <Building2 className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">
                {statusFilter === 'blocked' ? 'No Blocked Companies' : 
                 statusFilter === 'blockchain_certified' ? 'No Active Companies' : 
                 statusFilter === 'inactive' ? 'No Inactive Companies' : 
                 'No Companies Found'}
              </h3>
              <p className="text-slate-500">
                {statusFilter === 'blocked' ? 'There are currently no blocked companies in the system.' : 
                 statusFilter === 'blockchain_certified' ? 'There are currently no active companies in the system.' : 
                 statusFilter === 'inactive' ? 'There are currently no inactive companies in the system.' : 
                 searchQuery ? `No companies match your search for "${searchQuery}".` : 'No companies have been registered yet.'}
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-100 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-3 px-4 font-semibold text-slate-900 text-sm">{t('company')}</th>
                    <th className="text-left py-3 px-4 font-semibold text-slate-900 text-sm">P.IVA</th>
                    <th className="text-left py-3 px-4 font-semibold text-slate-900 text-sm">{t('representative')}</th>
                    <th className="text-left py-3 px-4 font-semibold text-slate-900 text-sm">{t('region')}</th>
                    <th className="text-left py-3 px-4 font-semibold text-slate-900 text-sm">{t('status')}</th>
                    <th className="text-right py-3 px-4 font-semibold text-slate-900 text-sm">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedCompanies.map((company: any, index: number) => (
                  <tr 
                    key={company.id} 
                    className={`border-b border-slate-100 hover:bg-slate-50 transition-colors ${
                      index % 2 === 0 ? 'bg-white' : 'bg-slate-25'
                    }`}
                  >
                    <td className="py-4 px-4">
                      <div>
                        <div className="font-semibold text-slate-900">{company.companyName}</div>
                        <div className="text-sm text-slate-600">{company.businessSector}</div>
                      </div>
                    </td>
                    <td className="py-4 px-4 font-mono text-sm text-slate-800">
                      {company.partitaIva}
                    </td>
                    <td className="py-4 px-4 text-slate-800">
                      {company.representativeFirstName} {company.representativeLastName}
                    </td>
                    <td className="py-4 px-4 text-slate-800 text-sm">
                      {company.province || company.region || 'N/A'}
                    </td>
                    <td className="py-4 px-4">
                      <Badge 
                        className={company.status === 'blockchain_certified' ? 'bg-green-100 text-green-800' : 
                                 company.status === 'pending' ? 'bg-orange-100 text-orange-800' : 
                                 company.status === 'inactive' ? 'bg-gray-100 text-gray-800' : 
                                 'bg-red-100 text-red-800'}
                      >
                        {company.status === 'blockchain_certified' ? t('active').toUpperCase() : 
                         company.status === 'pending' ? t('pending').toUpperCase() : 
                         company.status === 'inactive' ? t('inactive').toUpperCase() : 
                         t('blocked').toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => {
                            // SCHNELLE NAVIGATION + KORREKTE HISTORY für Zurück-Button
                            setLocation(`/companies/${company.id}?from=admin-companies`);
                          }}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          {t('details')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls Bottom */}
          {filteredCompanies.length > 0 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200">
            <div className="text-sm text-slate-600">
              {t('showingXtoYofZ', { start: (startIndex + 1).toString(), end: Math.min(endIndex, totalItems).toString(), total: totalItems.toString() })}
            </div>
            <div className="flex items-center space-x-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <Button
                  key={page}
                  variant={currentPage === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentPage(page)}
                  className={currentPage === page ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                >
                  {page}
                </Button>
              ))}
            </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  // Employee filtering logic
  const filteredEmployees = employees.filter((employee: any) => {
    if (!employeeSearchTerm) return true;
    
    const searchLower = employeeSearchTerm.toLowerCase();
    const fullName = `${employee.firstName || ''} ${employee.lastName || ''}`.toLowerCase();
    
    switch (employeeSearchFilter) {
      case 'name':
        return fullName.includes(searchLower) || employee.email?.toLowerCase().includes(searchLower);
      case 'alphag8':
        return employee.alphag8IdKey?.toLowerCase().includes(searchLower);
      case 'codice':
        return employee.codiceFiscale?.toLowerCase().includes(searchLower);
      case 'region':
        return employee.region?.toLowerCase().includes(searchLower);
      case 'all':
      default:
        return fullName.includes(searchLower) ||
               employee.email?.toLowerCase().includes(searchLower) ||
               employee.alphag8IdKey?.toLowerCase().includes(searchLower) ||
               employee.codiceFiscale?.toLowerCase().includes(searchLower) ||
               employee.region?.toLowerCase().includes(searchLower);
    }
  });

  // Employees Management View - Modern Design in Blue
  const renderEmployeesView = () => (
    <div className="p-6">
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-l-blue-500">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center text-2xl">
              <Users className="w-8 h-8 mr-3 text-blue-600" />
              Team Management
              <Badge className="ml-4 bg-blue-100 text-blue-800">
                {filteredEmployees.length} Accounts
              </Badge>
            </CardTitle>
            <Button 
              onClick={() => setShowEmployeeInvitationModal(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              {t('inviteNewTeamMember')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Search Field */}
          <div className="mb-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-banking-secondary h-4 w-4" />
                  <Input
                    placeholder="Cerca dipendenti per nome, Digital Fingerprint, codice fiscale o regione..."
                    value={employeeSearchTerm}
                    onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                    className="pl-10 pr-10"
                  />
                  {employeeSearchTerm && (
                    <button
                      onClick={() => setEmployeeSearchTerm('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-banking-secondary hover:text-banking-text"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              <select
                value={employeeSearchFilter}
                onChange={(e) => setEmployeeSearchFilter(e.target.value as any)}
                className="px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
              >
                <option value="all">Tutti i campi</option>
                <option value="name">Nome</option>
                <option value="alphag8">Digital Fingerprint</option>
                <option value="codice">Codice Fiscale</option>
                <option value="region">Regione</option>
              </select>
            </div>
            
            {employeeSearchTerm && (
              <div className="mt-3 text-sm text-banking-secondary">
                <strong>Risultati:</strong> {filteredEmployees.length} account attivi trovati
                {employeeSearchFilter !== 'all' && (
                  <span className="ml-2">
                    (filtro: {employeeSearchFilter === 'name' ? 'Nome' : employeeSearchFilter === 'alphag8' ? 'Digital Fingerprint' : 
                     employeeSearchFilter === 'codice' ? 'Codice Fiscale' : 'Regione'})
                  </span>
                )}
              </div>
            )}
          </div>

          {filteredEmployees.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {employeeSearchTerm ? 'Nessun account trovato con i criteri di ricerca' : 'Nessun account employee'}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredEmployees.map((employee: any) => (
                <div
                  key={employee.id}
                  role="button"
                  tabIndex={0}
                  className="w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-blue-400 cursor-pointer transition-all p-4"
                  onClick={() => setLocation(`/my-companies?employeeId=${employee.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setLocation(`/my-companies?employeeId=${employee.id}`);
                    }
                  }}
                  data-testid={`row-employee-${employee.id}`}
                >
                  {/* Row 1: Name, Email, Phone, Codice Fiscale, Role Badge */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[250px]">
                        <div className="w-2 h-2 rounded-full bg-blue-500 mr-3"></div>
                        <div>
                          <p className="text-base font-semibold text-banking-text">{employee.firstName} {employee.lastName}</p>
                          <p className="text-xs text-banking-secondary">{employee.email}</p>
                        </div>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        Tel: {employee.phoneNumber || 'N/A'}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        {employee.codiceFiscale || 'N/A'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className="bg-blue-100 text-blue-800 text-xs">
                        {getRoleLabel(employee.role)}
                      </Badge>
                      {/* Monitor and Suspend Buttons - prevent propagation to avoid triggering card click */}
                      <div className="flex space-x-2" onClick={(e) => e.stopPropagation()}>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleShowEmployeeDetails(employee)}
                          className="text-xs"
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Monitor
                        </Button>
                        <Button 
                          size="sm" 
                          variant="destructive"
                          onClick={() => handleSuspendEmployee(employee.id)}
                          className="text-xs"
                        >
                          <Ban className="w-3 h-3 mr-1" />
                          Sospendi
                        </Button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Row 2: Digital Fingerprint, Region, Last Access */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-6">
                      <div className="flex items-center">
                        <Shield className="h-4 w-4 text-blue-600 mr-2" />
                        <span className="text-xs font-semibold text-blue-800 mr-2">Digital Fingerprint:</span>
                        <span className="text-sm font-mono bg-blue-600 text-white px-3 py-1 rounded">
                          {employee.alphag8IdKey || 'N/A'}
                        </span>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Regione:</span> {employee.region || 'N/A'}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Registrazione:</span> {new Date(employee.createdAt).toLocaleDateString('it-IT')}
                      </div>
                    </div>
                    <div className="text-sm text-banking-secondary">
                      Ultimo accesso: {employee.lastLoginAt ? new Date(employee.lastLoginAt).toLocaleDateString('it-IT') : 'Mai'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  // Determine if a project is ready for payment confirmation
  const isProjectReady = (project: any) => {
    // Receipt upload is no longer required - FAGRI Digital is the payment receiver
    // Only check if all required contracts are signed
    const hasUnsignedContracts = project.missingContracts && project.missingContracts.length > 0;
    const hasBlockingIssues = project.blockers && project.blockers.length > 0;
    
    return !hasUnsignedContracts && !hasBlockingIssues;
  };

  // Pending Confirmations View - Split into Ready vs Action Required sections
  const renderPendingConfirmationsView = () => {
    // Filter projects based on search
    const filteredProjects = pendingProjects.filter((project: any) => {
      const query = pendingSearchQuery.toLowerCase();
      return (
        project.companyName?.toLowerCase().includes(query) ||
        project.partitaIva?.toLowerCase().includes(query) ||
        project.projectId?.toLowerCase().includes(query)
      );
    });
    
    // Split projects into ready vs blocked
    const readyProjects = filteredProjects.filter(project => isProjectReady(project));
    const blockedProjects = filteredProjects.filter(project => !isProjectReady(project));
    
    // Pagination logic - applied to combined results
    const allProjects = [...readyProjects, ...blockedProjects];
    const totalItems = allProjects.length;
    const totalPages = Math.ceil(totalItems / pendingItemsPerPage);
    const startIndex = (pendingCurrentPage - 1) * pendingItemsPerPage;
    const endIndex = startIndex + pendingItemsPerPage;
    const paginatedProjects = allProjects.slice(startIndex, endIndex);
    
    // Split paginated projects back into ready vs blocked for display
    const paginatedReadyProjects = paginatedProjects.filter(project => isProjectReady(project));
    const paginatedBlockedProjects = paginatedProjects.filter(project => !isProjectReady(project));
    
    return (
      <div className="p-6 space-y-6">
        {/* Header Section */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">{t('pendingPaymentConfirmations')}</h1>
          <p className="text-slate-600">
            {totalItems === 0 ? t('allProjectsConfirmed') : 
             `${readyProjects.length} ${t('readyToConfirm').toLowerCase()}, ${blockedProjects.length} ${t('actionRequired').toLowerCase()}`}
          </p>
        </div>

        {pendingLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-600 mx-auto"></div>
            <p className="text-slate-600 mt-4">{t('loadingPendingPayments')}</p>
          </div>
        ) : totalItems === 0 && pendingSearchQuery === '' ? (
          <div className="text-center py-12">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-900 mb-2">{t('noPendingPayments')}</h3>
            <p className="text-slate-600">{t('allProjectsConfirmed')}</p>
          </div>
        ) : (
          <>
            {/* Search Box */}
            <div className="mb-6 bg-gradient-to-r from-orange-50 to-amber-50 p-4 rounded-lg border border-orange-200">
              <div className="flex items-center mb-3">
                <Search className="w-5 h-5 text-orange-600 mr-2" />
                <h3 className="font-semibold text-orange-900">{t('intelligentProjectSearch')}</h3>
              </div>
              <div className="relative">
                <Input
                  placeholder={t('searchCompanyVatProject')}
                  value={pendingSearchQuery}
                  onChange={(e) => {
                    setPendingSearchQuery(e.target.value);
                    setPendingCurrentPage(1);
                  }}
                  className="pl-10 pr-4 py-3 text-lg border-2 border-orange-300 focus:border-orange-500"
                />
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-orange-500" />
              </div>
              {pendingSearchQuery && (
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-orange-700">
                    🔍 {totalItems} {t('resultsFor')} "{pendingSearchQuery}"
                  </span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => {
                      setPendingSearchQuery('');
                      setPendingCurrentPage(1);
                    }}
                    className="text-orange-600 hover:text-orange-800"
                  >
                    ✕ {t('clear')}
                  </Button>
                </div>
              )}
            </div>

            {/* READY TO CONFIRM SECTION */}
            <Card className="border-emerald-200 bg-emerald-50">
              <CardHeader>
                <CardTitle className="text-emerald-800 flex items-center text-xl">
                  <CheckCircle className="w-6 h-6 mr-3" />
                  {t('readyToConfirm')}
                  <Badge className="ml-4 bg-emerald-200 text-emerald-800">
                    {readyProjects.length} {currentLanguage === 'it' ? 'progetti' : 'projects'}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {paginatedReadyProjects.length === 0 && paginatedBlockedProjects.length === 0 && readyProjects.length === 0 ? (
                  <div className="text-center py-8">
                    <Clock className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                    <h3 className="font-semibold text-emerald-700 mb-1">{t('noProjectsReadyConfirmation')}</h3>
                    <p className="text-emerald-600 text-sm">{t('allProjectsBlockedMessage')}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {paginatedReadyProjects.map((project: any, index: number) => (
                      <div key={`ready-${project.projectType}-${project.projectId || project.projectUuid || index}`} 
                           className="bg-white rounded-lg border border-emerald-200 p-4 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-4 mb-2">
                              <h3 className="font-semibold text-slate-900">{project.companyName}</h3>
                              <span className="text-sm font-mono text-slate-600">{project.partitaIva}</span>
                            </div>
                            <div className="flex items-center space-x-4 text-sm text-slate-600">
                              <span>{project.projectName} ({project.projectId})</span>
                              <Badge className="bg-green-100 text-green-800">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                {t('contractsSigned')}
                              </Badge>
                              <span className="font-medium">€ {project.amount?.toLocaleString('en-US') || 'TBD'}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              onClick={() => handleConfirmPayment(project.projectId, project.projectType)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <CheckCircle className="w-4 h-4 mr-2" />
                              {t('confirmPayment')}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => {
                                const url = `/companies/${project.companyId}`;
                                window.history.pushState({}, '', url);
                                window.dispatchEvent(new PopStateEvent('popstate'));
                              }}
                              title={currentLanguage === 'it' ? 'Verifica dettagli azienda' : 'Verify company details'}
                            >
                              <Building2 className="w-4 h-4 mr-1" />
                              {t('firma')}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => {
                                const url = project.projectType === 'renewable' 
                                  ? `/renewable-energy-projects/${project.projectUuid}`
                                  : `/carbon-farming-projects/${project.projectUuid}`;
                                window.history.pushState({}, '', url);
                                window.dispatchEvent(new PopStateEvent('popstate'));
                              }}
                              title={currentLanguage === 'it' ? 'Vedi dettagli progetto' : 'View project details'}
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              {t('projekt')}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* ACTION REQUIRED SECTION - Only show if there are blocked projects */}
            {blockedProjects.length > 0 && (
              <Card className="border-orange-200 bg-orange-50">
                <CardHeader>
                  <CardTitle className="text-orange-800 flex items-center text-xl">
                    <AlertTriangle className="w-6 h-6 mr-3" />
                    {t('actionRequired')}
                    <Badge className="ml-4 bg-orange-200 text-orange-800">
                      {blockedProjects.length} {currentLanguage === 'it' ? 'progetti' : 'projects'}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                {paginatedBlockedProjects.length === 0 && paginatedReadyProjects.length === 0 && blockedProjects.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 text-orange-400 mx-auto mb-3" />
                    <h3 className="font-semibold text-orange-700 mb-1">{t('noBlockedProjects')}</h3>
                    <p className="text-orange-600 text-sm">{t('allProjectsReadyForPayment')}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {paginatedBlockedProjects.map((project: any, index: number) => {
                      // Determine blocking reasons (receipt no longer required)
                      const missingContracts = project.missingContracts || [];
                      const hasContractIssues = missingContracts.length > 0;
                      
                      return (
                        <div key={`blocked-${project.projectType}-${project.projectId || project.projectUuid || index}`} 
                             className="bg-white rounded-lg border border-orange-200 p-4 hover:shadow-md transition-all">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-4 mb-2">
                                <h3 className="font-semibold text-slate-900">{project.companyName}</h3>
                                <span className="text-sm font-mono text-slate-600">{project.partitaIva}</span>
                              </div>
                              <div className="flex items-center space-x-4 text-sm text-slate-600 mb-3">
                                <span>{project.projectName} ({project.projectId})</span>
                                <span className="font-medium">€ {project.amount?.toLocaleString('en-US') || 'TBD'}</span>
                              </div>
                              
                              {/* Show specific blocking issues */}
                              <div className="space-y-2">
                                {hasContractIssues && (
                                  <div className="flex items-center text-orange-700 text-sm">
                                    <FileText className="w-4 h-4 mr-2" />
                                    {currentLanguage === 'it' 
                                      ? `${missingContracts.length} contratti devono essere firmati: ${missingContracts.join(', ')}`
                                      : `${missingContracts.length} contracts must be signed: ${missingContracts.join(', ')}`
                                    }
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => {
                                  const url = `/companies/${project.companyId}`;
                                  window.history.pushState({}, '', url);
                                  window.dispatchEvent(new PopStateEvent('popstate'));
                                }}
                                title={currentLanguage === 'it' ? 'Verifica dettagli azienda' : 'Verify company details'}
                              >
                                <Building2 className="w-4 h-4 mr-1" />
                                {t('firma')}
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => {
                                  const url = project.projectType === 'renewable' 
                                    ? `/renewable-energy-projects/${project.projectUuid}`
                                    : `/carbon-farming-projects/${project.projectUuid}`;
                                  window.history.pushState({}, '', url);
                                  window.dispatchEvent(new PopStateEvent('popstate'));
                                }}
                                title={currentLanguage === 'it' ? 'Vedi dettagli progetto' : 'View project details'}
                              >
                                <Eye className="w-4 h-4 mr-1" />
                                {t('projekt')}
                              </Button>
                              {hasContractIssues ? (
                                <div className="relative group">
                                  <Button
                                    size="sm"
                                    disabled
                                    className="bg-gray-300 text-gray-500 cursor-not-allowed"
                                    title={currentLanguage === 'it' 
                                      ? `Pagamento bloccato - ${missingContracts.length} contratti devono essere firmati`
                                      : `Payment blocked - ${missingContracts.length} contracts must be signed`
                                    }
                                  >
                                    <Ban className="w-4 h-4 mr-2" />
                                    {t('confirmPayment')}
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => handleConfirmPayment(project.projectId, project.projectType)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                  <CheckCircle className="w-4 h-4 mr-2" />
                                  {t('confirmPayment')}
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
              </Card>
            )}

            {/* Pagination Controls */}
            {totalItems > 0 && totalPages > 1 && (
              <div className="flex items-center justify-between bg-white p-4 border border-slate-200 rounded-lg">
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-slate-600">
                    Showing {startIndex + 1} to {Math.min(endIndex, totalItems)} of {totalItems} {currentLanguage === 'it' ? 'progetti' : 'projects'}
                  </span>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPendingCurrentPage(Math.max(1, pendingCurrentPage - 1))}
                    disabled={pendingCurrentPage === 1}
                  >
                    {t('previous')}
                  </Button>
                  
                  <span className="text-sm text-slate-600">
                    {t('pageXofY').replace('{current}', pendingCurrentPage.toString()).replace('{total}', totalPages.toString())}
                  </span>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPendingCurrentPage(Math.min(totalPages, pendingCurrentPage + 1))}
                    disabled={pendingCurrentPage === totalPages}
                  >
                    {t('next')}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  // Render different views based on currentView state
  const renderView = () => {
    switch (currentView) {
      case 'companies':
        return renderCompaniesView();
      case 'employees':
        return renderEmployeesView();
      case 'pending':
        return renderPendingConfirmationsView();
      default:
        return renderDashboardView();
    }
  };

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-white">
        {/* Admin Header */}
        <div className="bg-white border-b border-slate-200 px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-emerald-600" />
                {t('adminDashboard')}
                {currentView !== 'dashboard' && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleBackToDashboard}
                    className="ml-4"
                  >
                    ← {t('backToDashboard')}
                  </Button>
                )}
              </h1>
              <p className="text-slate-600 mt-2">
                {currentView === 'companies' && t('companyManagement')}
                {currentView === 'employees' && t('employeeManagement')}
                {currentView === 'pending' && t('pendingPaymentConfirmations')}
                {currentView === 'dashboard' && t('adminDashboardSubtitle')}
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <Badge className="bg-emerald-100 text-emerald-800 px-3 py-1">
                <Shield className="w-4 h-4 mr-1" />
                Administrator
              </Badge>
              <Badge className="bg-blue-100 text-blue-800 px-3 py-1">
                FAGRI-DF-ADMIN
              </Badge>
            </div>
          </div>
        </div>

        {/* Render the appropriate view */}
        {renderView()}

        {/* Company Details Modal */}
        <Dialog open={showCompanyDetails} onOpenChange={setShowCompanyDetails}>
          <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center text-xl font-semibold text-banking-text">
                <Building2 className="mr-2 h-5 w-5 text-emerald-600" />
                {t('companyDetails')}
              </DialogTitle>
              <DialogDescription>
                {t('completeCompanyInformation')}
              </DialogDescription>
            </DialogHeader>

            {selectedCompany && (
              <div className="space-y-6">
                {/* Company Header */}
                <div className="border-l-4 border-emerald-500 pl-4 bg-emerald-50 p-4 rounded-r-lg">
                  <h2 className="text-2xl font-bold text-emerald-900">{selectedCompany.companyName}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                    <div>
                      <p className="text-sm text-emerald-700 font-medium">{t('partitaIva')}</p>
                      <p className="text-lg font-mono text-emerald-900">{selectedCompany.partitaIva}</p>
                    </div>
                    <div>
                      <p className="text-sm text-emerald-700 font-medium">{t('codiceFiscale')}</p>
                      <p className="text-lg font-mono text-emerald-900">{selectedCompany.codiceFiscale}</p>
                    </div>
                    <div>
                      <p className="text-sm text-emerald-700 font-medium">Status</p>
                      <Badge className="bg-orange-100 text-orange-800">
                        {t('pending').toUpperCase()}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm text-emerald-700 font-medium">{t('registeredOn')}</p>
                      <p className="text-emerald-900">{new Date(selectedCompany.createdAt).toLocaleDateString('it-IT')}</p>
                    </div>
                  </div>
                </div>

                {/* Representative Details */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <User className="mr-2 h-4 w-4 text-blue-600" />
                      {t('legalRepresentative')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Nome Completo</p>
                        <p className="text-slate-900 font-semibold">
                          {selectedCompany.representativeFirstName} {selectedCompany.representativeLastName}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('email')}</p>
                        <p className="text-slate-900">{selectedCompany.email}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">{t('telefono')}</p>
                        <p className="text-slate-900">{selectedCompany.phoneNumber}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">PEC</p>
                        <p className="text-slate-900">{selectedCompany.pec || 'Non fornita'}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Company Address */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <MapPin className="mr-2 h-4 w-4 text-purple-600" />
                      Sede Legale
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-purple-50 p-4 rounded-lg">
                      <p className="text-purple-900 font-medium">
                        {selectedCompany.address}, {selectedCompany.city} ({selectedCompany.province})
                      </p>
                      <p className="text-purple-800">CAP: {selectedCompany.cap}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Company Info */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <Building className="mr-2 h-4 w-4 text-indigo-600" />
                      Informazioni Aziendali
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Settore</p>
                        <p className="text-slate-900">{selectedCompany.businessSector}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Anno di Fondazione</p>
                        <p className="text-slate-900">{selectedCompany.foundingYear}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Numero Dipendenti</p>
                        <p className="text-slate-900">{selectedCompany.employeeCount}</p>
                      </div>
                      <div>
                        <p className="text-sm text-slate-600 font-medium">Fatturato Annuo</p>
                        <p className="text-slate-900">€ {selectedCompany.annualRevenue?.toLocaleString('it-IT') || 'Non specificato'}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Admin Actions */}
                <div className="flex justify-between items-center pt-4 border-t">
                  <div className="flex space-x-3">
                    <Button variant="outline">
                      <FileText className="w-4 h-4 mr-2" />
                      Visualizza Certificati
                    </Button>
                  </div>
                  <Button variant="outline" onClick={() => setShowCompanyDetails(false)}>
                    Chiudi
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Employee Details Modal */}
        <Dialog open={showEmployeeDetails} onOpenChange={setShowEmployeeDetails}>
          <DialogContent className="sm:max-w-[900px] max-h-[95vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center text-xl font-semibold text-banking-text">
                <Shield className="mr-2 h-5 w-5 text-blue-600" />
                {t('employeeDetails')}
              </DialogTitle>
              <DialogDescription>
                {t('employeeInformationAndActivity')}
              </DialogDescription>
            </DialogHeader>

            {selectedEmployee && (
              <div className="space-y-6">
                {/* Employee Header */}
                <div className="border-l-4 border-blue-500 pl-4 bg-blue-50 p-4 rounded-r-lg">
                  <h2 className="text-2xl font-bold text-blue-900">
                    {selectedEmployee.firstName} {selectedEmployee.lastName}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                    <div>
                      <p className="text-sm text-blue-700 font-medium">{t('email')}</p>
                      <p className="text-blue-900">{selectedEmployee.email}</p>
                    </div>
                    <div>
                      <p className="text-sm text-blue-700 font-medium">{t('role')}</p>
                      <Badge className="bg-blue-100 text-blue-800">
                        {getRoleLabel(selectedEmployee.role)}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm text-blue-700 font-medium">{t('registrationDate')}</p>
                      <p className="text-blue-900">{formatLocalDate(selectedEmployee.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-blue-700 font-medium">{t('lastAccess')}</p>
                      <p className="text-blue-900">
                        {employeeActivities.length > 0 
                          ? formatLocalDateTime(employeeActivities[0].createdAt)
                          : t('never')
                        }
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recent Activity */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <Activity className="mr-2 h-4 w-4 text-green-600" />
                      {t('recentActivity')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {employeeActivities.length > 0 ? (
                        employeeActivities.slice(0, 3).map((activity, index) => (
                          <div key={index} className="border border-slate-200 rounded-lg p-3">
                            <div className="flex justify-between items-center">
                              <span className="text-sm text-slate-600">
                                {activity.activityDescription || activity.activityType}
                              </span>
                              <span className="text-xs text-slate-500">
                                {formatLocalDateTime(activity.createdAt)}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-4 text-slate-500">
                          {t('noRecentActivity')}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Admin Actions */}
                <div className="flex justify-between items-center pt-4 border-t">
                  <div className="flex space-x-3">
                    <Button variant="outline">
                      <Shield className="w-4 h-4 mr-2" />
                      {t('managePermissions')}
                    </Button>
                    <Button variant="outline" className="text-orange-600 border-orange-600">
                      <AlertTriangle className="w-4 h-4 mr-2" />
                      {t('suspendAccount')}
                    </Button>
                  </div>
                  <Button variant="outline" onClick={() => setShowEmployeeDetails(false)}>
                    {t('close')}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Employee Account Modal */}
        <EmployeeAccountModal 
          isOpen={showEmployeeInvitationModal} 
          onClose={() => setShowEmployeeInvitationModal(false)} 
        />

        {/* Mastermind Chat Interface */}
        <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 ${currentView === 'mastermind' ? '' : 'hidden'}`}>
          <div className="bg-white rounded-lg w-[90vw] h-[90vh] max-w-4xl relative flex flex-col">
            <div className="absolute top-4 right-4 z-10">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentView('dashboard')}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕ {t('close')}
              </Button>
            </div>
            <div className="p-6 flex-1 overflow-hidden">
              <MastermindChat className="h-full flex flex-col" />
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

