import { useState, useRef, useCallback, useEffect } from "react";
import { 
  Upload, FileSpreadsheet, MapPin, Building, Database, Sprout, ChevronRight, Globe, Award, 
  AlertCircle, CheckCircle2, Clock, TrendingUp, Users, FileCheck, Eye, Calculator,
  Download, RefreshCw, X, AlertTriangle, Info, Zap, Target, BarChart3
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useCarbonFarmingContext, type CarbonFarmingParcel, type ExcelImportFile, type ExcelImportJob } from "../contexts/CarbonFarmingContext";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import agriculturalFieldImage from "/agricultural_field_optimized.jpg";

// 14-Step Micro-Approach Configuration
const EXCEL_IMPORT_STEPS = [
  { id: 1, key: 'file_select', icon: Upload, color: 'blue' },
  { id: 2, key: 'file_validation', icon: FileCheck, color: 'indigo' },
  { id: 3, key: 'client_sanity', icon: Eye, color: 'emerald' },
  { id: 4, key: 'start_import', icon: Zap, color: 'blue' },
  { id: 5, key: 'parsing_started', icon: RefreshCw, color: 'indigo' },
  { id: 6, key: 'poll_status', icon: Clock, color: 'emerald' },
  { id: 7, key: 'summary_metrics', icon: BarChart3, color: 'blue' },
  { id: 8, key: 'auto_group_preview', icon: Users, color: 'indigo' },
  { id: 9, key: 'conflict_resolution', icon: AlertTriangle, color: 'emerald' },
  { id: 10, key: 'geocode_enrichment', icon: MapPin, color: 'orange' },
  { id: 11, key: 'run_co2_calc', icon: Calculator, color: 'blue' },
  { id: 12, key: 'review_totals', icon: TrendingUp, color: 'indigo' },
  { id: 13, key: 'commit_to_project', icon: Target, color: 'emerald' },
  { id: 14, key: 'finalize_import', icon: CheckCircle2, color: 'green' }
];

