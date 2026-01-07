import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '@/components/Layout';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Building2, Shield, Calendar, Eye, Loader2, Search, X, ChevronLeft, ChevronRight, Award, Download } from 'lucide-react';
import { useLocation } from 'wouter';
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

export function BlockchainCertified() {
  const { user } = useAuth();
  const { t, currentLanguage } = useLanguage();
  const [, setLocation] = useLocation();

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

  // FETCH ONLY BLOCKCHAIN CERTIFIED COMPANIES (without paid projects)
  const { data: companiesData, isLoading, error, refetch } = useQuery({
    queryKey: ['/api/companies-completed', debouncedSearchQuery, currentPage],
    enabled: false, // PERFORMANCE: Manual fetch only - not on component mount
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: pageSize.toString(),
        offset: offset.toString(),
      });
      if (debouncedSearchQuery) {
        params.append('search', debouncedSearchQuery);
      }
      const response = await fetch(`/api/companies-blockchain-certified?${params}`);
      if (!response.ok) {
        throw new Error('Failed to fetch blockchain certified companies');
      }
      return response.json();
    },
    retry: 1,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  // PERFORMANCE: Simple lazy loading
  useEffect(() => {
    refetch();
  }, []);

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
    return (
      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 border rounded-full px-3 py-1 text-xs font-medium">
        <Shield className="w-3 h-3 mr-1" />
        {currentLanguage === 'it' ? 'Certificato Blockchain' : 'Blockchain Certified'}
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

  const handleDownloadCertificate = useCallback((companyId: string) => {
    // TODO: Implement certificate download
    console.log('Download certificate for:', companyId);
  }, []);

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-emerald-25 to-green-50 border border-emerald-200 rounded-lg shadow-sm">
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
                <div className="w-12 h-12 bg-emerald-500 rounded-lg flex items-center justify-center">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-emerald-900">
                    {currentLanguage === 'it' ? 'Certificazioni Blockchain' : 'Blockchain Certified'}
                  </h1>
                  <p className="text-emerald-700 mt-1">
                    {currentLanguage === 'it' 
                      ? 'Aziende certificate con verifica KYC completa e gestione patrimoniale validata'
                      : 'Certified companies with complete KYC verification and validated asset management'
                    }
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 px-3 py-1">
                  <Award className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'EUFD2025-001 Compliant' : 'EUFD2025-001 Compliant'}
                </Badge>
              </div>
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
                className="pl-10 pr-10 border-slate-200 focus:border-emerald-500 focus:ring-emerald-500"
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
                    ? (currentLanguage === 'it' ? '1 azienda certificata per' : '1 certified company for')
                    : (currentLanguage === 'it' 
                        ? `${filteredCompanies.length} aziende certificate per`
                        : `${filteredCompanies.length} certified companies for`)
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
              <Loader2 className="h-6 w-6 animate-spin text-emerald-500 mr-2" />
              <span className="text-slate-600">
                {currentLanguage === 'it' ? 'Caricamento aziende certificate...' : 'Loading certified companies...'}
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
              <Shield className="mx-auto h-12 w-12 text-slate-400 mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">
                {debouncedSearchQuery
                  ? (currentLanguage === 'it' ? 'Nessun risultato trovato' : 'No results found')
                  : (currentLanguage === 'it' ? 'Nessuna azienda certificata' : 'No certified companies')
                }
              </h3>
              <p className="text-slate-600 mb-6">
                {debouncedSearchQuery
                  ? (currentLanguage === 'it' 
                      ? `Nessuna azienda certificata trovata per "${debouncedSearchQuery}"`
                      : `No certified companies found for "${debouncedSearchQuery}"`)
                  : (currentLanguage === 'it' 
                      ? 'Le aziende che completano la registrazione e assessment appariranno qui'
                      : 'Companies that complete registration and assessment will appear here')
                }
              </p>
              {debouncedSearchQuery && (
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
                <div className="col-span-2">{currentLanguage === 'it' ? 'Certificazione' : 'Certification'}</div>
                <div className="col-span-2">{currentLanguage === 'it' ? 'Certificato' : 'Certified'}</div>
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
                          currentLanguage === 'it' ? 'it-IT' : 'en-GB'
                        )}
                      </div>
                    </div>
                    <div className="col-span-1">
                      <div className="flex items-center space-x-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCompanyView(company.id)}
                          className="h-8 w-8 p-0"
                          title={currentLanguage === 'it' ? 'Visualizza dettagli' : 'View details'}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownloadCertificate(company.id)}
                          className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                          title={currentLanguage === 'it' ? 'Scarica certificato KYC' : 'Download KYC certificate'}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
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

        {/* Success Message */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-6">
          <div className="flex items-center">
            <Award className="h-6 w-6 text-emerald-600 mr-3" />
            <div>
              <h3 className="text-lg font-medium text-emerald-900">
                {currentLanguage === 'it' ? 'Certificazione Blockchain Completata' : 'Blockchain Certification Completed'}
              </h3>
              <p className="text-emerald-700 mt-1">
                {currentLanguage === 'it' 
                  ? 'Queste aziende hanno completato con successo la verifica KYC e la gestione patrimoniale. Sono ora autorizzate a creare progetti di certificazione CO2 conformi agli standard EUFD2025-001.'
                  : 'These companies have successfully completed KYC verification and asset management. They are now authorized to create CO2 certification projects compliant with EUFD2025-001 standards.'
                }
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}