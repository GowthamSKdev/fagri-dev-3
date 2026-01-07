import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Activity, Download, Filter, Search, Clock, User, FileText, Shield, ArrowLeft, Home, Building, Leaf, Zap, Award, TrendingUp, Users, ChevronDown, ChevronUp, Sparkles, Target, Flame, MapPin } from "lucide-react";
import mountainLakeImg from '/mountain-lake-hero.jpg';
import { format } from "date-fns";
import { useLanguage } from "@/contexts/LanguageContext";
import { regionalData as regionalDataMock, getColorClasses } from "./RegionalGameBoard";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import * as XLSX from 'xlsx';

// Mock data for demonstration - multilingual based on current language
const getMockActivities = (currentLanguage: string) => [
  {
    id: '1',
    employeeAccountId: 'emp1',
    alphag8IdKey: 'FAGRI-DF-2025-08-A1B2C3D4',
    action: 'company_created',
    entityType: 'company',
    entityId: 'comp-123',
    description: currentLanguage === 'it' 
      ? 'Nuova azienda "Azienda Agricola Verde" registrata con standard EUFD2025-001'
      : 'New company "Azienda Agricola Verde" registered with EUFD2025-001 standard',
    metadata: { companyName: 'Azienda Agricola Verde', registrationNumber: 'IT-12345678' },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    employeeAccountId: 'emp1',
    alphag8IdKey: 'FAGRI-DF-2025-08-A1B2C3D4',
    action: 'asset_updated',
    entityType: 'asset',
    entityId: 'asset-456',
    description: currentLanguage === 'it'
      ? 'Terreno agricolo aggiornato: 25 ettari in Toscana'
      : 'Agricultural land updated: 25 hectares in Tuscany',
    metadata: { assetType: 'terreno', area: '25 ettari', location: 'Toscana' },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
  },
  {
    id: '3',
    employeeAccountId: 'emp1',
    alphag8IdKey: 'FAGRI-DF-2025-08-A1B2C3D4',
    action: 'project_certified',
    entityType: 'project',
    entityId: 'proj-789',
    description: currentLanguage === 'it'
      ? 'Certificazione CO2 completata con successo per progetto eolico'
      : 'CO2 certification successfully completed for wind farm project',
    metadata: { projectType: 'renewable_energy', co2Reduction: '1200 tons/year' },
    ipAddress: '192.168.1.100',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: '4',
    employeeAccountId: 'emp1',
    alphag8IdKey: 'FAGRI-DF-2025-08-A1B2C3D4',
    action: 'certificate_generate',
    entityType: 'certificate',
    entityId: 'cert-789',
    description: currentLanguage === 'it'
      ? 'Certificato EUFD2025-001 generato e verificato su blockchain'
      : 'EUFD2025-001 certificate generated and blockchain-verified',
    metadata: { certificateId: 'EUFD2025-001-2025-08-21-001', blockchainHash: '0xabc123...' },
    ipAddress: '85.4.35.59',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
  },
];