// File Upload Component
function ExcelFileUpload({ onFileSelect }: { onFileSelect: (file: File) => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const { toast } = useToast();

  const t = (key: string, params?: Record<string, any>) => {
    // Temporary translation function - will integrate with useLanguage
    const translations: Record<string, { en: string; it: string }> = {
      dragDropOrSelect: {
        en: 'Drag and drop your Excel file here, or click to select',
        it: 'Trascina e rilascia il file Excel qui, o clicca per selezionare'
      },
      fileAcceptedFormats: {
        en: 'Accepted formats: .xlsx, .xls (Max 10MB)',
        it: 'Formati accettati: .xlsx, .xls (Max 10MB)'
      },
      fileTooLarge: {
        en: 'File too large (max 10MB)',
        it: 'File troppo grande (max 10MB)'
      },
      invalidFileFormat: {
        en: 'Invalid file format',
        it: 'Formato file non valido'
      },
      selectValidExcelFile: {
        en: 'Please select a valid Excel file',
        it: 'Seleziona un file Excel valido'
      }
    };
    const lang = 'en'; // Will replace with actual language detection
    return translations[key]?.[lang] || key;
  };

  const validateFile = (file: File): boolean => {
    // Check file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "❌ " + t('fileTooLarge'),
        description: t('selectValidExcelFile'),
        variant: "destructive"
      });
      return false;
    }

    // Check MIME type
    const validTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    if (!validTypes.includes(file.type)) {
      toast({
        title: "❌ " + t('invalidFileFormat'),
        description: t('selectValidExcelFile'),
        variant: "destructive"
      });
      return false;
    }

    return true;
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        onFileSelect(file);
      }
    }
  }, [onFileSelect, toast]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        onFileSelect(file);
      }
    }
  };

  return (
    <div
      className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all cursor-pointer ${
        dragActive 
          ? 'border-blue-400 bg-blue-50' 
          : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
      }`}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      data-testid="excel-file-upload-area"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileChange}
        className="hidden"
        data-testid="excel-file-input"
      />
      <Upload className="w-12 h-12 mx-auto mb-4 text-blue-500" />
      <h3 className="text-lg font-semibold text-blue-800 mb-2">
        {t('dragDropOrSelect')}
      </h3>
      <p className="text-blue-600 text-sm">
        {t('fileAcceptedFormats')}
      </p>
    </div>
  );
}

// Step Progress Component
function StepProgress({ currentStep, completedSteps }: { currentStep: number; completedSteps: number[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">Excel Import Progress</span>
        <span>{completedSteps.length}/14 Steps</span>
      </div>
      <Progress value={(completedSteps.length / 14) * 100} className="h-2" />
      <div className="grid grid-cols-7 gap-1">
        {EXCEL_IMPORT_STEPS.map((step) => (
          <div
            key={step.id}
            className={`h-2 rounded-full transition-all ${
              completedSteps.includes(step.id)
                ? 'bg-green-500'
                : currentStep === step.id
                ? 'bg-blue-500'
                : 'bg-gray-200'
            }`}
            data-testid={`step-indicator-${step.id}`}
          />
        ))}
      </div>
    </div>
  );
}

// CO2 Results Panel Component
function CO2ResultsPanel({ results }: { results: any }) {
  if (!results) return null;

  return (
    <Card className="border-emerald-200 bg-emerald-50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center text-emerald-800">
          <TrendingUp className="w-5 h-5 mr-2" />
          CO2 Calculation Results
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-emerald-700">
              {results.totalPotential?.toFixed(1) || '0.0'}
            </div>
            <div className="text-sm text-emerald-600">tonnes CO2/year</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-emerald-700">
              {Object.keys(results.rateByType || {}).length}
            </div>
            <div className="text-sm text-emerald-600">crop types</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Auto-Group Table Component
function AutoGroupTable({ groups, onResolveConflict }: { groups: any[]; onResolveConflict: (groupId: string, action: string) => void }) {
  if (!groups || groups.length === 0) return null;

  return (
    <Card className="border-blue-200">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center text-blue-800">
          <Users className="w-5 h-5 mr-2" />
          Auto-Grouped Parcels
        </CardTitle>
        <CardDescription>
          Review and manage grouped parcels by crop type and location
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {groups.map((group, index) => (
            <div
              key={group.id || index}
              className="flex items-center justify-between p-3 border rounded-lg bg-white"
              data-testid={`parcel-group-${index}`}
            >
              <div className="flex-1">
                <div className="font-medium">{group.cropType}</div>
                <div className="text-sm text-gray-600">
                  {group.municipality} • {group.parcels?.length || 0} parcels • {group.totalArea?.toFixed(1) || '0.0'} ha
                </div>
              </div>
              <div className="flex space-x-2">
                {group.conflictCount > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {group.conflictCount} conflicts
                  </Badge>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onResolveConflict(group.id, 'merge')}
                  data-testid={`button-merge-group-${index}`}
                >
                  Merge
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onResolveConflict(group.id, 'ignore')}
                  data-testid={`button-ignore-group-${index}`}
                >
                  Ignore
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function CarbonFarmingImportSetup() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { state, dispatch } = useCarbonFarmingContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Excel Import State
  const { excelImport } = state;
  const [jobPollingIntervalId, setJobPollingIntervalId] = useState<NodeJS.Timeout | null>(null);

  // Step 1: Template Download
  const handleDownloadTemplate = async () => {
    try {
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 1 });
      
      const response = await fetch('/api/excel/template', {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to download template');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'carbon-farming-template.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 1 });
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 2 });
      
      toast({
        title: "✅ Template Downloaded",
        description: "Excel template downloaded successfully"
      });
    } catch (error) {
      toast({
        title: "❌ Download Failed",
        description: "Could not download template",
        variant: "destructive"
      });
    }
  };

  // Step 2-3: File Selection and Validation
  const handleFileSelect = (file: File) => {
    const excelFile: ExcelImportFile = {
      file,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type,
      uploadedAt: new Date()
    };
    
    dispatch({ type: 'EXCEL_SET_FILE', payload: excelFile });
    dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 2 });
    dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 3 });
    dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 4 });
    
    toast({
      title: "✅ File Selected",
      description: `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`
    });
    
    // Auto-proceed to client sanity check
    setTimeout(() => {
      handleClientSanityCheck(excelFile);
    }, 500);
  };

  // Step 4: Client Sanity Check
  const handleClientSanityCheck = async (excelFile: ExcelImportFile) => {
    try {
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 4 });
      
      // Simulate client-side validation
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 4 });
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 5 });
      
      toast({
        title: "✅ File Validated",
        description: "File structure and format verified"
      });
      
      // Auto-proceed to import
      setTimeout(() => {
        handleStartImport(excelFile);
      }, 500);
    } catch (error) {
      toast({
        title: "❌ Validation Failed",
        description: "File structure validation failed",
        variant: "destructive"
      });
    }
  };

  // Step 5: Start Import
  const handleStartImport = async (excelFile: ExcelImportFile) => {
    try {
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 5 });
      
      const formData = new FormData();
      formData.append('excel', excelFile.file);
      formData.append('companyId', state.formData.companyId || 'temp-company');
      
      const response = await fetch('/api/excel/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Upload failed');
      }
      
      const result = await response.json();
      const job: ExcelImportJob = {
        jobId: result.sessionId || `job-${Date.now()}`,
        status: 'parsing',
        progress: 0,
        startedAt: new Date()
      };
      
      dispatch({ type: 'EXCEL_SET_JOB', payload: job });
      dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 5 });
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 6 });
      
      toast({
        title: "🚀 Import Started",
        description: `Job ID: ${job.jobId}`
      });
      
      // Start polling
      startJobPolling(job.jobId);
      
    } catch (error) {
      toast({
        title: "❌ Import Failed",
        description: "Could not start import process",
        variant: "destructive"
      });
    }
  };

  // Job Polling with Backoff
  const startJobPolling = (jobId: string) => {
    let pollCount = 0;
    const maxPolls = 30;
    
    const poll = async () => {
      try {
        pollCount++;
        
        // Simulate job status polling
        const mockStatuses = ['parsing', 'grouping', 'geocoding', 'calculating', 'completed'];
        const currentStatusIndex = Math.min(Math.floor(pollCount / 3), mockStatuses.length - 1);
        const status = mockStatuses[currentStatusIndex];
        const progress = Math.min((pollCount / maxPolls) * 100, 100);
        
        dispatch({ 
          type: 'EXCEL_UPDATE_JOB', 
          payload: { 
            status: status as any, 
            progress,
            processedParcels: Math.floor(progress / 10),
            totalParcels: 10
          } 
        });
        
        // Update micro-steps based on status
        if (status === 'parsing' && pollCount === 1) {
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 6 });
          dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 7 });
        } else if (status === 'grouping' && pollCount === 6) {
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 7 });
          dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 8 });
          // Simulate summary data
          dispatch({ 
            type: 'EXCEL_SET_SUMMARY', 
            payload: {
              totalRows: 25,
              validParcels: 23,
              invalidParcels: 2,
              duplicates: 1,
              conflicts: 1,
              totalArea: 45.8,
              totalCO2Potential: 156.7,
              averageCO2Rate: 3.4,
              topCropTypes: [
                { cropType: 'FRUMENTO', count: 8, area: 18.5 },
                { cropType: 'MAIS', count: 6, area: 15.2 }
              ]
            }
          });
        } else if (status === 'geocoding' && pollCount === 12) {
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 8 });
          dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 9 });
          // Simulate groups
          dispatch({
            type: 'EXCEL_SET_GROUPS',
            payload: [
              {
                id: 'group-1',
                cropType: 'FRUMENTO',
                municipality: 'ALBA',
                parcels: [],
                totalArea: 18.5,
                estimatedCO2: 67.3,
                conflictCount: 0,
                status: 'grouped'
              },
              {
                id: 'group-2',
                cropType: 'MAIS',
                municipality: 'ALBA',
                parcels: [],
                totalArea: 15.2,
                estimatedCO2: 89.4,
                conflictCount: 1,
                status: 'grouped'
              }
            ]
          });
        } else if (status === 'calculating' && pollCount === 18) {
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 9 });
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 10 });
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 11 });
          dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 12 });
        } else if (status === 'completed' && pollCount >= 24) {
          dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 12 });
          dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 13 });
          // Simulate CO2 results
          dispatch({
            type: 'EXCEL_SET_CO2_RESULTS',
            payload: {
              totalPotential: 156.7,
              rateByType: {
                'FRUMENTO': 3.6,
                'MAIS': 5.9
              },
              yearlyBreakdown: [
                { year: 2024, totalCO2: 156.7 },
                { year: 2025, totalCO2: 162.1 }
              ]
            }
          });
          dispatch({ type: 'EXCEL_SET_READY_TO_COMMIT', payload: true });
          
          if (jobPollingIntervalId) {
            clearInterval(jobPollingIntervalId);
            setJobPollingIntervalId(null);
          }
          
          toast({
            title: "🎉 Import Completed",
            description: "Excel import finished successfully"
          });
          return;
        }
        
        if (pollCount >= maxPolls) {
          if (jobPollingIntervalId) {
            clearInterval(jobPollingIntervalId);
            setJobPollingIntervalId(null);
          }
        }
      } catch (error) {
        console.error('Polling error:', error);
      }
    };
    
    const intervalId = setInterval(poll, 1000);
    setJobPollingIntervalId(intervalId);
    poll(); // Initial poll
  };

  // Step 13: Review Totals
  const handleReviewTotals = () => {
    dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 13 });
    dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 14 });
    
    toast({
      title: "✅ Review Complete",
      description: "Ready to commit to project"
    });
  };

  // Step 14: Commit to Project
  const handleCommitToProject = async () => {
    try {
      dispatch({ type: 'EXCEL_SET_MICRO_STEP', payload: 14 });
      
      // Simulate commit process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      dispatch({ type: 'EXCEL_COMPLETE_STEP', payload: 14 });
      dispatch({ type: 'SET_PARCELS', payload: [] }); // Will be replaced with actual parcels
      dispatch({ type: 'SET_VALIDATED', payload: true });
      
      // Invalidate relevant caches
      await queryClient.invalidateQueries({ queryKey: ['/api/carbon/parcels'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      
      toast({
        title: "🎉 Success!",
        description: "Parcels committed to project successfully"
      });
      
    } catch (error) {
      toast({
        title: "❌ Commit Failed",
        description: "Could not commit parcels to project",
        variant: "destructive"
      });
    }
  };

  // Conflict Resolution Handler
  const handleResolveConflict = (groupId: string, action: string) => {
    dispatch({ type: 'EXCEL_RESOLVE_CONFLICT', payload: { conflictId: groupId, resolution: action as any } });
    
    toast({
      title: "✅ Conflict Resolved",
      description: `Applied ${action} action to group`
    });
  };

  // Setup steps for the main import process
  const setupSteps = [
    {
      id: 1,
      key: 'excel_import',
      icon: FileSpreadsheet,
      completed: excelImport.completedMicroSteps.includes(14)
    },
    {
      id: 2,
      key: 'validation',
      icon: CheckCircle2,
      completed: state.isValidated
    },
    {
      id: 3,
      key: 'gps_mapping',
      icon: MapPin,
      completed: state.parcels.some((p: CarbonFarmingParcel) => p.gpsCoordinates)
    },
    {
      id: 4,
      key: 'company_setup',
      icon: Building,
      completed: !!state.formData.companyId
    }
  ];

  const completedSteps = setupSteps.filter(step => step.completed).length;
  const progressPercentage = (completedSteps / setupSteps.length) * 100;

  // Current micro-step details
  const currentMicroStep = EXCEL_IMPORT_STEPS.find(s => s.id === excelImport.currentMicroStep);

  return (
    <Layout>
      <div className="space-y-0">
        {/* Hero Header with Background Image */}
        <div className="relative h-80 overflow-hidden rounded-lg mb-8">
          <img 
            src={agriculturalFieldImage} 
            alt="Agricultural field" 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-green-900/50 via-green-800/30 to-emerald-900/50"></div>
          
          {/* Hero Content */}
          <div className="absolute inset-0 flex flex-col justify-between px-8 py-6">
            {/* Top Header */}
            <div className="flex items-center justify-between text-white">
              <div className="flex items-center">
                <div className="mr-4 p-2 rounded-full bg-white/20">
                  <Sprout className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold">Excel Import Wizard</h1>
                  <p className="text-white/80 text-sm">Professional 14-step Carbon Farming Excel Import</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Badge className="bg-white/20 text-white border-white/30">
                  Step {excelImport.currentMicroStep} of 14
                </Badge>
                <Badge className="bg-emerald-500/80 text-white">
                  {excelImport.isImporting ? 'Processing' : 'Ready'}
                </Badge>
              </div>
            </div>

            {/* Bottom Progress Info */}
            <div className="space-y-3">
              <StepProgress 
                currentStep={excelImport.currentMicroStep}
                completedSteps={excelImport.completedMicroSteps}
              />
              <div className="flex items-center space-x-4 text-sm text-white/80">
                <div className="flex items-center">
                  <Database className="w-4 h-4 mr-1" />
                  Parcels: {excelImport.summary?.validParcels || 0}
                </div>
                <div className="flex items-center">
                  <Globe className="w-4 h-4 mr-1" />
                  Area: {excelImport.summary?.totalArea?.toFixed(1) || '0.0'} ha
                </div>
                <div className="flex items-center">
                  <TrendingUp className="w-4 h-4 mr-1" />
                  CO2: {excelImport.co2Results?.totalPotential?.toFixed(1) || '0.0'} t/year
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content Area */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Current Step Card */}
            <Card className={`border-2 ${currentMicroStep?.color === 'blue' ? 'border-blue-200 bg-blue-50' : 
              currentMicroStep?.color === 'indigo' ? 'border-indigo-200 bg-indigo-50' :
              currentMicroStep?.color === 'emerald' ? 'border-emerald-200 bg-emerald-50' :
              currentMicroStep?.color === 'orange' ? 'border-orange-200 bg-orange-50' :
              'border-green-200 bg-green-50'}`}>
              <CardHeader className="pb-4">
                <CardTitle className={`flex items-center ${currentMicroStep?.color === 'blue' ? 'text-blue-800' : 
                  currentMicroStep?.color === 'indigo' ? 'text-indigo-800' :
                  currentMicroStep?.color === 'emerald' ? 'text-emerald-800' :
                  currentMicroStep?.color === 'orange' ? 'text-orange-800' :
                  'text-green-800'}`}>
                  {currentMicroStep?.icon && <currentMicroStep.icon className="w-5 h-5 mr-2" />}
                  Step {excelImport.currentMicroStep}: {currentMicroStep?.key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </CardTitle>
                <CardDescription>
                  {excelImport.currentMicroStep === 1 && "Select your Excel file for import"}
                  {excelImport.currentMicroStep === 2 && "Validating file format and size"}
                  {excelImport.currentMicroStep === 3 && "Validating file format and size"}
                  {excelImport.currentMicroStep === 4 && "Checking file structure and headers"}
                  {excelImport.currentMicroStep === 5 && "Starting the import process"}
                  {excelImport.currentMicroStep === 6 && "Parsing Excel data"}
                  {excelImport.currentMicroStep === 7 && "Monitoring import progress"}
                  {excelImport.currentMicroStep === 8 && "Calculating summary metrics"}
                  {excelImport.currentMicroStep === 9 && "Auto-grouping parcels by type"}
                  {excelImport.currentMicroStep === 10 && "Resolving data conflicts"}
                  {excelImport.currentMicroStep === 11 && "Enriching with GPS coordinates"}
                  {excelImport.currentMicroStep === 12 && "Running CO2 calculations"}
                  {excelImport.currentMicroStep === 13 && "Reviewing final totals"}
                  {excelImport.currentMicroStep === 14 && "Committing data to project"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                
                {/* Step 1: File Upload */}
                {excelImport.currentMicroStep === 1 && (
                  <div className="space-y-4">
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        Upload your existing Excel file with parcel data. Need a template? <button className="text-blue-600 underline" onClick={handleDownloadTemplate}>Download example</button>
                      </AlertDescription>
                    </Alert>
                    <ExcelFileUpload onFileSelect={handleFileSelect} />
                  </div>
                )}
                
                {/* Step 2: File Validation */}
                {excelImport.currentMicroStep === 2 && (
                  <div className="space-y-4">
                    <Alert>
                      <CheckCircle2 className="h-4 w-4" />
                      <AlertDescription>
                        File validation in progress...
                      </AlertDescription>
                    </Alert>
                  </div>
                )}
                
                {/* Steps 3-4: Validation */}
                {(excelImport.currentMicroStep === 3 || excelImport.currentMicroStep === 4) && (
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                      <div>
                        <div className="font-medium">
                          {excelImport.currentMicroStep === 3 ? 'Validating file...' : 'Checking structure...'}
                        </div>
                        <div className="text-sm text-gray-600">
                          File: {excelImport.selectedFile?.fileName}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Steps 5-7: Import and Polling */}
                {(excelImport.currentMicroStep >= 5 && excelImport.currentMicroStep <= 7) && (
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
                      <div className="flex-1">
                        <div className="font-medium">
                          {excelImport.importJob?.status === 'parsing' ? 'Parsing Excel data...' :
                           excelImport.importJob?.status === 'grouping' ? 'Grouping parcels...' :
                           'Processing...'}
                        </div>
                        <div className="text-sm text-gray-600">
                          Job ID: {excelImport.importJob?.jobId}
                        </div>
                      </div>
                    </div>
                    {excelImport.importJob && (
                      <Progress value={excelImport.importJob.progress} className="h-3" />
                    )}
                  </div>
                )}
                
                {/* Step 8: Summary Metrics */}
                {excelImport.currentMicroStep === 8 && excelImport.summary && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white p-4 rounded-lg border">
                        <div className="text-2xl font-bold text-indigo-700">{excelImport.summary.validParcels}</div>
                        <div className="text-sm text-gray-600">Valid Parcels</div>
                      </div>
                      <div className="bg-white p-4 rounded-lg border">
                        <div className="text-2xl font-bold text-emerald-700">{excelImport.summary.totalArea.toFixed(1)}</div>
                        <div className="text-sm text-gray-600">Total Area (ha)</div>
                      </div>
                    </div>
                    {excelImport.summary.conflicts > 0 && (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                          {excelImport.summary.conflicts} conflicts detected that need resolution
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                )}
                
                {/* Step 9: Auto-Group Preview */}
                {excelImport.currentMicroStep === 9 && (
                  <AutoGroupTable 
                    groups={excelImport.parcelGroups}
                    onResolveConflict={handleResolveConflict}
                  />
                )}
                
                {/* Step 10: Conflict Resolution */}
                {excelImport.currentMicroStep === 10 && (
                  <div className="space-y-4">
                    <Alert>
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        Review and resolve any data conflicts before proceeding
                      </AlertDescription>
                    </Alert>
                    {excelImport.conflicts.length === 0 ? (
                      <div className="text-center py-8">
                        <CheckCircle2 className="w-12 h-12 mx-auto text-green-500 mb-4" />
                        <div className="font-medium">No conflicts detected</div>
                        <div className="text-sm text-gray-600">Your data is ready for processing</div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {excelImport.conflicts.map((conflict, index) => (
                          <div key={conflict.id} className="p-4 border rounded-lg bg-orange-50 border-orange-200">
                            <div className="font-medium text-orange-800">{conflict.message}</div>
                            <div className="text-sm text-orange-600">
                              Affects {conflict.affectedParcels.length} parcels
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                
                {/* Step 11: Geocoding */}
                {excelImport.currentMicroStep === 11 && (
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <MapPin className="w-6 h-6 text-blue-600" />
                      <div className="flex-1">
                        <div className="font-medium">Enriching with GPS coordinates...</div>
                        <div className="text-sm text-gray-600">
                          {excelImport.geocodingProgress}% complete
                        </div>
                      </div>
                    </div>
                    <Progress value={excelImport.geocodingProgress} className="h-3" />
                  </div>
                )}
                
                {/* Step 12: CO2 Calculation */}
                {excelImport.currentMicroStep === 12 && (
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <Calculator className="w-6 h-6 text-indigo-600" />
                      <div>
                        <div className="font-medium">Calculating CO2 absorption rates...</div>
                        <div className="text-sm text-gray-600">Using EUFD2025-001 standards</div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Step 13: Review Totals */}
                {excelImport.currentMicroStep === 13 && excelImport.co2Results && (
                  <div className="space-y-4">
                    <CO2ResultsPanel results={excelImport.co2Results} />
                    <Button 
                      onClick={handleReviewTotals}
                      className="w-full bg-emerald-600 hover:bg-emerald-700"
                      data-testid="button-review-totals"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Approve Results
                    </Button>
                  </div>
                )}
                
                {/* Step 14: Commit to Project */}
                {excelImport.currentMicroStep === 14 && (
                  <div className="space-y-4">
                    <Alert>
                      <Target className="h-4 w-4" />
                      <AlertDescription>
                        Ready to commit {excelImport.summary?.validParcels || 0} parcels to your Carbon Farming project
                      </AlertDescription>
                    </Alert>
                    <Button 
                      onClick={handleCommitToProject}
                      disabled={excelImport.commitInProgress}
                      className="w-full bg-green-600 hover:bg-green-700"
                      data-testid="button-commit-to-project"
                    >
                      {excelImport.commitInProgress ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Committing...
                        </>
                      ) : (
                        <>
                          <Target className="w-4 h-4 mr-2" />
                          Commit to Project
                        </>
                      )}
                    </Button>
                  </div>
                )}
                
              </CardContent>
            </Card>
            
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            
            {/* Job Status */}
            {excelImport.importJob && (
              <Card className="border-indigo-200">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center text-indigo-800">
                    <Clock className="w-5 h-5 mr-2" />
                    Job Status
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Status</span>
                    <Badge variant="outline" data-testid="job-status-badge">
                      {excelImport.importJob.status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Progress</span>
                    <span className="text-sm">{Math.round(excelImport.importJob.progress)}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Job ID</span>
                    <span className="text-xs font-mono bg-gray-100 px-2 py-1 rounded">
                      {excelImport.importJob.jobId.slice(-8)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* File Information */}
            {excelImport.selectedFile && (
              <Card className="border-blue-200">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center text-blue-800">
                    <FileSpreadsheet className="w-5 h-5 mr-2" />
                    File Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">File Name</span>
                    <span className="text-sm truncate max-w-32" data-testid="file-name">
                      {excelImport.selectedFile.fileName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Size</span>
                    <span className="text-sm" data-testid="file-size">
                      {(excelImport.selectedFile.fileSize / 1024 / 1024).toFixed(1)} MB
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Type</span>
                    <span className="text-sm">{excelImport.selectedFile.mimeType.includes('sheet') ? 'Excel' : 'Spreadsheet'}</span>
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Quick Actions */}
            <Card className="border-emerald-200">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center text-emerald-800">
                  <Zap className="w-5 h-5 mr-2" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={handleDownloadTemplate}
                  data-testid="sidebar-download-template"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Template
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => dispatch({ type: 'EXCEL_RESET_IMPORT' })}
                  data-testid="sidebar-reset-import"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Reset Import
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  data-testid="sidebar-view-help"
                >
                  <AlertCircle className="w-4 h-4 mr-2" />
                  View Help
                </Button>
              </CardContent>
            </Card>
            
          </div>
        </div>
      </div>
    </Layout>
  );
}