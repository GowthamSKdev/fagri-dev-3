import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/hooks/useLanguage';
import { Users, Building2, Plus, Search, Eye, Ban, Shield } from 'lucide-react';

type AccountVariant = 'employee' | 'customer';

interface AccountsListViewProps {
  variant: AccountVariant;
  onInviteClick?: () => void;
  onEmployeeClick?: (employee: any) => void;
  onMonitorClick?: (employee: any) => void;
  onSuspendClick?: (employeeId: string) => void;
}

// Role labels helper
const getRoleLabel = (role: string) => {
  const roleLabels: Record<string, string> = {
    admin: 'Admin',
    team_manager: 'Directors Account',
    team: 'Team Member',
    certification_director: 'Certification Director',
    certification_manager: 'Certification Manager',
    certification_inspector: 'Certification Inspector',
    company_owner: 'Company Owner',
    project_manager: 'Project Manager',
    project: 'Project'
  };
  return roleLabels[role] || role;
};

export default function AccountsListView({
  variant,
  onInviteClick,
  onEmployeeClick,
  onMonitorClick,
  onSuspendClick
}: AccountsListViewProps) {
  const { t, currentLanguage } = useLanguage();
  const [location, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFilter, setSearchFilter] = useState<'all' | 'name' | 'alphag8' | 'codice' | 'region'>('all');

  // Configuration based on variant
  const config = variant === 'employee' ? {
    title: t('employeeAccounts'),
    icon: Users,
    gradient: 'from-blue-50 to-indigo-50',
    borderColor: 'border-l-blue-500',
    accentColor: 'blue',
    showInviteButton: true,
    apiSegment: 'internal'
  } : {
    title: t('customerAccounts'),
    icon: Building2,
    gradient: 'from-emerald-50 to-green-50',
    borderColor: 'border-l-emerald-500',
    accentColor: 'emerald',
    showInviteButton: false,
    apiSegment: 'customers'
  };

  const Icon = config.icon;

  // Fetch accounts with segment filtering
  const { data: accountsData, isLoading } = useQuery<{employees: any[]}>({
    queryKey: ['/api/admin/employees', config.apiSegment],
    queryFn: async () => {
      const response = await fetch(`/api/admin/employees?segment=${config.apiSegment}`);
      if (!response.ok) throw new Error('Failed to fetch accounts');
      return response.json();
    }
  });

  const accounts = accountsData?.employees || [];

  // Search/Filter logic
  const filteredAccounts = accounts.filter(account => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm.toLowerCase();
    const fullName = `${account.firstName || ''} ${account.lastName || ''}`.toLowerCase();
    
    switch (searchFilter) {
      case 'name':
        return fullName.includes(searchLower) || account.email?.toLowerCase().includes(searchLower);
      case 'alphag8':
        return account.alphag8IdKey?.toLowerCase().includes(searchLower);
      case 'codice':
        return account.codiceFiscale?.toLowerCase().includes(searchLower);
      case 'region':
        return account.region?.toLowerCase().includes(searchLower);
      case 'all':
      default:
        return fullName.includes(searchLower) ||
               account.email?.toLowerCase().includes(searchLower) ||
               account.alphag8IdKey?.toLowerCase().includes(searchLower) ||
               account.codiceFiscale?.toLowerCase().includes(searchLower) ||
               account.region?.toLowerCase().includes(searchLower);
    }
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <Card className={`bg-gradient-to-r ${config.gradient} border-l-4 ${config.borderColor}`}>
          <CardContent className="py-12">
            <p className="text-center text-banking-secondary">Loading...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6">
      <Card className={`bg-gradient-to-r ${config.gradient} border-l-4 ${config.borderColor}`}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center text-2xl">
              <Icon className={`w-8 h-8 mr-3 text-${config.accentColor}-600`} />
              {config.title}
              <Badge className={`ml-4 bg-${config.accentColor}-100 text-${config.accentColor}-800`}>
                {filteredAccounts.length} Accounts
              </Badge>
            </CardTitle>
            {config.showInviteButton && onInviteClick && (
              <Button 
                onClick={onInviteClick}
                className={`bg-${config.accentColor}-600 hover:bg-${config.accentColor}-700`}
                data-testid="button-invite-employee"
              >
                <Plus className="w-4 h-4 mr-2" />
                {t('inviteNewTeamMember')}
              </Button>
            )}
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
                    placeholder={currentLanguage === 'it' 
                      ? "Cerca per nome, Digital Fingerprint, codice fiscale o regione..."
                      : "Search by name, Digital Fingerprint, tax code or region..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-10"
                    data-testid="input-search-accounts"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-banking-secondary hover:text-banking-text"
                      data-testid="button-clear-search"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
              <select
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value as any)}
                className="px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
                data-testid="select-search-filter"
              >
                <option value="all">Tutti i campi</option>
                <option value="name">Nome</option>
                <option value="alphag8">Digital Fingerprint</option>
                <option value="codice">Codice Fiscale</option>
                <option value="region">Regione</option>
              </select>
            </div>
            
            {searchTerm && (
              <div className="mt-3 text-sm text-banking-secondary">
                <strong>Risultati:</strong> {filteredAccounts.length} account attivi trovati
                {searchFilter !== 'all' && (
                  <span className="ml-2">
                    (filtro: {searchFilter === 'name' ? 'Nome' : searchFilter === 'alphag8' ? 'Digital Fingerprint' : 
                     searchFilter === 'codice' ? 'Codice Fiscale' : 'Regione'})
                  </span>
                )}
              </div>
            )}
          </div>

          {filteredAccounts.length === 0 ? (
            <p className="text-banking-secondary text-center py-8">
              {searchTerm 
                ? (currentLanguage === 'it' ? 'Nessun account trovato con i criteri di ricerca' : 'No accounts found matching search criteria')
                : (currentLanguage === 'it' ? 'Nessun account disponibile' : 'No accounts available')}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredAccounts.map((account: any) => (
                <div
                  key={account.id}
                  role="button"
                  tabIndex={0}
                  className={`w-full bg-white rounded-lg border border-slate-200 hover:shadow-md hover:border-${config.accentColor}-400 cursor-pointer transition-all p-4`}
                  onClick={() => {
                    if (onEmployeeClick) {
                      onEmployeeClick(account);
                    } else if (variant === 'customer') {
                      // Customer accounts: Navigate to their company details
                      if (account.companyId) {
                        setLocation(`/companies/${account.companyId}`);
                      } else {
                        console.error('Customer account missing companyId:', account);
                      }
                    } else {
                      // Employee accounts: Navigate to employee's companies list
                      setLocation(`/my-companies?employeeId=${account.id}`);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (onEmployeeClick) {
                        onEmployeeClick(account);
                      } else if (variant === 'customer') {
                        if (account.companyId) {
                          setLocation(`/companies/${account.companyId}`);
                        } else {
                          console.error('Customer account missing companyId:', account);
                        }
                      } else {
                        setLocation(`/my-companies?employeeId=${account.id}`);
                      }
                    }
                  }}
                  data-testid={`row-account-${account.id}`}
                >
                  {/* Row 1: Name, Email, Phone, Codice Fiscale, Role Badge */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center flex-1 gap-8">
                      <div className="flex items-center min-w-[250px]">
                        <div className={`w-2 h-2 rounded-full bg-${config.accentColor}-500 mr-3`}></div>
                        <div>
                          <p className="text-base font-semibold text-banking-text">{account.firstName} {account.lastName}</p>
                          <p className="text-xs text-banking-secondary">{account.email}</p>
                        </div>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        Tel: {account.phoneNumber || 'N/A'}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        {account.codiceFiscale || 'N/A'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={`bg-${config.accentColor}-100 text-${config.accentColor}-800 text-xs`}>
                        {getRoleLabel(account.role)}
                      </Badge>
                      {/* Monitor and Suspend Buttons - prevent propagation to avoid triggering card click */}
                      <div className="flex space-x-2" onClick={(e) => e.stopPropagation()}>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => onMonitorClick && onMonitorClick(account)}
                          className="text-xs"
                          data-testid={`button-monitor-${account.id}`}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Monitor
                        </Button>
                        <Button 
                          size="sm" 
                          variant="destructive"
                          onClick={() => onSuspendClick && onSuspendClick(account.id)}
                          className="text-xs"
                          data-testid={`button-suspend-${account.id}`}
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
                        <Shield className={`h-4 w-4 text-${config.accentColor}-600 mr-2`} />
                        <span className={`text-xs font-semibold text-${config.accentColor}-800 mr-2`}>Digital Fingerprint:</span>
                        <span className={`text-sm font-mono bg-${config.accentColor}-600 text-white px-3 py-1 rounded`}>
                          {account.alphag8IdKey || 'N/A'}
                        </span>
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Regione:</span> {account.region || 'N/A'}
                      </div>
                      <div className="text-sm text-banking-secondary">
                        <span className="font-medium">Registrazione:</span> {new Date(account.createdAt).toLocaleDateString('it-IT')}
                      </div>
                    </div>
                    <div className="text-sm text-banking-secondary">
                      Ultimo accesso: {account.lastLoginAt ? new Date(account.lastLoginAt).toLocaleDateString('it-IT') : 'Mai'}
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
}