export default function MyActivities() {
  const { currentLanguage } = useLanguage();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [entityFilter, setEntityFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [activeTab, setActiveTab] = useState<'personal' | 'family'>('personal');
  const [expandedRegion, setExpandedRegion] = useState<string | null>(null);
  const [expandedMetric, setExpandedMetric] = useState<string | null>(null);
  const [expandedSubRegions, setExpandedSubRegions] = useState<string | null>(null);

  const handleBackToDashboard = () => {
    // Navigate back to main dashboard - the root route after login
    setLocation('/');
  };

  // Fetch real activities from the ENHANCED API
  const { data: activitiesData, isLoading, error } = useQuery({
    queryKey: ['/api/employee-activities', searchTerm, actionFilter, entityFilter, dateFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: '50',
        ...(searchTerm && { search_query: searchTerm }),
        ...(actionFilter !== 'all' && { action_filter: actionFilter }),
        ...(entityFilter !== 'all' && { entity_filter: entityFilter }),
        ...(dateFilter !== 'all' && { date_filter: dateFilter }),
        search_language: currentLanguage
      });

      const response = await fetch(`/api/employee-activities?${params}`);
      if (!response.ok) {
        throw new Error('Failed to fetch activities');
      }
      return response.json();
    },
    staleTime: 30 * 1000, // 30 seconds for real-time feel
  });

  // Translation function for activity descriptions
  function translateActivityDescription(description: string, activityType: string, language: string): string {
    if (language === 'it') {
      // Assets updated - ✅ PROPER ITALIAN CAPITALIZATION
      if (activityType === 'assets_updated' || description.includes('assets updated')) {
        const match = description.match(/Company assets updated: (\d+) land, (\d+) buildings, (\d+) vehicles \(total: (\d+)\)/);
        if (match) {
          const [, land, buildings, vehicles, total] = match;
          return `Asset aziendali aggiornati: ${land} Terreni, ${buildings} Fabbricati, ${vehicles} Veicoli (totale: ${total})`;
        }
      }
      
      // Company created - ✅ NEW TRANSLATION
      if (activityType === 'company_created' || description.includes('Company') && description.includes('successfully created')) {
        const companyMatch = description.match(/Company "(.+?)" successfully created with (\d+) assets/);
        if (companyMatch) {
          const [, companyName, assetCount] = companyMatch;
          return `Azienda "${companyName}" creata con successo con ${assetCount} asset`;
        }
      }
      
      // KYC Certificate finalized - ✅ NEW TRANSLATION  
      if (activityType === 'kyc_certificate_finalized' || description.includes('KYC Certificate finalized')) {
        const kycMatch = description.match(/KYC Certificate finalized for company (.+?) - Projects unlocked/);
        if (kycMatch) {
          const [, companyName] = kycMatch;
          return `Certificato KYC finalizzato per l'azienda ${companyName} - Progetti sbloccati`;
        }
      }
      // System test
      if (activityType === 'system_test' || description.includes('Test activity')) {
        return 'Attività di test per la verifica della pagina Le Mie Attività';
      }
      // Company created
      if (activityType === 'company_created' || description.includes('company') && description.includes('registered')) {
        return description.replace('New company', 'Nuova azienda').replace('registered', 'registrata');
      }
      // Certificate generated
      if (activityType === 'certificate_generated' || description.includes('certificate')) {
        return description.replace('Certificate generated', 'Certificato generato').replace('verified', 'verificato');
      }
      // Project certified
      if (activityType === 'project_certified' || description.includes('certification')) {
        return description.replace('certification completed', 'certificazione completata').replace('project', 'progetto');
      }
    }
    // Return original description if no translation found or language is English
    return description;
  }

  // Fetch business metrics for motivational dashboard
  const { data: businessMetricsData } = useQuery({
    queryKey: ['/api/business-metrics'],
    enabled: !!user
  });

  const businessMetrics = {
    companies: (businessMetricsData as any)?.companies || 0,
    carbonFarming: (businessMetricsData as any)?.carbonFarming || 0,
    renewableEnergy: (businessMetricsData as any)?.renewableEnergy || 0,
    co2Certificates: (businessMetricsData as any)?.co2Certificates || 0,
    totalAssetsManaged: (businessMetricsData as any)?.totalAssetsManaged || 0
  };

  // ✅ NEW: Fetch REAL regional stats from database
  const { data: regionalStatsData, isLoading: regionalStatsLoading } = useQuery({
    queryKey: ['/api/fagri-family/regional-stats'],
    enabled: !!user,
    staleTime: 60 * 1000, // Cache for 1 minute
  });

  // ✅ Transform API data to regionalData format (matching existing structure)
  const regionalData = regionalStatsData ? transformRegionalData(regionalStatsData as any[]) : regionalDataMock;

  // ✅ Helper: Transform API response to UI format
  function transformRegionalData(apiData: any[]) {
    // API gibt Array von Regionen, wir brauchen Makroregionen-Struktur
    // Wir verwenden die MOCK Struktur als Template und füllen mit echten Zahlen
    
    const regionMap: Record<string, any> = {};
    apiData.forEach((item) => {
      regionMap[item.region] = item;
    });

    // ✅ FIX: Check if we have ANY real data at all
    const hasRealData = Object.keys(regionMap).length > 0;
    if (!hasRealData) {
      // No real data available - return mock data as-is for consistency
      return regionalDataMock;
    }

    // Start with mock structure, replace with real data where available
    const result = JSON.parse(JSON.stringify(regionalDataMock)); // Deep copy
    
    // Update each macro region with real data
    Object.keys(result).forEach((macroKey) => {
      const macro = result[macroKey];
      let totalActivities = 0;
      let totalCO2 = 0;
      
      // Update each sub-region with real data
      macro.regions = macro.regions.map((region: any) => {
        const realData = regionMap[region.name];
        if (realData) {
          // ✅ FIX: API returns nested objects (carbonFarming.projects, renewableEnergy.projects, totals.totalCO2)
          const carbonFarming = Number(realData.carbonFarming?.projects) || 0;
          const renewableEnergy = Number(realData.renewableEnergy?.projects) || 0;
          const co2Value = Number(realData.totals?.totalCO2) || 0;
          
          totalActivities += (carbonFarming + renewableEnergy);
          totalCO2 += co2Value;
          
          return {
            name: region.name,
            carbonFarming,
            renewableEnergy,
            co2Savings: Math.round(co2Value), // Round for display
            contracts: 0, // Not yet tracked per region
            certificates: 0, // Not yet tracked per region
          };
        }
        // ✅ FIX: For regions without data, return zeros instead of mock data
        return {
          name: region.name,
          carbonFarming: 0,
          renewableEnergy: 0,
          co2Savings: 0,
          contracts: 0,
          certificates: 0,
        };
      });
      
      // Update macro totals with actual calculated values
      macro.totalActivities = totalActivities;
      macro.totalCO2Savings = Math.round(totalCO2); // Round for display
    });
    
    return result;
  }

  // ✅ FIX: Map activity types to entity types
  const getEntityTypeFromActivity = (activityType: string): string => {
    const type = activityType.toLowerCase();
    if (type.includes('company') || type.includes('registration')) return 'company';
    if (type.includes('project') || type.includes('renewable') || type.includes('carbon')) return 'project';
    if (type.includes('asset') || type.includes('terreni') || type.includes('vehicle')) return 'asset';
    if (type.includes('certificate') || type.includes('kyc') || type.includes('certified')) return 'certificate';
    if (type.includes('contract') || type.includes('signature')) return 'contract';
    return 'activity'; // fallback
  };

  // Use only real data from database - NO FALLBACK to mock data
  // Translate activity descriptions based on current language
  const activities = (activitiesData?.activities || []).map((activity: any) => ({
    ...activity,
    entityType: getEntityTypeFromActivity(activity.activityType || activity.action || ''), // ✅ ADD MISSING FIELD
    translatedDescription: translateActivityDescription(activity.activityDescription || activity.description, activity.activityType || activity.action, currentLanguage)
  }));

  const activityStats = {
    total: activities.length,
    today: activities.filter((a: any) => new Date(a.createdAt).toDateString() === new Date().toDateString()).length,
    thisWeek: activities.filter((a: any) => new Date(a.createdAt) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length,
    certifications: activities.filter((a: any) => (a.activityType || a.action || '').includes('certificate') || (a.activityType || a.action || '').includes('certified')).length,
  };

  // Smart action type matching - handles various activity type formats
  const matchesActionType = (activityType: string, filter: string): boolean => {
    if (filter === 'all') return true;
    const type = activityType.toLowerCase();
    
    // Smart matching for different activity types
    if (filter === 'created') {
      return type.includes('created') || type.includes('create') || type.includes('registration');
    }
    if (filter === 'updated') {
      return type.includes('updated') || type.includes('update') || type.includes('modified');
    }
    if (filter === 'certified' || filter === 'certificate') {
      return type.includes('certificate') || type.includes('certified') || type.includes('kyc') || type.includes('certification');
    }
    if (filter === 'deleted') {
      return type.includes('deleted') || type.includes('delete') || type.includes('removed');
    }
    
    // Fallback: direct substring match
    return type.includes(filter);
  };

  // Filter activities based on search and filters
  const filteredActivities = activities.filter((activity: any) => {
    const description = activity.translatedDescription || activity.activityDescription || activity.description || '';
    const action = activity.activityType || activity.action || '';
    const alphag8Id = activity.alphag8IdKey || activity.employeeId || '';
    
    const matchesSearch = searchTerm === '' || 
      description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (alphag8Id && alphag8Id.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesAction = matchesActionType(action, actionFilter);
    const matchesEntity = entityFilter === 'all' || activity.entityType === entityFilter;
    
    let matchesDate = true;
    if (dateFilter !== 'all') {
      const activityDate = new Date(activity.createdAt);
      const now = new Date();
      if (dateFilter === 'today') {
        matchesDate = activityDate.toDateString() === now.toDateString();
      } else if (dateFilter === 'week') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        matchesDate = activityDate >= weekAgo;
      } else if (dateFilter === 'month') {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        matchesDate = activityDate >= monthAgo;
      }
    }
    
    return matchesSearch && matchesAction && matchesEntity && matchesDate;
  });

  const downloadActivityReport = () => {
    const exportDate = new Date();
    const isItalian = currentLanguage === 'it';
    
    // Build activity data rows with localized headers
    const headers = isItalian 
      ? ['Data/Ora', 'ID Dipendente', 'Azione', 'Tipo Entità', 'Descrizione', 'Indirizzo IP']
      : ['Timestamp', 'Employee ID', 'Action', 'Entity Type', 'Description', 'IP Address'];
    
    const dataRows = filteredActivities.map((activity: any) => [
      format(new Date(activity.createdAt), 'dd/MM/yyyy HH:mm:ss'),
      activity.alphag8IdKey || activity.employeeId || '',
      activity.activityType || activity.action || '',
      activity.entityType || '',
      activity.translatedDescription || activity.activityDescription || activity.description || '',
      activity.ipAddress || ''
    ]);

    // Build audit footer with account information
    const footerRows = [
      [], // Blank row separator
      [isItalian ? '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━' : '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'],
      [isItalian ? 'INFORMAZIONI DI AUDIT' : 'AUDIT INFORMATION'],
      [isItalian ? '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━' : '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'],
      [],
      [isItalian ? 'Titolare Account:' : 'Account Holder:', user?.name || user?.email || 'N/A'],
      [isItalian ? 'Email:' : 'Email:', user?.email || 'N/A'],
      [isItalian ? 'Digital Fingerprint:' : 'Digital Fingerprint:', user?.digitalFingerprint || 'N/A'],
      [isItalian ? 'Data Esportazione:' : 'Export Date:', format(exportDate, isItalian ? 'dd/MM/yyyy HH:mm:ss' : 'MM/dd/yyyy HH:mm:ss')],
      [isItalian ? 'Totale Attività:' : 'Total Activities:', filteredActivities.length.toString()],
      [],
      [isItalian ? '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━' : '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'],
      [isItalian ? 'Confidenziale - Solo per Scopi di Audit' : 'Confidential - For Audit Purposes Only'],
      [isItalian ? '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━' : '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━']
    ];

    // Combine all rows
    const allRows = [headers, ...dataRows, ...footerRows];

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(allRows);

    // Set column widths for better readability
    ws['!cols'] = [
      { wch: 20 }, // Timestamp
      { wch: 30 }, // Employee ID
      { wch: 20 }, // Action
      { wch: 15 }, // Entity Type
      { wch: 50 }, // Description
      { wch: 15 }  // IP Address
    ];

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, isItalian ? 'Attività' : 'Activities');

    // Download file
    XLSX.writeFile(wb, `fagri-activities-${format(exportDate, 'yyyy-MM-dd-HHmmss')}.xlsx`);
  };

  const getActionBadgeColor = (action: string) => {
    const actionStr = action || '';
    if (actionStr.includes('created')) return 'bg-green-100 text-green-800 border-green-200';
    if (actionStr.includes('updated')) return 'bg-blue-100 text-blue-800 border-blue-200';
    if (actionStr.includes('certified') || actionStr.includes('certificate')) return 'bg-purple-100 text-purple-800 border-purple-200';
    if (actionStr.includes('deleted')) return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getEntityIcon = (entityType: string) => {
    const type = entityType || 'unknown';
    switch (type) {
      case 'company': return <User className="w-4 h-4" />;
      case 'project': return <FileText className="w-4 h-4" />;
      case 'certificate': return <Shield className="w-4 h-4" />;
      case 'asset': return <Activity className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Professional Header with Mountain Lake Background - UBS Banking Style */}
        <div 
          className="relative rounded-2xl overflow-hidden shadow-2xl mb-8"
          style={{
            backgroundImage: `url(${mountainLakeImg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            minHeight: '280px'
          }}
        >
          {/* Dark overlay for readability */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900/70 via-slate-800/60 to-slate-900/70 backdrop-blur-[2px]" />
          
          {/* Content */}
          <div className="relative z-10 p-8">
            {/* Title Section */}
            <div className="mb-6">
              <div className="flex items-center space-x-4 mb-3">
                <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md border border-white/20">
                  <Activity className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-white mb-1">
                    {currentLanguage === 'it' ? 'Le Nostre Attività' : 'Activities'}
                  </h1>
                  <p className="text-white/80 text-sm">
                    {currentLanguage === 'it' 
                      ? 'Dashboard completo delle nostre azioni e progetti'
                      : 'Complete dashboard of our actions and projects'}
                  </p>
                </div>
              </div>
            </div>

            {/* Glass Metrics Buttons - Professional UBS Style */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              {/* Companies */}
              <button
                className="group relative bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 text-left hover:bg-white/15 transition-all hover:scale-[1.02] hover:shadow-xl"
                style={{ backdropFilter: 'blur(12px)' }}
              >
                <div className="flex items-center space-x-3">
                  <Building className="w-6 h-6 text-white" />
                  <div>
                    <p className="text-2xl font-bold text-white">{businessMetrics.companies}</p>
                    <p className="text-xs text-white/70">
                      {currentLanguage === 'it' ? 'Aziende' : 'Companies'}
                    </p>
                  </div>
                </div>
              </button>

              {/* Carbon Farming */}
              <button
                className="group relative bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 text-left hover:bg-white/15 transition-all hover:scale-[1.02] hover:shadow-xl"
                style={{ backdropFilter: 'blur(12px)' }}
              >
                <div className="flex items-center space-x-3">
                  <Leaf className="w-6 h-6 text-white" />
                  <div>
                    <p className="text-2xl font-bold text-white">{businessMetrics.carbonFarming}</p>
                    <p className="text-xs text-white/70">Carbon Farming</p>
                  </div>
                </div>
              </button>

              {/* Renewable Energy */}
              <button
                className="group relative bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 text-left hover:bg-white/15 transition-all hover:scale-[1.02] hover:shadow-xl"
                style={{ backdropFilter: 'blur(12px)' }}
              >
                <div className="flex items-center space-x-3">
                  <Zap className="w-6 h-6 text-white" />
                  <div>
                    <p className="text-2xl font-bold text-white">{businessMetrics.renewableEnergy}</p>
                    <p className="text-xs text-white/70">
                      {currentLanguage === 'it' ? 'Rinnovabili' : 'Renewable'}
                    </p>
                  </div>
                </div>
              </button>

              {/* CO2 Certificates */}
              <button
                className="group relative bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 text-left hover:bg-white/15 transition-all hover:scale-[1.02] hover:shadow-xl"
                style={{ backdropFilter: 'blur(12px)' }}
              >
                <div className="flex items-center space-x-3">
                  <Award className="w-6 h-6 text-white" />
                  <div>
                    <p className="text-2xl font-bold text-white">{businessMetrics.co2Certificates}</p>
                    <p className="text-xs text-white/70">
                      {currentLanguage === 'it' ? 'Certificati' : 'Certificates'}
                    </p>
                  </div>
                </div>
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center space-x-3">
              <Button 
                onClick={handleBackToDashboard}
                className="bg-white/10 backdrop-blur-md text-white hover:bg-white/20 border border-white/20"
                style={{ backdropFilter: 'blur(12px)' }}
              >
                <Home className="w-4 h-4 mr-2" />
                Dashboard
              </Button>
              
              <Button 
                onClick={downloadActivityReport}
                className="bg-white backdrop-blur-md text-slate-800 hover:bg-white/90 border-0 shadow-lg"
              >
                <Download className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Esporta' : 'Export'}
              </Button>
            </div>
          </div>
        </div>

        {/* Tab System - UBS Glass Banking Style */}
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'personal' | 'family')} className="mb-8">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 bg-white/80 backdrop-blur-md border border-slate-200 p-1.5 shadow-lg rounded-xl">
            <TabsTrigger 
              value="personal" 
              className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-emerald-50 data-[state=active]:to-emerald-100 data-[state=active]:border-emerald-300 data-[state=active]:border data-[state=active]:shadow-md data-[state=active]:text-emerald-900 text-slate-600 font-medium transition-all rounded-lg hover:text-slate-900"
            >
              <User className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Le Mie Attività' : 'My Activities'}
            </TabsTrigger>
            <TabsTrigger 
              value="family"
              className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-blue-50 data-[state=active]:to-blue-100 data-[state=active]:border-blue-300 data-[state=active]:border data-[state=active]:shadow-md data-[state=active]:text-blue-900 text-slate-600 font-medium transition-all rounded-lg hover:text-slate-900"
            >
              <Users className="w-4 h-4 mr-2" />
              Fagri Family
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Personal Activities */}
          <TabsContent value="personal" className="mt-6">
            {/* Filters */}
            <Card className="mb-8 shadow-lg border-l-2 border-l-blue-500">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Filter className="w-5 h-5 text-blue-600" />
              <span>{currentLanguage === 'it' ? 'Filtri Attività' : 'Activity Filters'}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Cerca' : 'Search'}
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder={currentLanguage === 'it' ? 'Cerca attività...' : 'Search activities...'}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Tipo Azione' : 'Action Type'}
                </label>
                <Select value={actionFilter} onValueChange={setActionFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder={currentLanguage === 'it' ? 'Tutte le Azioni' : 'All Actions'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{currentLanguage === 'it' ? 'Tutte le Azioni' : 'All Actions'}</SelectItem>
                    <SelectItem value="created">{currentLanguage === 'it' ? 'Creazioni' : 'Created'}</SelectItem>
                    <SelectItem value="updated">{currentLanguage === 'it' ? 'Aggiornamenti' : 'Updated'}</SelectItem>
                    <SelectItem value="certified">{currentLanguage === 'it' ? 'Certificazioni' : 'Certified'}</SelectItem>
                    <SelectItem value="certificate">{currentLanguage === 'it' ? 'Certificati' : 'Certificates'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Entità' : 'Entity'}
                </label>
                <Select value={entityFilter} onValueChange={setEntityFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder={currentLanguage === 'it' ? 'Tutte le Entità' : 'All Entities'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{currentLanguage === 'it' ? 'Tutte le Entità' : 'All Entities'}</SelectItem>
                    <SelectItem value="company">{currentLanguage === 'it' ? 'Aziende' : 'Companies'}</SelectItem>
                    <SelectItem value="project">{currentLanguage === 'it' ? 'Progetti' : 'Projects'}</SelectItem>
                    <SelectItem value="asset">{currentLanguage === 'it' ? 'Asset' : 'Assets'}</SelectItem>
                    <SelectItem value="certificate">{currentLanguage === 'it' ? 'Certificazioni' : 'Certificates'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  {currentLanguage === 'it' ? 'Periodo' : 'Time Period'}
                </label>
                <Select value={dateFilter} onValueChange={setDateFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder={currentLanguage === 'it' ? 'Tutto il Tempo' : 'All Time'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{currentLanguage === 'it' ? 'Tutto il Tempo' : 'All Time'}</SelectItem>
                    <SelectItem value="today">{currentLanguage === 'it' ? 'Oggi' : 'Today'}</SelectItem>
                    <SelectItem value="week">{currentLanguage === 'it' ? 'Questa Settimana' : 'This Week'}</SelectItem>
                    <SelectItem value="month">{currentLanguage === 'it' ? 'Questo Mese' : 'This Month'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats Overview - Colorful */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-gradient-to-br from-emerald-50 to-green-100 p-5 rounded-lg border border-emerald-300 shadow-md">
            <div className="flex items-center justify-between mb-2">
              <Activity className="w-6 h-6 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-emerald-900">{activityStats.total}</p>
            <p className="text-sm text-emerald-700">{currentLanguage === 'it' ? 'Totale Attività' : 'Total Activities'}</p>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-indigo-100 p-5 rounded-lg border border-blue-300 shadow-md">
            <div className="flex items-center justify-between mb-2">
              <Clock className="w-6 h-6 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-blue-900">{activityStats.today}</p>
            <p className="text-sm text-blue-700">{currentLanguage === 'it' ? 'Oggi' : 'Today'}</p>
          </div>

          <div className="bg-gradient-to-br from-purple-50 to-pink-100 p-5 rounded-lg border border-purple-300 shadow-md">
            <div className="flex items-center justify-between mb-2">
              <TrendingUp className="w-6 h-6 text-purple-600" />
            </div>
            <p className="text-3xl font-bold text-purple-900">{activityStats.thisWeek}</p>
            <p className="text-sm text-purple-700">{currentLanguage === 'it' ? 'Questa Settimana' : 'This Week'}</p>
          </div>

          <div className="bg-gradient-to-br from-amber-50 to-orange-100 p-5 rounded-lg border border-amber-300 shadow-md">
            <div className="flex items-center justify-between mb-2">
              <Shield className="w-6 h-6 text-amber-600" />
            </div>
            <p className="text-3xl font-bold text-amber-900">{activityStats.certifications}</p>
            <p className="text-sm text-amber-700">{currentLanguage === 'it' ? 'Certificazioni' : 'Certifications'}</p>
          </div>
        </div>

        {/* Activity List */}
        <Card className="shadow-lg border-l-2 border-l-emerald-500">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <Activity className="w-5 h-5 text-emerald-600" />
                  <span>{currentLanguage === 'it' ? 'Registro Attività' : 'Activity Log'}</span>
                </CardTitle>
                <p className="text-sm text-slate-600 mt-1">
                  {currentLanguage === 'it' 
                    ? `Mostrando ${filteredActivities.length} di ${activities.length} attività`
                    : `Showing ${filteredActivities.length} of ${activities.length} activities`}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredActivities.length === 0 ? (
              <div className="text-center py-12">
                <Activity className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-600 mb-2">
                  {currentLanguage === 'it' ? 'Nessuna Attività Trovata' : 'No Activities Found'}
                </h3>
                <p className="text-slate-500">
                  {currentLanguage === 'it' 
                    ? 'Prova ad aggiustare i tuoi filtri di ricerca.'
                    : 'Try adjusting your search filters.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredActivities.map((activity: any) => (
                  <div 
                    key={activity.id} 
                    className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-3 flex-1">
                        <div className="p-2 bg-slate-100 rounded-lg">
                          {getEntityIcon(activity.entityType)}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            <Badge className={getActionBadgeColor(activity.activityType || activity.action || 'unknown')}>
                              {(activity.activityType || activity.action || 'Unknown Action').replace(/_/g, ' ').toUpperCase()}
                            </Badge>
                            <span className="text-xs text-slate-500">
                              {(activity.entityType || 'unknown').charAt(0).toUpperCase() + (activity.entityType || 'unknown').slice(1)}
                            </span>
                          </div>
                          <p className="text-slate-900 font-medium mb-1">
                            {activity.translatedDescription || activity.activityDescription || activity.description || 'No description available'}
                          </p>
                          <div className="flex items-center space-x-4 text-xs text-slate-500">
                            <span>ID: {activity.alphag8IdKey || activity.employeeId || 'No ID'}</span>
                            <span>IP: {activity.ipAddress}</span>
                            <span>{format(new Date(activity.createdAt), 'dd.MM.yyyy HH:mm')}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
          </TabsContent>

          {/* Tab 2: Fagri Family - COMPREHENSIVE Interactive Team Performance Dashboard */}
          <TabsContent value="family" className="mt-6">
            <div className="space-y-6">
              {/* Hero KPI Section - 6 Interactive Metric Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {/* Companies */}
                <button
                  data-testid="metric-companies"
                  onClick={() => setExpandedMetric(expandedMetric === 'companies' ? null : 'companies')}
                  className="group relative bg-white border border-slate-200 hover:border-slate-400 rounded-lg p-4 text-left transition-all hover:scale-[1.02] hover:shadow-xl"
                >
                  <Building className="w-6 h-6 text-slate-600 mb-2" />
                  <p className="text-3xl font-bold text-slate-900">{businessMetrics.companies}</p>
                  <p className="text-xs text-slate-600 flex items-center justify-between">
                    {currentLanguage === 'it' ? 'Aziende' : 'Companies'}
                    <ChevronDown className="w-3 h-3 group-hover:opacity-100 opacity-50" />
                  </p>
                </button>

                {/* Carbon Farming */}
                <button
                  data-testid="metric-carbon-farming"
                  onClick={() => setExpandedMetric(expandedMetric === 'carbon' ? null : 'carbon')}
                  className="group relative bg-gradient-to-br from-emerald-50 to-green-100 border border-emerald-300 hover:border-emerald-500 rounded-lg p-4 text-left transition-all hover:scale-[1.02] hover:shadow-xl"
                >
                  <Leaf className="w-6 h-6 text-emerald-600 mb-2" />
                  <p className="text-3xl font-bold text-emerald-900">{businessMetrics.carbonFarming}</p>
                  <p className="text-xs text-emerald-700 flex items-center justify-between">
                    Carbon Farming
                    <Sparkles className="w-3 h-3" />
                  </p>
                </button>

                {/* Renewable Energy */}
                <button
                  data-testid="metric-renewable-energy"
                  onClick={() => setExpandedMetric(expandedMetric === 'renewable' ? null : 'renewable')}
                  className="group relative bg-gradient-to-br from-amber-50 to-orange-100 border border-amber-300 hover:border-amber-500 rounded-lg p-4 text-left transition-all hover:scale-[1.02] hover:shadow-xl"
                >
                  <Zap className="w-6 h-6 text-amber-600 mb-2" />
                  <p className="text-3xl font-bold text-amber-900">{businessMetrics.renewableEnergy}</p>
                  <p className="text-xs text-amber-700 flex items-center justify-between">
                    {currentLanguage === 'it' ? 'Rinnovabili' : 'Renewable'}
                    <Flame className="w-3 h-3" />
                  </p>
                </button>

                {/* CO2 Certificates */}
                <button
                  data-testid="metric-certificates"
                  onClick={() => setExpandedMetric(expandedMetric === 'certs' ? null : 'certs')}
                  className="group relative bg-gradient-to-br from-blue-50 to-indigo-100 border border-blue-300 hover:border-blue-500 rounded-lg p-4 text-left transition-all hover:scale-[1.02] hover:shadow-xl"
                >
                  <Shield className="w-6 h-6 text-blue-600 mb-2" />
                  <p className="text-3xl font-bold text-blue-900">{businessMetrics.co2Certificates}</p>
                  <p className="text-xs text-blue-700 flex items-center justify-between">
                    {currentLanguage === 'it' ? 'Certificati' : 'Certificates'}
                    <Award className="w-3 h-3" />
                  </p>
                </button>

                {/* Total Contracts */}
                <button
                  data-testid="metric-contracts"
                  onClick={() => setExpandedMetric(expandedMetric === 'contracts' ? null : 'contracts')}
                  className="group relative bg-gradient-to-br from-purple-50 to-pink-100 border border-purple-300 hover:border-purple-500 rounded-lg p-4 text-left transition-all hover:scale-[1.02] hover:shadow-xl"
                >
                  <FileText className="w-6 h-6 text-purple-600 mb-2" />
                  <p className="text-3xl font-bold text-purple-900">77</p>
                  <p className="text-xs text-purple-700 flex items-center justify-between">
                    {currentLanguage === 'it' ? 'Contratti' : 'Contracts'}
                    <Target className="w-3 h-3" />
                  </p>
                </button>

                {/* Total Activities */}
                <button
                  data-testid="metric-activities"
                  onClick={() => setExpandedMetric(expandedMetric === 'activities' ? null : 'activities')}
                  className="group relative bg-gradient-to-br from-rose-50 to-red-100 border border-rose-300 hover:border-rose-500 rounded-lg p-4 text-left transition-all hover:scale-[1.02] hover:shadow-xl"
                >
                  <Activity className="w-6 h-6 text-rose-600 mb-2" />
                  <p className="text-3xl font-bold text-rose-900">97</p>
                  <p className="text-xs text-rose-700 flex items-center justify-between">
                    {currentLanguage === 'it' ? 'Attività' : 'Activities'}
                    <TrendingUp className="w-3 h-3" />
                  </p>
                </button>
              </div>

              {/* Expanded Metric Details */}
              {expandedMetric && (
                <Card className="border-l-2 border-l-emerald-500 shadow-lg animate-in slide-in-from-top duration-300">
                  <CardContent className="pt-6">
                    {expandedMetric === 'companies' && (
                      <div>
                        <h3 className="font-bold text-lg mb-3 flex items-center space-x-2">
                          <Building className="w-5 h-5 text-slate-600" />
                          <span>{currentLanguage === 'it' ? 'Aziende Registrate' : 'Registered Companies'}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mb-4">
                          {currentLanguage === 'it' 
                            ? '3 aziende certificate EUFD2025-001 con KYC completato e accesso completo alla piattaforma per gestione progetti CO₂ e certificazioni.'
                            : '3 EUFD2025-001 certified companies with completed KYC and full platform access for CO₂ project management and certifications.'}
                        </p>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-slate-50 p-3 rounded-lg">
                            <p className="text-xs text-slate-700">Total Assets</p>
                            <p className="text-xl font-bold text-slate-900">{businessMetrics.totalAssetsManaged || 9}</p>
                          </div>
                          <div className="bg-emerald-50 p-3 rounded-lg">
                            <p className="text-xs text-emerald-700">Active Projects</p>
                            <p className="text-xl font-bold text-emerald-900">12</p>
                          </div>
                          <div className="bg-blue-50 p-3 rounded-lg">
                            <p className="text-xs text-blue-700">Certificates</p>
                            <p className="text-xl font-bold text-blue-900">6</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {expandedMetric === 'carbon' && (
                      <div>
                        <h3 className="font-bold text-lg mb-3 flex items-center space-x-2">
                          <Leaf className="w-5 h-5 text-emerald-600" />
                          <span>{currentLanguage === 'it' ? 'Carbon Farming Progetti' : 'Carbon Farming Projects'}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mb-4">
                          {currentLanguage === 'it' 
                            ? '10 progetti di agricoltura sostenibile per assorbimento CO₂ attraverso tecniche agricole rigenerative, gestione del suolo e riforestazione strategica.'
                            : '10 sustainable agriculture projects for CO₂ absorption through regenerative farming techniques, soil management, and strategic reforestation.'}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-emerald-50 p-3 rounded-lg">
                            <p className="text-xs text-emerald-700">Est. CO₂ Absorption</p>
                            <p className="text-xl font-bold text-emerald-900">~8,500 tons/year</p>
                          </div>
                          <div className="bg-green-50 p-3 rounded-lg">
                            <p className="text-xs text-green-700">Total Land Area</p>
                            <p className="text-xl font-bold text-green-900">~450 hectares</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {expandedMetric === 'renewable' && (
                      <div>
                        <h3 className="font-bold text-lg mb-3 flex items-center space-x-2">
                          <Zap className="w-5 h-5 text-amber-600" />
                          <span>{currentLanguage === 'it' ? 'Progetti Rinnovabili' : 'Renewable Energy Projects'}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mb-4">
                          {currentLanguage === 'it' 
                            ? '2 progetti energetici rinnovabili per riduzione emissioni CO₂ attraverso produzione energia pulita (solare, eolico, idroelettrico).'
                            : '2 renewable energy projects for CO₂ emission reduction through clean energy production (solar, wind, hydroelectric).'}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="bg-amber-50 p-3 rounded-lg">
                            <p className="text-xs text-amber-700">Est. CO₂ Reduction</p>
                            <p className="text-xl font-bold text-amber-900">~3,200 tons/year</p>
                          </div>
                          <div className="bg-orange-50 p-3 rounded-lg">
                            <p className="text-xs text-orange-700">Energy Generation</p>
                            <p className="text-xl font-bold text-orange-900">~6 GWh/year</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {expandedMetric === 'contracts' && (
                      <div>
                        <h3 className="font-bold text-lg mb-3 flex items-center space-x-2">
                          <FileText className="w-5 h-5 text-purple-600" />
                          <span>{currentLanguage === 'it' ? 'Contratti Generati' : 'Generated Contracts'}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mb-4">
                          {currentLanguage === 'it' 
                            ? '77 contratti blockchain-verified generati per progetti energetici rinnovabili, garantendo trasparenza e immutabilità dei dati.'
                            : '77 blockchain-verified contracts generated for renewable energy projects, ensuring transparency and data immutability.'}
                        </p>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-purple-50 p-3 rounded-lg">
                            <p className="text-xs text-purple-700">This Month</p>
                            <p className="text-xl font-bold text-purple-900">12</p>
                          </div>
                          <div className="bg-pink-50 p-3 rounded-lg">
                            <p className="text-xs text-pink-700">This Quarter</p>
                            <p className="text-xl font-bold text-pink-900">34</p>
                          </div>
                          <div className="bg-rose-50 p-3 rounded-lg">
                            <p className="text-xs text-rose-700">Total Value</p>
                            <p className="text-xl font-bold text-rose-900">€2.4M</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {expandedMetric === 'certs' && (
                      <div>
                        <h3 className="font-bold text-lg mb-3 flex items-center space-x-2">
                          <Shield className="w-5 h-5 text-blue-600" />
                          <span>{currentLanguage === 'it' ? 'Certificati CO₂' : 'CO₂ Certificates'}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mb-4">
                          {currentLanguage === 'it' 
                            ? '6 certificati CO₂ EUFD2025-001 emessi e verificati su blockchain G8Chain per garantire conformità e tracciabilità completa dei progetti.'
                            : '6 EUFD2025-001 CO₂ certificates issued and blockchain-verified on G8Chain to ensure full compliance and project traceability.'}
                        </p>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-blue-50 p-3 rounded-lg">
                            <p className="text-xs text-blue-700">Carbon Farming</p>
                            <p className="text-xl font-bold text-blue-900">4</p>
                          </div>
                          <div className="bg-indigo-50 p-3 rounded-lg">
                            <p className="text-xs text-indigo-700">Renewable Energy</p>
                            <p className="text-xl font-bold text-indigo-900">2</p>
                          </div>
                          <div className="bg-purple-50 p-3 rounded-lg">
                            <p className="text-xs text-purple-700">Est. Annual Value</p>
                            <p className="text-xl font-bold text-purple-900">€180K</p>
                          </div>
                        </div>
                        <div className="mt-3 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-lg border border-blue-200">
                          <p className="text-xs text-blue-700 mb-1">{currentLanguage === 'it' ? 'Validità Certificati' : 'Certificate Validity'}</p>
                          <p className="text-lg font-bold text-blue-900">12 {currentLanguage === 'it' ? 'mesi' : 'months'}</p>
                          <p className="text-xs text-blue-600 mt-1">ISO 14064-1:2018 & UNI EN ISO 14001:2015</p>
                        </div>
                      </div>
                    )}
                    {expandedMetric === 'activities' && (
                      <div>
                        <h3 className="font-bold text-lg mb-3 flex items-center space-x-2">
                          <Activity className="w-5 h-5 text-rose-600" />
                          <span>{currentLanguage === 'it' ? 'Attività Totali' : 'Total Activities'}</span>
                        </h3>
                        <p className="text-sm text-slate-600 mb-4">
                          {currentLanguage === 'it' 
                            ? '97 attività registrate nel sistema con tracciabilità completa: contratti generati, asset aggiornati, certificazioni KYC e nuove aziende create.'
                            : '97 activities registered in the system with full traceability: contracts generated, assets updated, KYC certifications, and new companies created.'}
                        </p>
                        <div className="grid grid-cols-4 gap-3">
                          <div className="bg-purple-50 p-3 rounded-lg text-center">
                            <p className="text-xs text-purple-700 mb-1">Contratti</p>
                            <p className="text-2xl font-bold text-purple-900">77</p>
                          </div>
                          <div className="bg-emerald-50 p-3 rounded-lg text-center">
                            <p className="text-xs text-emerald-700 mb-1">Asset</p>
                            <p className="text-2xl font-bold text-emerald-900">14</p>
                          </div>
                          <div className="bg-blue-50 p-3 rounded-lg text-center">
                            <p className="text-xs text-blue-700 mb-1">KYC</p>
                            <p className="text-2xl font-bold text-blue-900">3</p>
                          </div>
                          <div className="bg-amber-50 p-3 rounded-lg text-center">
                            <p className="text-xs text-amber-700 mb-1">Aziende</p>
                            <p className="text-2xl font-bold text-amber-900">3</p>
                          </div>
                        </div>
                        <div className="mt-3 bg-gradient-to-r from-rose-50 to-pink-50 p-4 rounded-lg border border-rose-200">
                          <p className="text-sm font-bold text-rose-900 mb-2 flex items-center space-x-2">
                            <TrendingUp className="w-4 h-4" />
                            <span>{currentLanguage === 'it' ? 'Performance Team' : 'Team Performance'}</span>
                          </p>
                          <p className="text-xs text-rose-700">
                            {currentLanguage === 'it' 
                              ? 'Media 8 attività per giorno lavorativo - ottima produttività del team Fagri!'
                              : 'Average 8 activities per working day - excellent Fagri team productivity!'}
                          </p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* CO2 Impact Visualization */}
              <Card className="shadow-lg border-l-2 border-l-emerald-500">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Sparkles className="w-6 h-6 text-emerald-600" />
                    <span>{currentLanguage === 'it' ? '🌍 Impatto CO₂ Totale' : '🌍 Total CO₂ Impact'}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-gradient-to-br from-emerald-50 to-green-100 p-6 rounded-lg border border-emerald-300">
                      <h4 className="font-bold text-emerald-900 mb-2 flex items-center space-x-2">
                        <Leaf className="w-5 h-5" />
                        <span>{currentLanguage === 'it' ? 'Assorbimento CO₂' : 'CO₂ Absorption'}</span>
                      </h4>
                      <p className="text-4xl font-bold text-emerald-700 mb-1">~8,500</p>
                      <p className="text-sm text-emerald-600">tons/year via Carbon Farming</p>
                      <div className="mt-4 h-2 bg-emerald-200 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: '73%' }}></div>
                      </div>
                      <p className="text-xs text-emerald-700 mt-1">73% of total impact</p>
                    </div>

                    <div className="bg-gradient-to-br from-amber-50 to-orange-100 p-6 rounded-lg border border-amber-300">
                      <h4 className="font-bold text-amber-900 mb-2 flex items-center space-x-2">
                        <Zap className="w-5 h-5" />
                        <span>{currentLanguage === 'it' ? 'Riduzione CO₂' : 'CO₂ Reduction'}</span>
                      </h4>
                      <p className="text-4xl font-bold text-amber-700 mb-1">~3,200</p>
                      <p className="text-sm text-amber-600">tons/year via Renewable Energy</p>
                      <div className="mt-4 h-2 bg-amber-200 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-600 rounded-full" style={{ width: '27%' }}></div>
                      </div>
                      <p className="text-xs text-amber-700 mt-1">27% of total impact</p>
                    </div>
                  </div>

                  <div className="mt-6 banking-surface p-6 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-bold text-slate-900 mb-1">{currentLanguage === 'it' ? '🎯 Impatto Totale Combinato' : '🎯 Total Combined Impact'}</h4>
                        <p className="text-sm text-slate-600">{currentLanguage === 'it' ? 'Assorbimento + Riduzione emissioni' : 'Absorption + Emission reduction'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-amber-600">~11,700</p>
                        <p className="text-sm font-medium text-slate-700">tons CO₂/year</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Regional Overview - 5 Makroregionen + 20 Einzelne Regionen */}
              <Card className="shadow-lg border-l-2 border-l-blue-500">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <MapPin className="w-6 h-6 text-blue-600" />
                    <span>{currentLanguage === 'it' ? 'Panoramica Regionale - Italia' : 'Regional Overview - Italy'}</span>
                    {regionalStatsLoading && <span className="text-xs text-slate-500">(Loading...)</span>}
                  </CardTitle>
                  <p className="text-sm text-slate-600">
                    {currentLanguage === 'it' 
                      ? 'Espandi le macroregioni per vedere i dettagli delle singole regioni italiane' 
                      : 'Expand macro-regions to see details of individual Italian regions'}
                  </p>
                </CardHeader>
                <CardContent>
                  {regionalStatsLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                        <p className="text-sm text-slate-600">
                          {currentLanguage === 'it' ? 'Caricamento dati regionali...' : 'Loading regional data...'}
                        </p>
                      </div>
                    </div>
                  ) : (
                  <div className="space-y-3">
                    {Object.entries(regionalData).map(([key, macro]) => {
                      const isExpanded = expandedRegion === key;
                      const hasSubExpanded = expandedSubRegions === key;
                      
                      return (
                        <div key={key} className={`border ${getColorClasses(macro.color, 'border')} rounded-lg overflow-hidden`}>
                          {/* Makroregion Header */}
                          <button
                            data-testid={`macro-region-${key}`}
                            onClick={() => setExpandedRegion(isExpanded ? null : key)}
                            className={`w-full flex items-center justify-between p-4 ${getColorClasses(macro.color, 'bg')} transition-colors`}
                          >
                            <div className="flex items-center space-x-4">
                              <div className="text-left">
                                <p className={`font-bold ${getColorClasses(macro.color, 'text')}`}>{macro.name}</p>
                                <p className="text-sm opacity-70">{macro.regions.length} {currentLanguage === 'it' ? 'regioni' : 'regions'}</p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-4">
                              <div className="text-right">
                                <p className={`text-2xl font-bold ${getColorClasses(macro.color, 'text')}`}>{macro.totalActivities || 0}</p>
                                <p className="text-xs opacity-70">{currentLanguage === 'it' ? 'Attività' : 'Activities'}</p>
                              </div>
                              <div className="text-right">
                                <p className={`text-xl font-bold ${getColorClasses(macro.color, 'text')}`}>{macro.totalCO2Savings || 0}</p>
                                <p className="text-xs opacity-70">t CO₂/year</p>
                              </div>
                              {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                            </div>
                          </button>

                          {/* Makroregion Expanded - Show Individual Regions */}
                          {isExpanded && (
                            <div className="bg-white border-t animate-in slide-in-from-top duration-300">
                              <div className="p-4 space-y-2">
                                {/* Individual Regions */}
                                {macro.regions.map((region, idx) => (
                                  <div key={idx} className="border border-slate-200 rounded-lg overflow-hidden">
                                    <button
                                      data-testid={`region-${key}-${idx}`}
                                      onClick={() => setExpandedSubRegions(hasSubExpanded ? null : key)}
                                      className="w-full flex items-center justify-between p-3 hover:bg-slate-50 transition-colors"
                                    >
                                      <div className="flex items-center space-x-3">
                                        <div className="text-left">
                                          <p className="font-bold text-slate-900 text-sm">{region.name}</p>
                                          <p className="text-xs text-slate-600">
                                            {region.contracts} {currentLanguage === 'it' ? 'contratti' : 'contracts'} • {region.co2Savings} t CO₂
                                          </p>
                                        </div>
                                      </div>
                                      <div className="flex items-center space-x-2">
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <div className="bg-emerald-50 px-2 py-1 rounded text-xs font-bold text-emerald-700 cursor-help">
                                              CF: {region.carbonFarming}
                                            </div>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            <p className="font-medium">{currentLanguage === 'it' ? 'Carbon Farming Projekte' : 'Carbon Farming Projects'}</p>
                                            <p className="text-xs opacity-80">{currentLanguage === 'it' ? 'Projekte zur CO₂-Bindung durch Landwirtschaft' : 'CO₂ sequestration through agriculture'}</p>
                                          </TooltipContent>
                                        </Tooltip>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <div className="bg-amber-50 px-2 py-1 rounded text-xs font-bold text-amber-700 cursor-help">
                                              RE: {region.renewableEnergy}
                                            </div>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            <p className="font-medium">{currentLanguage === 'it' ? 'Renewable Energy Projekte' : 'Renewable Energy Projects'}</p>
                                            <p className="text-xs opacity-80">{currentLanguage === 'it' ? 'Projekte zur CO₂-Vermeidung durch erneuerbare Energien' : 'CO₂ reduction through renewable energy'}</p>
                                          </TooltipContent>
                                        </Tooltip>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <div className="bg-blue-50 px-2 py-1 rounded text-xs font-bold text-blue-700 cursor-help">
                                              🏅 {region.certificates}
                                            </div>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            <p className="font-medium">{currentLanguage === 'it' ? 'CO₂ Carbon Credits' : 'CO₂ Carbon Credits'}</p>
                                            <p className="text-xs opacity-80">{currentLanguage === 'it' ? 'EUFD2025-001 zertifizierte CO₂-Gutschriften' : 'EUFD2025-001 certified CO₂ credits'}</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </div>
                                    </button>
                                  </div>
                                ))}

                                {/* Macro Region Summary Toggle */}
                                <button
                                  onClick={() => setExpandedSubRegions(hasSubExpanded ? null : key)}
                                  className="w-full mt-3 p-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors"
                                >
                                  <p className="text-sm font-medium text-slate-700 flex items-center justify-center space-x-2">
                                    <Target className="w-4 h-4" />
                                    <span>{hasSubExpanded ? (currentLanguage === 'it' ? 'Nascondi dettagli completi' : 'Hide full details') : (currentLanguage === 'it' ? 'Mostra dettagli completi' : 'Show full details')}</span>
                                    {hasSubExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </p>
                                </button>

                                {/* Full Macro Details */}
                                {hasSubExpanded && (
                                  <div className="mt-3 p-4 bg-slate-50 rounded-lg space-y-3 animate-in slide-in-from-top duration-300">
                                    <div className="grid grid-cols-4 gap-3">
                                      <div className="bg-emerald-50 p-3 rounded-lg text-center">
                                        <Leaf className="w-5 h-5 text-emerald-600 mx-auto mb-1" />
                                        <p className="text-xl font-bold text-emerald-900">
                                          {macro.regions.reduce((sum, r) => sum + r.carbonFarming, 0)}
                                        </p>
                                        <p className="text-xs text-emerald-700">Carbon Farming</p>
                                      </div>
                                      <div className="bg-amber-50 p-3 rounded-lg text-center">
                                        <Zap className="w-5 h-5 text-amber-600 mx-auto mb-1" />
                                        <p className="text-xl font-bold text-amber-900">
                                          {macro.regions.reduce((sum, r) => sum + r.renewableEnergy, 0)}
                                        </p>
                                        <p className="text-xs text-amber-700">Renewable Energy</p>
                                      </div>
                                      <div className="bg-blue-50 p-3 rounded-lg text-center">
                                        <Shield className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                                        <p className="text-xl font-bold text-blue-900">
                                          {macro.regions.reduce((sum, r) => sum + r.certificates, 0)}
                                        </p>
                                        <p className="text-xs text-blue-700">Certificati</p>
                                      </div>
                                      <div className="bg-purple-50 p-3 rounded-lg text-center">
                                        <FileText className="w-5 h-5 text-purple-600 mx-auto mb-1" />
                                        <p className="text-xl font-bold text-purple-900">
                                          {macro.regions.reduce((sum, r) => sum + r.contracts, 0)}
                                        </p>
                                        <p className="text-xs text-purple-700">Contratti</p>
                                      </div>
                                    </div>
                                    <div className="bg-white p-4 rounded-lg border border-emerald-200">
                                      <p className="text-sm font-bold text-emerald-900 mb-2 flex items-center space-x-2">
                                        <Sparkles className="w-4 h-4" />
                                        <span>{currentLanguage === 'it' ? 'Impatto Totale CO₂' : 'Total CO₂ Impact'}</span>
                                      </p>
                                      <p className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-amber-600">
                                        {macro.totalCO2Savings} tons/year
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </CardContent>
              </Card>

              {/* Achievement Badges & Team Spirit */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Achievement Badges */}
                <Card className="shadow-lg border-l-2 border-l-purple-500">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Award className="w-6 h-6 text-purple-600" />
                      <span>{currentLanguage === 'it' ? 'Achievement Raggiunti' : 'Achievements Unlocked'}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center space-x-3 p-3 bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg border border-amber-200">
                        <div className="flex-1">
                          <p className="font-bold text-amber-900 text-sm">Century Club</p>
                          <p className="text-xs text-amber-700">100+ total activities milestone</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3 p-3 bg-gradient-to-r from-emerald-50 to-green-50 rounded-lg border border-emerald-200">
                        <div className="flex-1">
                          <p className="font-bold text-emerald-900 text-sm">Green Champion</p>
                          <p className="text-xs text-emerald-700">10+ Carbon Farming projects</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-3 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                        <div className="flex-1">
                          <p className="font-bold text-blue-900 text-sm">Energy Pioneer</p>
                          <p className="text-xs text-blue-700">Multiple renewable projects</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Team Spirit */}
                <Card className="shadow-lg border-l-2 border-l-emerald-500">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Users className="w-6 h-6 text-emerald-600" />
                      <span>{currentLanguage === 'it' ? 'Fagri Family Spirit' : 'Fagri Family Spirit'}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {currentLanguage === 'it' 
                          ? 'Insieme stiamo cambiando il mondo! Ogni progetto, contratto e certificazione contribuisce alla lotta contro il cambiamento climatico. La nostra famiglia Fagri lavora unita per un futuro sostenibile.'
                          : 'Together we are changing the world! Every project, contract and certification contributes to the fight against climate change. Our Fagri family works united for a sustainable future.'}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-emerald-50 p-3 rounded-lg text-center">
                          <p className="text-2xl font-bold text-emerald-900">12</p>
                          <p className="text-xs text-emerald-700">{currentLanguage === 'it' ? 'Progetti Totali' : 'Total Projects'}</p>
                        </div>
                        <div className="bg-blue-50 p-3 rounded-lg text-center">
                          <p className="text-2xl font-bold text-blue-900">3</p>
                          <p className="text-xs text-blue-700">{currentLanguage === 'it' ? 'Aziende Servite' : 'Companies Served'}</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}