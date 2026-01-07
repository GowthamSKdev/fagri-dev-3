import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Layout } from '@/components/Layout';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  ClipboardCheck, 
  Zap, 
  Leaf, 
  Truck, 
  Droplets, 
  Award, 
  Users, 
  BarChart3,
  Save,
  Send,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
// Landscape image removed - using CSS gradient instead
const landscapeImage = "data:image/svg+xml,%3Csvg width='1200' height='400' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='grad' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' style='stop-color:rgb(16,185,129);stop-opacity:1' /%3E%3Cstop offset='100%25' style='stop-color:rgb(59,130,246);stop-opacity:1' /%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1200' height='400' fill='url(%23grad)' /%3E%3C/svg%3E";

interface MitigationAssessment {
  id: string;
  companyId: string;
  assessmentDate: string;
  assessorName: string;
  assessorRole: string;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  
  // Energy Performance
  energyAuditCompleted: boolean;
  energyAuditDate?: string;
  energyEfficiencyMeasures?: string;
  renewableEnergyInstalled: boolean;
  renewableEnergyDetails?: string;
  energyMonitoringSystem: boolean;
  
  // Carbon Assessment
  baselineEmissionsCalculated: boolean;
  baselineEmissionsYear?: number;
  currentEmissionsTonnes?: number;
  emissionReductionTarget?: number;
  emissionReductionPlan?: string;
  
  // Materials
  sustainableMaterialsPolicy: boolean;
  localSourcingImplemented: boolean;
  wasteReductionProgram: boolean;
  materialRecyclingRate?: number;
  
  // Transport
  sustainableTransportPolicy: boolean;
  electricVehicleCharging: boolean;
  publicTransportAccess: boolean;
  carbonOffsetProgram: boolean;
  
  // Water & Resources
  waterConservationMeasures: boolean;
  greyWaterRecycling: boolean;
  rainwaterHarvesting: boolean;
  
  // Certifications
  isoEnvironmentalCertification: boolean;
  isoEnergyManagement: boolean;
  otherSustainabilityCertifications?: string;
  
  // Stakeholders
  employeeSustainabilityTraining: boolean;
  supplierSustainabilityRequirements: boolean;
  communityEngagementPrograms: boolean;
  
  // Assessment
  overallRiskLevel?: 'low' | 'medium' | 'high';
  recommendationsNotes?: string;
  complianceGrade?: string;
  
  createdAt: string;
  updatedAt: string;
}

