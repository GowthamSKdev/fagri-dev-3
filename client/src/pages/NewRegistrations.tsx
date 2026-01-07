import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '@/components/Layout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Building2, FolderOpen, Calendar, Eye, Loader2, Search, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocation } from 'wouter';
import { CompanyRegistrationModal } from '@/components/CompanyRegistrationModal';
import landscapeImage from '/agricultural_field_optimized.jpg';

// Debounce hook for search
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

export function NewRegistrations() {
  const { user } = useAuth();
  const { t, currentLanguage } = useLanguage();
  const [, setLocation] = useLocation();
  const [showCompanyModal, setShowCompanyModal] = useState(false);

  // Redirect company owners to their own dashboard
  if (user?.role === 'company_owner') {
    setLocation('/');
    return null;
  }

  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(25);
  
  // Debounce search query
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Calculate pagination
  const offset = (currentPage - 1) * pageSize;

  // FETCH ONLY NEW REGISTRATIONS (pending, registration_confirmed, inactive)
  const { data: companiesData, isLoading, error, refetch } = useQuery({
    queryKey: ['/api/companies-in-setup', debouncedSearchQuery, currentPage],
    enabled: true, // Enable automatic fetching
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: pageSize.toString(),
        offset: offset.toString(),
      });
      if (debouncedSearchQuery) {
        params.append('search', debouncedSearchQuery);
      }
      const response = await fetch(`/api/companies-in-setup?${params}`);
      if (!response.ok) {
        throw new Error('Failed to fetch new registrations');
      }
      return response.json();
    },
    retry: 1,
    staleTime: 0, // Always refetch fresh data
    gcTime: 0, // Don't cache
    refetchOnWindowFocus: true, // Refetch when window gets focus
    refetchOnMount: true, // Always refetch on mount
  });

  // PERFORMANCE: Manual trigger for first load
  useEffect(() => {
    // Only fetch when user actually visits this page
    const timer = setTimeout(() => {
      refetch();
    }, 100); // Small delay to ensure smooth navigation
    return () => clearTimeout(timer);
  }, []); // Only on first mount

  const companiesArray = companiesData?.companies || [];
  const totalCompanies = companiesData?.total || 0;
  const totalPages = Math.ceil(totalCompanies / pageSize);

  // Filter companies client-side for search
  const filteredCompanies = useMemo(() => {
    if (!debouncedSearchQuery) return companiesArray;
    
    const query = debouncedSearchQuery.toLowerCase();
    return companiesArray.filter((company: any) => 
      company.companyName?.toLowerCase().includes(query) ||
      company.partitaIva?.toLowerCase().includes(query) ||
      company.city?.toLowerCase().includes(query) ||
      company.province?.toLowerCase().includes(query) ||
      `${company.representativeFirstName} ${company.representativeLastName}`.toLowerCase().includes(query)
    );
  }, [companiesArray, debouncedSearchQuery]);

  const getStatusBadge = (status: string) => {
    const getStatusInfo = (status: string) => {
      switch (status) {
        case 'pending':
          return { 
            label: currentLanguage === 'it' ? 'In Attesa' : 'Pending',
            className: 'bg-yellow-100 text-yellow-800 border-yellow-200'
          };
        case 'registration_confirmed':
          return { 
            label: currentLanguage === 'it' ? 'Registrazione Confermata' : 'Registration Confirmed',
            className: 'bg-blue-100 text-blue-800 border-blue-200'
          };
        case 'inactive':
          return { 
            label: currentLanguage === 'it' ? 'Inattivo' : 'Inactive',
            className: 'bg-gray-100 text-gray-800 border-gray-200'
          };
        default:
          return { 
            label: status,
            className: 'bg-gray-100 text-gray-800 border-gray-200'
          };
      }
    };

    const statusInfo = getStatusInfo(status);
    return (
      <Badge className={`${statusInfo.className} border rounded-full px-3 py-1 text-xs font-medium`}>
        {statusInfo.label}
      </Badge>
    );
  };

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    setCurrentPage(1);
  }, []);

  const handleCompanyView = useCallback((companyId: string) => {
    setLocation(`/companies/${companyId}`);
  }, [setLocation]);

  const handleNextPage = useCallback(() => {
    if (currentPage < totalPages) {
      setCurrentPage(prev => prev + 1);
    }
  }, [currentPage, totalPages]);

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      setCurrentPage(prev => prev - 1);
    }
  }, [currentPage]);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-orange-50 via-orange-25 to-amber-50 border border-orange-200 rounded-lg shadow-sm">
          <div className="absolute inset-0 opacity-10">
            <img 
              src={landscapeImage} 
              alt="Background"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="relative px-6 py-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-orange-900">
                    {currentLanguage === 'it' ? 'Nuove Registrazioni' : 'New Registrations'}
                  </h1>
                  <p className="text-orange-700 mt-1">
                    {currentLanguage === 'it' 
                      ? 'Tutte le aziende in attesa del certificato blockchain KYC'
                      : 'All companies awaiting blockchain KYC certificate'
                    }
                  </p>
                </div>
              </div>
              <Button 
                onClick={() => setShowCompanyModal(true)}
                className="bg-orange-600 hover:bg-orange-700 text-white"
              >
                <Building2 className="mr-2 h-4 w-4" />
                {currentLanguage === 'it' ? 'Nuova Azienda' : 'New Company'}
              </Button>
            </div>
          </div>
        </div>

        {/* Search and filters */}
        <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
              <Input
                type="text"
                placeholder={currentLanguage === 'it' 
                  ? 'Cerca per nome azienda, P.IVA, città, provincia o rappresentante...'
                  : 'Search by company name, VAT, city, province or representative...'
                }
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10 pr-10 border-slate-200 focus:border-orange-500 focus:ring-orange-500"
              />
              {searchQuery && (
                <button
                  onClick={clearSearch}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            
            {debouncedSearchQuery && (
              <div className="flex items-center space-x-2 ml-4">
                <span className="text-sm text-slate-600">
                  {filteredCompanies.length === 1
                    ? (currentLanguage === 'it' ? '1 azienda trovata per' : '1 company found for')
                    : (currentLanguage === 'it' 
                        ? `${filteredCompanies.length} aziende trovate per`
                        : `${filteredCompanies.length} companies found for`)
                  } "{debouncedSearchQuery}"
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSearch}
                  className="text-slate-500 hover:text-slate-700"
                >
                  {currentLanguage === 'it' ? 'Cancella' : 'Clear'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Companies List */}
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-orange-500 mr-2" />
              <span className="text-slate-600">
                {currentLanguage === 'it' ? 'Caricamento nuove registrazioni...' : 'Loading new registrations...'}
              </span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <div className="text-red-500 mb-4">
                ⚠️ {currentLanguage === 'it' ? 'Errore nel caricamento' : 'Error loading companies'}
              </div>
              <Button onClick={() => refetch()}>
                {currentLanguage === 'it' ? 'Riprova' : 'Retry'}
              </Button>
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="text-center py-12">
              <Building2 className="mx-auto h-12 w-12 text-slate-400 mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">
                {debouncedSearchQuery
                  ? (currentLanguage === 'it' ? 'Nessun risultato trovato' : 'No results found')
                  : (currentLanguage === 'it' ? 'Nessuna nuova registrazione' : 'No new registrations')
                }
              </h3>
              <p className="text-slate-600 mb-6">
                {debouncedSearchQuery
                  ? (currentLanguage === 'it' 
                      ? `Nessuna azienda trovata per "${debouncedSearchQuery}"`
                      : `No companies found for "${debouncedSearchQuery}"`)
                  : (currentLanguage === 'it' 
                      ? 'Inizia registrando la tua prima azienda per creare progetti CO2'
                      : 'Start by registering your first company to create CO2 projects')
                }
              </p>
              {!debouncedSearchQuery ? (
                <Button 
                  onClick={() => setShowCompanyModal(true)}
                  className="bg-orange-600 hover:bg-orange-700 text-white"
                >
                  <Building2 className="mr-2 h-4 w-4" />
                  {currentLanguage === 'it' ? 'Registra Prima Azienda' : 'Register First Company'}
                </Button>
              ) : (
                <Button variant="outline" onClick={clearSearch}>
                  {currentLanguage === 'it' ? 'Cancella ricerca' : 'Clear search'}
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Table Header */}
              <div className="grid grid-cols-12 gap-4 p-4 bg-slate-50 border-b border-slate-200 text-sm font-medium text-slate-700">
                <div className="col-span-3">{currentLanguage === 'it' ? 'Azienda' : 'Company'}</div>
                <div className="col-span-2">{currentLanguage === 'it' ? 'Rappresentante' : 'Representative'}</div>
                <div className="col-span-2">{currentLanguage === 'it' ? 'Città/Provincia' : 'City/Province'}</div>
                <div className="col-span-2">{currentLanguage === 'it' ? 'Stato' : 'Status'}</div>
                <div className="col-span-2">{currentLanguage === 'it' ? 'Registrato' : 'Registered'}</div>
                <div className="col-span-1">{currentLanguage === 'it' ? 'Azioni' : 'Actions'}</div>
              </div>

              {/* Table Rows */}
              <div className="divide-y divide-slate-200">
                {filteredCompanies.map((company: any) => (
                  <div key={company.id} className="grid grid-cols-12 gap-4 p-4 hover:bg-slate-50 transition-colors">
                    <div className="col-span-3">
                      <div className="font-medium text-slate-900">{company.companyName}</div>
                      <div className="text-sm text-slate-500">{company.partitaIva}</div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-sm text-slate-900">
                        {company.representativeFirstName} {company.representativeLastName}
                      </div>
                    </div>
                    <div className="col-span-2">
                      <div className="text-sm text-slate-900">{company.city}</div>
                      <div className="text-sm text-slate-500">{company.province}</div>
                    </div>
                    <div className="col-span-2">
                      {getStatusBadge(company.status)}
                    </div>
                    <div className="col-span-2">
                      <div className="flex items-center text-sm text-slate-600">
                        <Calendar className="mr-1 h-3 w-3" />
                        {new Date(company.createdAt).toLocaleDateString(
                          currentLanguage === 'it' ? 'it-IT' : 'de-DE'
                        )}
                      </div>
                    </div>
                    <div className="col-span-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCompanyView(company.id)}
                        className="h-8 w-8 p-0"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="border-t border-slate-200 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-700">
                      {currentLanguage === 'it' 
                        ? `Pagina ${currentPage} di ${totalPages}`
                        : `Page ${currentPage} of ${totalPages}`
                      }
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePrevPage}
                        disabled={currentPage === 1}
                      >
                        <ChevronLeft className="h-4 w-4 mr-1" />
                        {currentLanguage === 'it' ? 'Precedente' : 'Previous'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleNextPage}
                        disabled={currentPage === totalPages}
                      >
                        {currentLanguage === 'it' ? 'Successivo' : 'Next'}
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Company Registration Modal */}
      {showCompanyModal && (
        <CompanyRegistrationModal 
          open={showCompanyModal}
          onOpenChange={setShowCompanyModal}
          onComplete={(companyId) => {
            setShowCompanyModal(false);
            refetch();
            // Navigate to company details for asset setup
            window.history.pushState({}, '', `/companies/${companyId}`);
            window.dispatchEvent(new PopStateEvent('popstate'));
          }}
        />
      )}
    </Layout>
  );
}