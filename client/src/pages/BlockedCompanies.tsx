import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Shield, Search, Filter, Calendar, MapPin, Phone, Mail, FileText, Activity, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useDebounce } from '@/hooks/useDebounce';
import { useLanguage } from '@/contexts/LanguageContext';
import { Layout } from '@/components/Layout';

export default function BlockedCompanies() {
  const { t, currentLanguage } = useLanguage();
  const [searchQuery, setSearchQuery] = React.useState('');
  const [currentPage, setCurrentPage] = React.useState(1);
  const itemsPerPage = 10;
  
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Fetch blocked companies
  const { data, isLoading, error } = useQuery({
    queryKey: ['/api/companies-blocked', currentPage, debouncedSearchQuery],
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: itemsPerPage.toString(),
        offset: ((currentPage - 1) * itemsPerPage).toString(),
        ...(debouncedSearchQuery && { search: debouncedSearchQuery })
      });
      
      const response = await fetch(`/api/companies-blocked?${params}`);
      if (!response.ok) throw new Error('Failed to fetch blocked companies');
      return response.json();
    },
  });

  const companies = data?.companies || [];
  const totalCompanies = data?.total || 0;
  const totalPages = Math.ceil(totalCompanies / itemsPerPage);

  // Reset to first page when search changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearchQuery]);

  const getStatusBadgeColor = () => {
    return 'bg-red-100 text-red-800 border-red-200';
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500 mx-auto"></div>
            <p className="mt-4 text-slate-600">{currentLanguage === 'it' ? 'Caricamento aziende bloccate...' : 'Loading blocked companies...'}</p>
          </div>
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="text-center py-12">
          <div className="text-red-500 mb-4">⚠️ {currentLanguage === 'it' ? 'Errore nel caricamento aziende bloccate' : 'Error loading blocked companies'}</div>
          <Button onClick={() => window.location.reload()}>{currentLanguage === 'it' ? 'Riprova' : 'Retry'}</Button>
        </div>
      </Layout>
    );
  }

  const filteredCompanies = companies;
  const paginatedCompanies = filteredCompanies;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white border border-slate-200 shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-rose-600 rounded-xl flex items-center justify-center">
                  <Shield className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">{t('blockedCompanies')}</h1>
                  <p className="text-sm text-slate-500">
                    {currentLanguage === 'it' ? 'Aziende bloccate per pagamenti in ritardo (>30 giorni)' : 'Companies blocked due to overdue payments (>30 days)'}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Badge className="bg-red-100 text-red-800 border-red-200">
                  {totalCompanies} {currentLanguage === 'it' ? 'Bloccate' : 'Blocked'}
                </Badge>
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="px-6 py-4">
            <div className="flex items-center space-x-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder={t('searchCompanyPlaceholder')}
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button variant="outline" size="sm">
                <Filter className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Filtra' : 'Filter'}
              </Button>
            </div>
          </div>
        </div>

        {/* Search Results Info */}
        {searchQuery && (
          <div className="bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
            {totalCompanies > 0 
              ? t('companiesFoundFor', { count: totalCompanies, query: searchQuery })
              : currentLanguage === 'it' ? `Nessuna azienda bloccata trovata per "${searchQuery}"` : `No blocked companies found for "${searchQuery}"`
            }
          </div>
        )}

        {/* Companies List */}
        {(!searchQuery || filteredCompanies.length > 0) && (
          <div className="space-y-4">
            {paginatedCompanies.map((company: any, index: number) => (
              <div key={company.id} className="bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 relative overflow-hidden group">
                {/* Company Entry Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white relative z-10">
                  {/* Red Accent Bar for Blocked */}
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-red-400 to-rose-600 group-hover:w-2 transition-all duration-300"></div>
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br from-red-500 to-rose-600">
                      <Shield className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-lg font-medium text-slate-900">{company.companyName}</h3>
                      <p className="text-sm text-slate-500">P.IVA: {company.partitaIva}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Badge className={`text-xs px-3 py-1 rounded-full font-medium ${getStatusBadgeColor()}`}>
                      <div className="flex items-center space-x-1">
                        <XCircle className="w-3 h-3 text-red-600" />
                        <span className="font-bold text-red-700">{currentLanguage === 'it' ? 'BLOCCATA' : 'BLOCKED'}</span>
                      </div>
                    </Badge>
                  </div>
                </div>

                {/* Two-Row Banking Layout - Clickable Area */}
                <div 
                  className="p-6 hover:bg-slate-50/50 transition-colors relative z-10 cursor-pointer" 
                  onClick={() => {
                    window.history.pushState({}, '', `/companies/${company.id}`);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }}
                >
                  {/* Row 1: Primary Company Information */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-3">
                    <div className="flex items-start space-x-3">
                      <MapPin className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {company.street} {company.streetNumber}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {company.postalCode} {company.city} ({company.province})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <Phone className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {company.companyPhone}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {currentLanguage === 'it' ? 'Contatto Principale' : 'Primary Contact'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <Mail className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {company.companyEmail}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {currentLanguage === 'it' ? 'Email Aziendale' : 'Company Email'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Representative and Action Items */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
                    <div className="flex items-start space-x-3">
                      <FileText className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {company.representativeFirstName} {company.representativeLastName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {currentLanguage === 'it' ? 'Rappresentante Legale' : 'Legal Representative'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <Activity className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {company.legalForm}
                        </p>
                        <p className="text-xs text-slate-500">
                          {currentLanguage === 'it' ? 'Tipo Società' : 'Company Type'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          // Handle unblock action
                        }}
                        className="text-xs border-red-300 text-red-700 hover:bg-red-50"
                      >
                        {currentLanguage === 'it' ? 'Risolvi' : 'Resolve'}
                      </Button>
                      <Button
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          // Handle delete action
                        }}
                        className="text-xs border-red-400 text-red-800 hover:bg-red-100"
                      >
                        {currentLanguage === 'it' ? 'Elimina' : 'Delete'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {totalCompanies === 0 && !searchQuery && (
          <div className="text-center py-12">
            <Shield className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900 mb-2">{currentLanguage === 'it' ? 'Nessuna Azienda Bloccata' : 'No Blocked Companies'}</h3>
            <p className="text-slate-500">{currentLanguage === 'it' ? 'Tutte le aziende sono in regola. Ottimo lavoro!' : 'All companies are in good standing. Great job!'}</p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between bg-white border border-slate-200 px-4 py-3 sm:px-6">
            <div className="flex justify-between items-center w-full">
              <p className="text-sm text-slate-700">
                {currentLanguage === 'it' 
                  ? `Mostrando ${((currentPage - 1) * itemsPerPage) + 1} - ${Math.min(currentPage * itemsPerPage, totalCompanies)} di ${totalCompanies} aziende bloccate`
                  : `Showing ${((currentPage - 1) * itemsPerPage) + 1} to ${Math.min(currentPage * itemsPerPage, totalCompanies)} of ${totalCompanies} blocked companies`
                }
              </p>
              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                >
                  {currentLanguage === 'it' ? 'Precedente' : 'Previous'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                >
                  {currentLanguage === 'it' ? 'Successivo' : 'Next'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}