export function MitigationAssessment() {
  const { t, currentLanguage } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [formData, setFormData] = useState<Partial<MitigationAssessment>>({
    assessorName: '',
    assessorRole: '',
    status: 'draft',
    energyAuditCompleted: false,
    renewableEnergyInstalled: false,
    energyMonitoringSystem: false,
    baselineEmissionsCalculated: false,
    sustainableMaterialsPolicy: false,
    localSourcingImplemented: false,
    wasteReductionProgram: false,
    sustainableTransportPolicy: false,
    electricVehicleCharging: false,
    publicTransportAccess: false,
    carbonOffsetProgram: false,
    waterConservationMeasures: false,
    greyWaterRecycling: false,
    rainwaterHarvesting: false,
    isoEnvironmentalCertification: false,
    isoEnergyManagement: false,
    employeeSustainabilityTraining: false,
    supplierSustainabilityRequirements: false,
    communityEngagementPrograms: false,
  });

  // Fetch companies for selection
  const { data: companiesData } = useQuery({
    queryKey: ['/api/companies'],
    queryFn: async () => {
      const response = await fetch('/api/companies');
      if (!response.ok) throw new Error('Failed to fetch companies');
      return response.json();
    }
  });

  // Fetch assessments for selected company
  const { data: assessmentsData, isLoading } = useQuery({
    queryKey: ['/api/mitigation-assessments', selectedCompanyId],
    queryFn: async () => {
      if (!selectedCompanyId) return null;
      const response = await fetch(`/api/mitigation-assessments?companyId=${selectedCompanyId}`);
      if (!response.ok) throw new Error('Failed to fetch assessments');
      return response.json();
    },
    enabled: !!selectedCompanyId
  });

  // Create assessment mutation
  const createAssessmentMutation = useMutation({
    mutationFn: async (data: Partial<MitigationAssessment>) => {
      const response = await fetch('/api/mitigation-assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, companyId: selectedCompanyId })
      });
      if (!response.ok) throw new Error('Failed to create assessment');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/mitigation-assessments'] });
      toast({
        title: t('assessmentSubmitted'),
        description: 'Mitigation assessment has been created successfully.',
      });
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to create mitigation assessment.',
        variant: 'destructive',
      });
    }
  });

  const handleSubmit = (status: 'draft' | 'submitted') => {
    if (!selectedCompanyId) {
      toast({
        title: 'Error',
        description: 'Please select a company first.',
        variant: 'destructive',
      });
      return;
    }

    createAssessmentMutation.mutate({ ...formData, status });
  };

  const updateFormData = (field: keyof MitigationAssessment, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-100 text-green-800 border-green-200"><CheckCircle className="w-3 h-3 mr-1" />{t('assessmentApproved')}</Badge>;
      case 'rejected':
        return <Badge className="bg-red-100 text-red-800 border-red-200"><XCircle className="w-3 h-3 mr-1" />{t('assessmentRejected')}</Badge>;
      case 'submitted':
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200"><Clock className="w-3 h-3 mr-1" />{t('assessmentSubmitted')}</Badge>;
      default:
        return <Badge className="bg-gray-100 text-gray-800 border-gray-200"><Clock className="w-3 h-3 mr-1" />Draft</Badge>;
    }
  };

  const companies = companiesData?.companies || [];
  const assessments = assessmentsData?.assessments || [];

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
        {/* Header */}
        <div className="mb-8 rounded-lg overflow-hidden shadow-lg">
          <div 
            className="h-40 relative bg-cover bg-center"
            style={{ backgroundImage: `url(${landscapeImage})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-green-900/70 via-transparent to-green-900/50"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center text-white">
                <ClipboardCheck className="w-16 h-16 mx-auto mb-4" />
                <h1 className="text-3xl font-bold mb-2">{t('mitigationAssessment')}</h1>
                <p className="text-green-100 text-lg">
                  {t('assessmentRequiredDesc')}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto space-y-8">
          {/* Company Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="w-5 h-5 mr-2 text-emerald-600" />
                {t('assessmentOverview')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="company-select">{t('selectCompany')}</Label>
                  <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('selectCompanyPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {companies.map((company: any) => (
                        <SelectItem key={company.id} value={company.id}>
                          {company.companyName} - {company.partitaIva}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>{t('assessorName')}</Label>
                  <Input
                    value={formData.assessorName || ''}
                    onChange={(e) => updateFormData('assessorName', e.target.value)}
                    placeholder="Enter assessor name"
                  />
                </div>
              </div>

              {selectedCompanyId && assessments.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-4">Existing Assessments</h3>
                  <div className="space-y-3">
                    {assessments.map((assessment: any) => (
                      <div key={assessment.id} className="flex items-center justify-between p-4 border border-slate-200 rounded-lg">
                        <div>
                          <p className="font-medium">{assessment.assessorName}</p>
                          <p className="text-sm text-slate-600">
                            {new Date(assessment.assessmentDate).toLocaleDateString(currentLanguage === 'it' ? 'it-IT' : 'en-GB')}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {getStatusBadge(assessment.status)}
                          <Button variant="outline" size="sm">View</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {selectedCompanyId && (
            <>
              {/* Assessment Form */}
              <Card>
                <CardHeader>
                  <CardTitle>Create New Assessment</CardTitle>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue="energy" className="w-full">
                    <TabsList className="grid w-full grid-cols-4 lg:grid-cols-7">
                      <TabsTrigger value="energy" className="flex items-center gap-1">
                        <Zap className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('energyPerformance')}</span>
                      </TabsTrigger>
                      <TabsTrigger value="carbon" className="flex items-center gap-1">
                        <BarChart3 className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('carbonAssessment')}</span>
                      </TabsTrigger>
                      <TabsTrigger value="materials" className="flex items-center gap-1">
                        <Leaf className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('materialsManagement')}</span>
                      </TabsTrigger>
                      <TabsTrigger value="transport" className="flex items-center gap-1">
                        <Truck className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('transportMobility')}</span>
                      </TabsTrigger>
                      <TabsTrigger value="water" className="flex items-center gap-1">
                        <Droplets className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('resourceManagement')}</span>
                      </TabsTrigger>
                      <TabsTrigger value="certifications" className="flex items-center gap-1">
                        <Award className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('certificationCompliance')}</span>
                      </TabsTrigger>
                      <TabsTrigger value="stakeholders" className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        <span className="hidden lg:inline">{t('stakeholderEngagement')}</span>
                      </TabsTrigger>
                    </TabsList>

                    {/* Energy Performance Tab */}
                    <TabsContent value="energy" className="space-y-4">
                      <h3 className="text-lg font-semibold text-slate-800 mb-4">{t('energyPerformance')}</h3>
                      
                      <div className="space-y-4">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="energyAudit"
                            checked={formData.energyAuditCompleted}
                            onCheckedChange={(checked) => updateFormData('energyAuditCompleted', checked)}
                          />
                          <label htmlFor="energyAudit" className="text-sm font-medium">
                            {t('energyAuditCompleted')}
                          </label>
                        </div>

                        {formData.energyAuditCompleted && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 ml-6">
                            <div>
                              <Label>Energy Audit Date</Label>
                              <Input
                                type="date"
                                value={formData.energyAuditDate || ''}
                                onChange={(e) => updateFormData('energyAuditDate', e.target.value)}
                              />
                            </div>
                            <div>
                              <Label>Energy Efficiency Measures</Label>
                              <Textarea
                                value={formData.energyEfficiencyMeasures || ''}
                                onChange={(e) => updateFormData('energyEfficiencyMeasures', e.target.value)}
                                placeholder="Describe implemented energy efficiency measures"
                              />
                            </div>
                          </div>
                        )}

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="renewableEnergy"
                            checked={formData.renewableEnergyInstalled}
                            onCheckedChange={(checked) => updateFormData('renewableEnergyInstalled', checked)}
                          />
                          <label htmlFor="renewableEnergy" className="text-sm font-medium">
                            {t('renewableEnergyInstalled')}
                          </label>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="energyMonitoring"
                            checked={formData.energyMonitoringSystem}
                            onCheckedChange={(checked) => updateFormData('energyMonitoringSystem', checked)}
                          />
                          <label htmlFor="energyMonitoring" className="text-sm font-medium">
                            {t('energyMonitoringSystem')}
                          </label>
                        </div>
                      </div>
                    </TabsContent>

                    {/* Carbon Assessment Tab */}
                    <TabsContent value="carbon" className="space-y-4">
                      <h3 className="text-lg font-semibold text-slate-800 mb-4">{t('carbonAssessment')}</h3>
                      
                      <div className="space-y-4">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="baselineEmissions"
                            checked={formData.baselineEmissionsCalculated}
                            onCheckedChange={(checked) => updateFormData('baselineEmissionsCalculated', checked)}
                          />
                          <label htmlFor="baselineEmissions" className="text-sm font-medium">
                            {t('baselineEmissionsCalculated')}
                          </label>
                        </div>

                        {formData.baselineEmissionsCalculated && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 ml-6">
                            <div>
                              <Label>Baseline Year</Label>
                              <Input
                                type="number"
                                min="2010"
                                max="2025"
                                value={formData.baselineEmissionsYear || ''}
                                onChange={(e) => updateFormData('baselineEmissionsYear', parseInt(e.target.value))}
                              />
                            </div>
                            <div>
                              <Label>Current Emissions (tonnes CO2)</Label>
                              <Input
                                type="number"
                                step="0.001"
                                value={formData.currentEmissionsTonnes || ''}
                                onChange={(e) => updateFormData('currentEmissionsTonnes', parseFloat(e.target.value))}
                              />
                            </div>
                            <div>
                              <Label>Reduction Target (%)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                value={formData.emissionReductionTarget || ''}
                                onChange={(e) => updateFormData('emissionReductionTarget', parseFloat(e.target.value))}
                              />
                            </div>
                          </div>
                        )}

                        <div>
                          <Label>Emission Reduction Plan</Label>
                          <Textarea
                            value={formData.emissionReductionPlan || ''}
                            onChange={(e) => updateFormData('emissionReductionPlan', e.target.value)}
                            placeholder="Describe your emission reduction strategy and planned measures"
                            rows={4}
                          />
                        </div>
                      </div>
                    </TabsContent>

                    {/* Materials Management Tab */}
                    <TabsContent value="materials" className="space-y-4">
                      <h3 className="text-lg font-semibold text-slate-800 mb-4">{t('materialsManagement')}</h3>
                      
                      <div className="space-y-4">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="sustainableMaterials"
                            checked={formData.sustainableMaterialsPolicy}
                            onCheckedChange={(checked) => updateFormData('sustainableMaterialsPolicy', checked)}
                          />
                          <label htmlFor="sustainableMaterials" className="text-sm font-medium">
                            {t('sustainableMaterialsPolicy')}
                          </label>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="localSourcing"
                            checked={formData.localSourcingImplemented}
                            onCheckedChange={(checked) => updateFormData('localSourcingImplemented', checked)}
                          />
                          <label htmlFor="localSourcing" className="text-sm font-medium">
                            Local sourcing implemented
                          </label>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="wasteReduction"
                            checked={formData.wasteReductionProgram}
                            onCheckedChange={(checked) => updateFormData('wasteReductionProgram', checked)}
                          />
                          <label htmlFor="wasteReduction" className="text-sm font-medium">
                            {t('wasteReductionProgram')}
                          </label>
                        </div>

                        {formData.wasteReductionProgram && (
                          <div className="ml-6">
                            <Label>Material Recycling Rate (%)</Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              value={formData.materialRecyclingRate || ''}
                              onChange={(e) => updateFormData('materialRecyclingRate', parseFloat(e.target.value))}
                            />
                          </div>
                        )}
                      </div>
                    </TabsContent>

                    {/* Additional tabs would continue here... */}
                  </Tabs>

                  {/* Assessment Summary and Actions */}
                  <div className="mt-8 p-6 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                      <div>
                        <Label>{t('assessorRole')}</Label>
                        <Input
                          value={formData.assessorRole || ''}
                          onChange={(e) => updateFormData('assessorRole', e.target.value)}
                          placeholder="e.g. Environmental Manager"
                        />
                      </div>
                      
                      <div>
                        <Label>{t('riskLevel')}</Label>
                        <Select 
                          value={formData.overallRiskLevel || ''} 
                          onValueChange={(value) => updateFormData('overallRiskLevel', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select risk level" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">{t('lowRisk')}</SelectItem>
                            <SelectItem value="medium">{t('mediumRisk')}</SelectItem>
                            <SelectItem value="high">{t('highRisk')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label>{t('complianceGrade')}</Label>
                        <Select 
                          value={formData.complianceGrade || ''} 
                          onValueChange={(value) => updateFormData('complianceGrade', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select grade" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="A+">A+</SelectItem>
                            <SelectItem value="A">A</SelectItem>
                            <SelectItem value="B">B</SelectItem>
                            <SelectItem value="C">C</SelectItem>
                            <SelectItem value="D">D</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="mb-6">
                      <Label>{t('recommendationsNotes')}</Label>
                      <Textarea
                        value={formData.recommendationsNotes || ''}
                        onChange={(e) => updateFormData('recommendationsNotes', e.target.value)}
                        placeholder="Enter recommendations and additional notes for the assessment"
                        rows={4}
                      />
                    </div>

                    <div className="flex justify-end space-x-3">
                      <Button
                        variant="outline"
                        onClick={() => handleSubmit('draft')}
                        disabled={createAssessmentMutation.isPending}
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {t('saveAsDraft')}
                      </Button>
                      
                      <Button
                        onClick={() => handleSubmit('submitted')}
                        disabled={createAssessmentMutation.isPending || !formData.assessorName}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        {t('submitAssessment')}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}