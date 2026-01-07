import { useState, useRef, useMemo } from "react";
import { Upload, Plus, Save, Trash2, AlertCircle, CheckCircle2, Download, UserPlus, Check, TreeDeciduous, Loader2, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecognitionBadge } from "@/components/RecognitionBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { EUFD_2025_001_CATALOG } from "@shared/EUFD-FINAL-NOV-2025";
import { TreeInputSection } from "@/components/TreeInputSection";
import { apiRequest } from "@/lib/queryClient";
import { formatLocalDate } from "@/lib/utils";
import { EXCLUSION_MESSAGES, OCCUPATION_CODES, type ExclusionReasonCode } from "@shared/mappings/occupationCodes";

// Helper: Format text like a normal letter (first letter uppercase, rest lowercase)
const formatAsProperCase = (text: string | null | undefined): string => {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
};

interface ParcelRow {
  id: string;
  comune: string;
  provincia?: string;
  foglio: string;
  particella: string;
  cropKey: string | null;
  cropName: string;
  surfaceHa: number;
  co2Absorption: number;
  isMatched: boolean;
  isManual?: boolean;
  createdAt?: string;
  editedAt?: string;
  editedBy?: string;
  userEdited?: boolean;
  updatedAt?: string;
  rowNumber: number;
  occupationCode?: string;
  
  // ✅ NEW: Multi-layer recognition diagnostics
  recognitionConfidence?: number;
  recognitionStrategy?: string;
  recognitionDetail?: string | null;
  exclusionReason?: string | null;
  reasonCode?: import('@shared/mappings/occupationCodes').ExclusionReasonCode;
  normalizedCropValue?: string | null;
  requiresDisambiguation?: boolean;
  
  // ✅ Excel original values for tooltips
  originalMacrouso?: string | null;
  originalOccupation?: string | null;
}

interface EditingRow extends Partial<ParcelRow> {
  id?: string;
  occupationCode?: string;
}

interface SimpleParcelImportProps {
  projectId: string;
  currentLanguage?: 'it' | 'en';
}

export function SimpleParcelImport({ projectId, currentLanguage = 'en' }: SimpleParcelImportProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [editingRow, setEditingRow] = useState<EditingRow | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [surfaceInput, setSurfaceInput] = useState<string>('');
  const [deleteRowId, setDeleteRowId] = useState<string | null>(null);
  const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
  const [showTreeDialog, setShowTreeDialog] = useState(false);
  const [selectedTreeCrop, setSelectedTreeCrop] = useState<string>('');
  const [isSavingTree, setIsSavingTree] = useState(false);
  const [treeFormData, setTreeFormData] = useState({
    cultivationType: '',
    superficie: 0,
    plantCount: 0
  });
  
  // ✅ FILTER STATES (NEW)
  const [filterFoglio, setFilterFoglio] = useState('');
  const [filterParticella, setFilterParticella] = useState('');
  const [filterCrop, setFilterCrop] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch existing rows
  const { data: rowsData, isLoading } = useQuery({
    queryKey: [`/api/carbon-farming/import-rows/${projectId}`],
    queryFn: async () => {
      const response = await fetch(`/api/carbon-farming/import-rows/${projectId}`);
      if (!response.ok) throw new Error('Failed to fetch rows');
      return response.json();
    },
    enabled: !!projectId
  });

  const rows: ParcelRow[] = rowsData?.rows || [];
  
  // ✅ FILTERED ROWS (NEW)
  const filteredRows = useMemo(() => {
    return rows.filter(row => {
      const matchesFoglio = !filterFoglio || row.foglio.toLowerCase().includes(filterFoglio.toLowerCase());
      const matchesParticella = !filterParticella || row.particella.toLowerCase().includes(filterParticella.toLowerCase());
      const matchesCrop = !filterCrop || row.cropName.toLowerCase().includes(filterCrop.toLowerCase());
      
      return matchesFoglio && matchesParticella && matchesCrop;
    });
  }, [rows, filterFoglio, filterParticella, filterCrop]);
  
  // Calculate M-numbers for manually added rows (rowNumber = 0)
  const manualRowCounter = useMemo(() => {
    let counter = 0;
    const mapping: Record<string, string> = {};
    rows.forEach(row => {
      if (row.rowNumber === 0) {
        counter++;
        mapping[row.id] = `M${counter}`;
      }
    });
    return mapping;
  }, [rows]);

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('excel', file);
      
      const response = await fetch(`/api/carbon-farming/import-rows/${projectId}`, {
        method: 'POST',
        body: formData,
        credentials: 'include'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: currentLanguage === 'it' ? "✅ Import Riuscito" : "✅ Import Success",
        description: currentLanguage === 'it' 
          ? `Importate ${data.rows.length} righe. ${data.metadata.matchedCrops} crops riconosciute, ${data.metadata.unmatchedCrops} da mappare manualmente.`
          : `Imported ${data.rows.length} rows. ${data.metadata.matchedCrops} crops matched, ${data.metadata.unmatchedCrops} need manual mapping.`
      });
      // ✅ FIX: Auto-refresh imported data (use template string format)
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-farming-projects', projectId, 'parcels'] });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    onError: (error: Error) => {
      toast({
        title: currentLanguage === 'it' ? "❌ Upload Fallito" : "❌ Upload Failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // ✅ NEW: Re-process rows mutation
  const reprocessMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/carbon-farming/reprocess-rows/${projectId}`, {
        method: 'POST',
        credentials: 'include'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Re-processing failed');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: currentLanguage === 'it' ? "✅ Rianalisi Completata" : "✅ Re-Analysis Complete",
        description: currentLanguage === 'it' 
          ? `${data.summary.improved} righe migliorate, ${data.summary.updated} aggiornate, ${data.summary.unchanged} invariate.`
          : `${data.summary.improved} rows improved, ${data.summary.updated} updated, ${data.summary.unchanged} unchanged.`
      });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
    },
    onError: (error: Error) => {
      toast({
        title: currentLanguage === 'it' ? "❌ Rianalisi Fallita" : "❌ Re-Analysis Failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Update row mutation
  const updateMutation = useMutation({
    mutationFn: async ({ rowId, updates }: { rowId: string; updates: Partial<ParcelRow> }) => {
      const response = await fetch(`/api/carbon-farming/import-row/${rowId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Update failed');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: currentLanguage === 'it' ? "✅ Riga aggiornata" : "✅ Row updated" });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
      setEditingRow(null);
    }
  });

  // Add new row mutation
  const addMutation = useMutation({
    mutationFn: async (newRow: Partial<ParcelRow>) => {
      const response = await fetch(`/api/carbon-farming/import-row/${projectId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRow),
        credentials: 'include'
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Add failed');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: currentLanguage === 'it' ? "✅ Riga aggiunta" : "✅ Row added" });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
      setIsAddingNew(false);
      setEditingRow(null);
      setSurfaceInput('');
    },
    onError: (error: Error) => {
      toast({
        title: currentLanguage === 'it' ? "❌ Errore" : "❌ Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Delete row mutation
  const deleteMutation = useMutation({
    mutationFn: async (rowId: string) => {
      const response = await fetch(`/api/carbon-farming/import-row/${rowId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Delete failed');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: currentLanguage === 'it' ? "✅ Riga eliminata" : "✅ Row deleted" });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
    },
    onError: (error: Error) => {
      toast({ 
        title: currentLanguage === 'it' ? "❌ Errore" : "❌ Error",
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  // Delete ALL rows mutation
  const deleteAllMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/carbon-farming/import-rows/${projectId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Delete all failed');
      return response.json();
    },
    onSuccess: () => {
      toast({ 
        title: currentLanguage === 'it' ? "✅ Tutte le righe eliminate" : "✅ All rows deleted",
        description: currentLanguage === 'it' ? "Totali progetto azzerati" : "Project totals reset to zero"
      });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
    },
    onError: (error: Error) => {
      toast({ 
        title: currentLanguage === 'it' ? "❌ Errore" : "❌ Error",
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  // 🎯 Confirm low-confidence match mutation
  const confirmMutation = useMutation({
    mutationFn: async (rowId: string) => {
      const response = await fetch(`/api/carbon-farming/import-row/${rowId}/confirm`, {
        method: 'PATCH',
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Confirmation failed');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: currentLanguage === 'it' ? "✅ Match confermato" : "✅ Match confirmed" });
      queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
    },
    onError: (error: Error) => {
      toast({ 
        title: currentLanguage === 'it' ? "❌ Errore" : "❌ Error",
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Validate file type
      if (!file.name.match(/\.(xlsx|xls)$/i)) {
        toast({
          title: currentLanguage === 'it' ? "❌ File Non Valido" : "❌ Invalid File",
          description: currentLanguage === 'it' ? "Seleziona un file Excel (.xlsx o .xls)" : "Please select an Excel file (.xlsx or .xls)",
          variant: "destructive"
        });
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const handleUpload = () => {
    if (selectedFile) {
      uploadMutation.mutate(selectedFile);
    }
  };

  const handleReprocess = () => {
    reprocessMutation.mutate();
  };

  const handleEditRow = (row: ParcelRow) => {
    setEditingRow(row);
    setIsAddingNew(false);
  };

  const handleSaveEdit = () => {
    if (editingRow && editingRow.id) {
      updateMutation.mutate({
        rowId: editingRow.id,
        updates: {
          comune: editingRow.comune,
          foglio: editingRow.foglio,
          particella: editingRow.particella,
          cropKey: editingRow.cropKey || null,
          surfaceHa: editingRow.surfaceHa || 0
        }
      });
    }
  };

  const handleAddNew = () => {
    setIsAddingNew(true);
    setSurfaceInput('');
    setEditingRow({
      comune: '',
      provincia: '',
      foglio: '',
      particella: '',
      occupationCode: '',
      surfaceHa: undefined
    });
  };

  const handleSaveNew = () => {
    if (!editingRow) return;
    
    // Validation
    if (!editingRow.comune?.trim()) {
      toast({
        title: currentLanguage === 'it' ? "❌ Campo Richiesto" : "❌ Required Field",
        description: currentLanguage === 'it' ? "Inserisci il Comune" : "Enter Comune",
        variant: "destructive"
      });
      return;
    }
    
    if (!editingRow.foglio?.trim()) {
      toast({
        title: currentLanguage === 'it' ? "❌ Campo Richiesto" : "❌ Required Field",
        description: currentLanguage === 'it' ? "Inserisci il Foglio" : "Enter Foglio",
        variant: "destructive"
      });
      return;
    }
    
    if (!editingRow.particella?.trim()) {
      toast({
        title: currentLanguage === 'it' ? "❌ Campo Richiesto" : "❌ Required Field",
        description: currentLanguage === 'it' ? "Inserisci la Particelle" : "Enter Particelle",
        variant: "destructive"
      });
      return;
    }
    
    if (!editingRow.occupationCode) {
      toast({
        title: currentLanguage === 'it' ? "❌ Campo Richiesto" : "❌ Required Field",
        description: currentLanguage === 'it' ? "Seleziona una Coltura" : "Select a Crop",
        variant: "destructive"
      });
      return;
    }
    
    if (!editingRow.surfaceHa || editingRow.surfaceHa <= 0) {
      toast({
        title: currentLanguage === 'it' ? "❌ Campo Richiesto" : "❌ Required Field",
        description: currentLanguage === 'it' ? "Inserisci una Superficie valida (> 0)" : "Enter valid Surface (> 0)",
        variant: "destructive"
      });
      return;
    }
    
    addMutation.mutate({
      comune: editingRow.comune,
      provincia: editingRow.provincia,
      foglio: editingRow.foglio,
      particella: editingRow.particella,
      occupationCode: editingRow.occupationCode,
      surfaceHa: editingRow.surfaceHa
    });
  };

  const handleCancelEdit = () => {
    setEditingRow(null);
    setIsAddingNew(false);
    setSurfaceInput('');
  };

  // ✅ CROP OPTIONS: For editing existing rows (EUFD keys like "bambu")
  const cropOptions = useMemo(() => {
    return EUFD_2025_001_CATALOG.map(crop => ({
      value: crop.key,
      label: crop.italianName
    }));
  }, []);

  // ✅ OCCUPATION OPTIONS: For adding new rows (occupation codes like "422 - Bambù")
  const occupationOptions = useMemo(() => {
    return Object.entries(OCCUPATION_CODES)
      .filter(([_, entry]) => entry.eufdCode !== 'excluded')
      .map(([code, entry]) => ({
        value: code,
        label: `${code} - ${entry.description}`
      }))
      .sort((a, b) => parseInt(a.value) - parseInt(b.value));
  }, []);

  // Calculate CO2 for a given crop and surface
  const calculateCO2 = (cropKey: string | null, surfaceHa: number): number => {
    if (!cropKey || !surfaceHa) return 0;
    const crop = EUFD_2025_001_CATALOG.find(c => c.key === cropKey);
    if (!crop) return 0;
    return crop.baseRateTons * surfaceHa;
  };

  // Calculate totals
  const totals = useMemo(() => {
    const totalSurface = rows.reduce((sum, row) => sum + (row.surfaceHa || 0), 0);
    const totalCO2 = rows.reduce((sum, row) => sum + (row.co2Absorption || 0), 0);
    const matchedCount = rows.filter(r => r.isMatched).length;
    return { totalSurface, totalCO2, matchedCount, totalRows: rows.length };
  }, [rows]);

  return (
    <div className="space-y-6">
      
      {/* Two-Card Layout: Excel Upload + Tree Configuration */}
      <div className="grid grid-cols-2 gap-6">
        
        {/* Excel Upload Card */}
        <Card className={`relative ${uploadMutation.isPending ? 'overflow-visible' : 'overflow-hidden'}`}>
          {uploadMutation.isPending && (
            <div className="absolute inset-0 bg-blue-600/10 backdrop-blur-sm z-10 flex items-center justify-center py-12">
              <div className="bg-white rounded-lg shadow-xl p-8 flex flex-col items-center gap-4 animate-in fade-in zoom-in duration-300">
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                  <Upload className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-blue-600 animate-pulse" />
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-blue-600 mb-1">
                    {currentLanguage === 'it' ? 'Caricamento in corso...' : 'Uploading...'}
                  </p>
                  <p className="text-sm text-gray-600">
                    {currentLanguage === 'it' ? 'Elaborazione delle parcelle. Attendere prego.' : 'Processing parcels. Please wait.'}
                  </p>
                </div>
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
              </div>
            </div>
          )}
          <CardHeader>
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Upload className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <CardTitle className="text-lg">{currentLanguage === 'it' ? 'Carica File Excel' : 'Upload Excel File'}</CardTitle>
                <CardDescription className="mt-1">
                  {currentLanguage === 'it' ? 'Importa parcelle da foglio Excel' : 'Import parcels from Excel sheet'}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-excel-file"
              />
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-10 px-3 py-2 border border-blue-300 rounded-md bg-white hover:bg-blue-50 cursor-pointer flex items-center text-blue-600 font-medium transition-colors"
                data-testid="button-select-file"
              >
                <Upload className="h-4 w-4 mr-2 flex-shrink-0" />
                <span className="truncate">
                  {selectedFile ? selectedFile.name : (currentLanguage === 'it' ? 'Seleziona File' : 'Select File')}
                </span>
              </div>
              <Button
                onClick={handleUpload}
                disabled={!selectedFile || uploadMutation.isPending}
                data-testid="button-upload-excel"
              >
                {uploadMutation.isPending ? (currentLanguage === 'it' ? 'Caricamento...' : 'Uploading...') : (currentLanguage === 'it' ? 'Carica' : 'Upload')}
              </Button>
            </div>
            {selectedFile && !uploadMutation.isPending && (
              <p className="text-sm text-emerald-600 font-medium">
                {currentLanguage === 'it' ? 'Selezionato' : 'Selected'}: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(2)} KB)
              </p>
            )}
            
            {!selectedFile && rowsData?.batch && (
              <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-md">
                <div className="flex items-center gap-2 flex-1">
                  <CheckCircle2 className="h-4 w-4 text-blue-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-blue-900 truncate">
                      {rowsData.batch.fileName}
                    </p>
                    <p className="text-xs text-blue-700">
                      {currentLanguage === 'it' ? 'Caricato' : 'Uploaded'}: {formatLocalDate(rowsData.batch.uploadedAt)}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.location.href = `/api/carbon-farming/download-excel/${projectId}`}
                  className="ml-4 flex-shrink-0"
                  data-testid="button-download-excel"
                >
                  <Download className="h-4 w-4 mr-2" />
                  {currentLanguage === 'it' ? 'Scarica' : 'Download'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tree Configuration Card */}
        <Card 
          className="cursor-pointer transition-all hover:shadow-lg hover:border-emerald-300 group"
          onClick={() => setShowTreeDialog(true)}
        >
          <CardHeader>
            <div className="flex items-start gap-3">
              <div className="p-2 bg-emerald-100 rounded-lg group-hover:bg-emerald-200 transition-colors">
                <TreeDeciduous className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <CardTitle className="text-lg">{currentLanguage === 'it' ? 'Configura Alberi' : 'Configure Trees'}</CardTitle>
                <CardDescription className="mt-1">
                  {currentLanguage === 'it' ? 'Per colture con piante singole' : 'For per-plant crops'}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground space-y-2">
              <p>{currentLanguage === 'it' ? 'Configura colture arboree come:' : 'Configure tree crops like:'}</p>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>{currentLanguage === 'it' ? 'Olivo, Cacao, Eucalipto, Frutteto (Melo, Pero, Ciliegio, etc.)' : 'Olive, Cacao, Eucalyptus, Orchard (Apple, Pear, Cherry, etc.)'}</li>
                <li>{currentLanguage === 'it' ? 'Inserisci conteggio diretto o calcolo da spaziatura' : 'Enter direct count or calculate from spacing'}</li>
              </ul>
              <Button 
                variant="outline" 
                className="w-full mt-4 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowTreeDialog(true);
                }}
                data-testid="button-configure-trees"
              >
                <TreeDeciduous className="h-4 w-4 mr-2" />
                {currentLanguage === 'it' ? 'Apri Configurazione' : 'Open Configuration'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Summary Stats */}
      {rows.length > 0 && (
        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{totals.totalRows}</div>
              <p className="text-sm text-muted-foreground">{currentLanguage === 'it' ? 'Righe Totali' : 'Total Rows'}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-emerald-600">{totals.matchedCount}</div>
              <p className="text-sm text-muted-foreground">{currentLanguage === 'it' ? 'Crops Riconosciute' : 'Crops Matched'}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{totals.totalSurface.toFixed(2)} ha</div>
              <p className="text-sm text-muted-foreground">{currentLanguage === 'it' ? 'Superficie Totale' : 'Total Surface'}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{totals.totalCO2.toFixed(2)} t</div>
              <p className="text-sm text-muted-foreground">CO₂ {currentLanguage === 'it' ? 'Totale' : 'Total'}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Parcels Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{currentLanguage === 'it' ? 'Parcelle' : 'Parcels'}</CardTitle>
            <div className="flex gap-2">
              {rows.length > 0 && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setShowDeleteAllDialog(true)}
                  data-testid="button-delete-all-rows"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {currentLanguage === 'it' ? 'Elimina Tutto' : 'Delete All'}
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleAddNew}
                disabled={isAddingNew}
                data-testid="button-add-row"
              >
                <Plus className="h-4 w-4 mr-2" />
                {currentLanguage === 'it' ? 'Aggiungi Riga' : 'Add Row'}
              </Button>
            </div>
          </div>
        </CardHeader>
        
        {/* ✅ FILTER SECTION (NEW) */}
        {rows.length > 0 && (
          <div className="px-6 pt-4 pb-2 border-b bg-gray-50/50">
            <div className="grid grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-700 mb-1 block">
                  {currentLanguage === 'it' ? 'Filtra Foglio' : 'Filter Foglio'}
                </label>
                <Input
                  placeholder={currentLanguage === 'it' ? 'es. 5' : 'e.g. 5'}
                  value={filterFoglio}
                  onChange={(e) => setFilterFoglio(e.target.value)}
                  className="h-9"
                  data-testid="filter-foglio"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 mb-1 block">
                  {currentLanguage === 'it' ? 'Filtra Particella' : 'Filter Particella'}
                </label>
                <Input
                  placeholder={currentLanguage === 'it' ? 'es. 123' : 'e.g. 123'}
                  value={filterParticella}
                  onChange={(e) => setFilterParticella(e.target.value)}
                  className="h-9"
                  data-testid="filter-particella"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 mb-1 block">
                  {currentLanguage === 'it' ? 'Filtra Crop' : 'Filter Crop'}
                </label>
                <Input
                  placeholder={currentLanguage === 'it' ? 'es. oliveto' : 'e.g. oliveto'}
                  value={filterCrop}
                  onChange={(e) => setFilterCrop(e.target.value)}
                  className="h-9"
                  data-testid="filter-crop"
                />
              </div>
              <div className="flex items-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilterFoglio('');
                    setFilterParticella('');
                    setFilterCrop('');
                  }}
                  className="h-9 w-full"
                  data-testid="button-clear-filters"
                >
                  {currentLanguage === 'it' ? 'Cancella' : 'Clear'}
                </Button>
              </div>
            </div>
            {(filterFoglio || filterParticella || filterCrop) && (
              <p className="text-xs text-blue-600 mt-2 font-medium">
                {currentLanguage === 'it' ? 'Mostrando' : 'Showing'} {filteredRows.length} {currentLanguage === 'it' ? 'di' : 'of'} {rows.length} {currentLanguage === 'it' ? 'parcelle' : 'parcels'}
              </p>
            )}
          </div>
        )}
        
        <CardContent>
          {isLoading ? (
            <p className="text-center py-8 text-blue-600 font-medium">{currentLanguage === 'it' ? 'Caricamento...' : 'Loading...'}</p>
          ) : rows.length === 0 ? (
            <p className="text-center py-8 text-orange-600 font-medium">
              {currentLanguage === 'it' ? 'Nessuna parcella ancora. Carica un file Excel per iniziare.' : 'No parcels yet. Upload an Excel file to get started.'}
            </p>
          ) : (
            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-white shadow-sm">
                  <TableRow>
                    <TableHead className="bg-white">#</TableHead>
                    <TableHead className="bg-white">Comune</TableHead>
                    <TableHead className="bg-white">Foglio</TableHead>
                    <TableHead className="bg-white">Particelle</TableHead>
                    <TableHead className="bg-white">Crop</TableHead>
                    <TableHead className="bg-white">{currentLanguage === 'it' ? 'Riconoscimento' : 'Recognition'}</TableHead>
                    <TableHead className="bg-white">{currentLanguage === 'it' ? 'Superficie (ha)' : 'Surface (ha)'}</TableHead>
                    <TableHead className="bg-white">CO₂ (t)</TableHead>
                    <TableHead className="bg-white">Status</TableHead>
                    <TableHead className="bg-white">{currentLanguage === 'it' ? 'Azioni' : 'Actions'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/* New Row Form */}
                  {isAddingNew && editingRow && (
                    <TableRow className="bg-blue-50">
                      <TableCell>{currentLanguage === 'it' ? 'NUOVO' : 'NEW'}</TableCell>
                      <TableCell>
                        <Input
                          value={editingRow.comune || ''}
                          onChange={(e) => setEditingRow({ ...editingRow, comune: e.target.value })}
                          placeholder="Comune"
                          className="w-28"
                          data-testid="input-new-comune"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={editingRow.foglio || ''}
                          onChange={(e) => setEditingRow({ ...editingRow, foglio: e.target.value })}
                          placeholder="Foglio"
                          className="w-16"
                          data-testid="input-new-foglio"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={editingRow.particella || ''}
                          onChange={(e) => setEditingRow({ ...editingRow, particella: e.target.value })}
                          placeholder="Particelle"
                          className="w-16"
                          data-testid="input-new-particella"
                        />
                      </TableCell>
                      <TableCell>
                        <Combobox
                          value={editingRow.occupationCode || ''}
                          onValueChange={(value) => setEditingRow({ ...editingRow, occupationCode: value })}
                          options={occupationOptions}
                          placeholder={currentLanguage === 'it' ? 'Cerca coltura (es: 422)' : 'Search crop (e.g. 422)'}
                          searchPlaceholder={currentLanguage === 'it' ? 'Cerca...' : 'Search...'}
                          emptyText={currentLanguage === 'it' ? 'Nessuna coltura trovata' : 'No crop found'}
                          className="w-64"
                          data-testid="combobox-new-crop"
                        />
                      </TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>
                        <Input
                          type="text"
                          value={surfaceInput}
                          onChange={(e) => {
                            const input = e.target.value;
                            setSurfaceInput(input);
                            const value = input.replace(',', '.');
                            const num = value && !isNaN(parseFloat(value)) ? parseFloat(value) : undefined;
                            setEditingRow({ ...editingRow, surfaceHa: num });
                          }}
                          placeholder="0.00"
                          className="w-24"
                          data-testid="input-new-surface"
                        />
                      </TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={handleSaveNew} disabled={addMutation.isPending} data-testid="button-save-new">
                            <Save className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={handleCancelEdit} data-testid="button-cancel-new">
                            ✕
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                  
                  {/* Existing Rows - ✅ NOW USING FILTERED ROWS */}
                  {filteredRows.map((row) => {
                    const isEditing = editingRow?.id === row.id;
                    
                    return (
                      <TableRow
                        key={row.id}
                        className={
                          isEditing 
                            ? "bg-blue-50" 
                            : row.recognitionStrategy === 'manual_tree_config'
                              ? "bg-blue-50/30 hover:bg-blue-50/50"
                              : ""
                        }
                        data-testid={`row-parcel-${row.id}`}
                      >
                        <TableCell>{row.rowNumber === 0 ? manualRowCounter[row.id] || 'M' : row.rowNumber}</TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={editingRow.comune || ''}
                              onChange={(e) => setEditingRow({ ...editingRow, comune: e.target.value })}
                              className="w-28"
                              data-testid={`input-edit-comune-${row.id}`}
                            />
                          ) : (
                            row.comune
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={editingRow.foglio || ''}
                              onChange={(e) => setEditingRow({ ...editingRow, foglio: e.target.value })}
                              className="w-16"
                              data-testid={`input-edit-foglio-${row.id}`}
                            />
                          ) : (
                            row.foglio
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={editingRow.particella || ''}
                              onChange={(e) => setEditingRow({ ...editingRow, particella: e.target.value })}
                              className="w-16"
                              data-testid={`input-edit-particella-${row.id}`}
                            />
                          ) : (
                            row.particella
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Combobox
                              options={cropOptions}
                              value={editingRow.cropKey || ''}
                              onValueChange={(value) => {
                                const co2 = calculateCO2(value, editingRow.surfaceHa || 0);
                                setEditingRow({ 
                                  ...editingRow, 
                                  cropKey: value,
                                  co2Absorption: co2,
                                  isMatched: true,
                                  recognitionConfidence: 1.0,
                                  recognitionStrategy: 'manual_confirmed'
                                });
                              }}
                              placeholder={currentLanguage === 'it' ? 'Cerca crop...' : 'Search crop...'}
                              searchPlaceholder={currentLanguage === 'it' ? 'Cerca...' : 'Search...'}
                              emptyText={currentLanguage === 'it' ? 'Nessun crop trovato' : 'No crop found'}
                              className="w-full"
                            />
                          ) : (
                            <div className="flex flex-col">
                              <span className={
                                (row.exclusionReason || row.reasonCode)
                                  ? 'text-red-600 font-semibold'
                                  : !row.isMatched
                                    ? 'text-orange-600 font-semibold'
                                    : 'text-gray-900'
                              }>
                                {row.cropName || '-'}
                              </span>
                              {row.isMatched && !row.exclusionReason && !row.reasonCode && row.cropKey && (
                                <span className="text-xs text-gray-500 mt-0.5">
                                  EUFD: {row.originalOccupation || row.cropName} {row.recognitionConfidence && <span className="ml-1">({Math.round(parseFloat(row.recognitionConfidence.toString()) * 100)}%)</span>}
                                </span>
                              )}
                              {(row.exclusionReason || row.reasonCode) && row.originalOccupation && (
                                <span className="text-xs text-gray-500 mt-0.5">
                                  EUFD: {row.originalOccupation} — {currentLanguage === 'it' ? 'escluso per standard' : 'excluded by standard'}
                                </span>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {!isEditing && (() => {
                            let occupationCode: string | null = null;
                            let originalCropName: string | null = null;
                            
                            // Extract from originalOccupation (e.g., "004-SOIA" → code="004", name="SOIA")
                            if (row.originalOccupation && row.originalOccupation.includes('-')) {
                              const parts = row.originalOccupation.split('-');
                              occupationCode = parts[0].trim();
                              originalCropName = parts.slice(1).join('-').trim().toUpperCase();
                            } else if (row.originalOccupation) {
                              occupationCode = row.originalOccupation;
                              originalCropName = row.cropName?.toUpperCase() || null;
                            }
                            
                            return (
                              <RecognitionBadge
                                confidence={row.recognitionConfidence}
                                strategy={row.recognitionStrategy}
                                detail={row.recognitionDetail}
                                exclusionReason={row.exclusionReason}
                                reasonCode={row.reasonCode}
                                requiresDisambiguation={row.requiresDisambiguation}
                                isMatched={row.isMatched}
                                originalCropName={originalCropName}
                                occupationCode={occupationCode}
                              />
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              type="number"
                              step="0.01"
                              value={editingRow.surfaceHa || 0}
                              onChange={(e) => {
                                const newSurface = parseFloat(e.target.value) || 0;
                                const co2 = calculateCO2(editingRow.cropKey || null, newSurface);
                                setEditingRow({ 
                                  ...editingRow, 
                                  surfaceHa: newSurface,
                                  co2Absorption: co2
                                });
                              }}
                              className="w-24"
                              data-testid={`input-edit-surface-${row.id}`}
                            />
                          ) : (
                            row.surfaceHa.toFixed(4)
                          )}
                        </TableCell>
                        <TableCell>{row.co2Absorption.toFixed(2)}</TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="inline-flex items-center gap-2">
                                  {row.isManual ? (
                                    <div className="relative">
                                      <UserPlus className="h-4 w-4 text-emerald-600" />
                                      <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-emerald-600 text-[8px] font-bold text-white">
                                        M
                                      </span>
                                    </div>
                                  ) : row.isMatched ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                  ) : (
                                    <AlertCircle className="h-4 w-4 text-orange-500" />
                                  )}
                                  
                                  {row.userEdited && row.editedAt && (
                                    <div className="flex items-center gap-1">
                                      <Edit className="h-3.5 w-3.5 text-blue-600" />
                                      <span className="text-[10px] text-gray-600 font-mono">
                                        {(() => {
                                          const date = new Date(row.editedAt);
                                          const day = date.getDate().toString().padStart(2, '0');
                                          const month = (date.getMonth() + 1).toString().padStart(2, '0');
                                          const year = date.getFullYear().toString().slice(-2);
                                          const hours = date.getHours().toString().padStart(2, '0');
                                          const minutes = date.getMinutes().toString().padStart(2, '0');
                                          return `${day}/${month}/${year} ${hours}:${minutes}`;
                                        })()}
                                      </span>
                                    </div>
                                  )}
                                  
                                  {row.userEdited && !row.editedAt && (
                                    <span className="text-[10px] text-blue-600 font-medium">
                                      {currentLanguage === 'it' ? 'Modificato' : 'Modified'}
                                    </span>
                                  )}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="text-xs">
                                  {row.isManual 
                                    ? `${currentLanguage === 'it' ? 'Manualmente aggiunto' : 'Manually added'} - ${row.createdAt ? new Date(row.createdAt).toLocaleString(currentLanguage === 'it' ? 'it-IT' : 'en-US') : ''}` 
                                    : row.isMatched 
                                      ? (currentLanguage === 'it' ? 'Riconosciuto automaticamente' : 'Auto-matched')
                                      : (currentLanguage === 'it' ? 'Richiede mappatura' : 'Needs mapping')
                                  }
                                  {row.userEdited && row.editedAt && (
                                    <>
                                      <br />
                                      {currentLanguage === 'it' ? 'Modificato il' : 'Edited on'}: {new Date(row.editedAt).toLocaleString(currentLanguage === 'it' ? 'it-IT' : 'en-US')}
                                    </>
                                  )}
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={handleSaveEdit}
                                disabled={updateMutation.isPending}
                                data-testid={`button-save-${row.id}`}
                              >
                                <Save className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={handleCancelEdit}
                                data-testid={`button-cancel-${row.id}`}
                              >
                                ✕
                              </Button>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              {/* Show Confirm button for low-confidence matches */}
                              {row.isMatched && row.recognitionConfidence !== undefined && row.recognitionConfidence < 0.7 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => confirmMutation.mutate(row.id)}
                                  disabled={confirmMutation.isPending}
                                  data-testid={`button-confirm-${row.id}`}
                                  className="border-emerald-500 text-emerald-700 hover:bg-emerald-50"
                                >
                                  <Check className="h-4 w-4 mr-1" />
                                  {currentLanguage === 'it' ? 'Conferma' : 'Confirm'}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleEditRow(row)}
                                data-testid={`button-edit-${row.id}`}
                              >
                                {currentLanguage === 'it' ? 'Modifica' : 'Edit'}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeleteRowId(row.id)}
                                data-testid={`button-delete-${row.id}`}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteRowId !== null} onOpenChange={() => setDeleteRowId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {currentLanguage === 'it' ? 'Conferma Eliminazione' : 'Confirm Delete'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {currentLanguage === 'it' 
                ? 'Sei sicuro di voler eliminare questa riga? Questa azione non può essere annullata.'
                : 'Are you sure you want to delete this row? This action cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteRowId) {
                  deleteMutation.mutate(deleteRowId);
                  setDeleteRowId(null);
                }
              }}
              data-testid="button-confirm-delete"
              className="bg-red-600 hover:bg-red-700"
            >
              {currentLanguage === 'it' ? 'Elimina' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete ALL Confirmation Dialog */}
      <AlertDialog open={showDeleteAllDialog} onOpenChange={setShowDeleteAllDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600">
              {currentLanguage === 'it' ? '⚠️ Elimina Tutte le Righe' : '⚠️ Delete All Rows'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {currentLanguage === 'it' 
                ? `Sei sicuro di voler eliminare TUTTE le ${rows.length} righe importate? Questa azione eliminerà tutti i dati e azzererà i totali del progetto. Questa azione non può essere annullata.`
                : `Are you sure you want to delete ALL ${rows.length} imported rows? This will remove all data and reset project totals to zero. This action cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-all">
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                deleteAllMutation.mutate();
                setShowDeleteAllDialog(false);
              }}
              data-testid="button-confirm-delete-all"
              className="bg-red-600 hover:bg-red-700"
            >
              {currentLanguage === 'it' ? 'Sì, Elimina Tutto' : 'Yes, Delete All'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Tree Configuration Dialog */}
      <Dialog open={showTreeDialog} onOpenChange={setShowTreeDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TreeDeciduous className="h-5 w-5 text-emerald-600" />
              {currentLanguage === 'it' ? 'Configura Colture Arboree' : 'Configure Tree Crops'}
            </DialogTitle>
            <DialogDescription>
              {currentLanguage === 'it' 
                ? 'Inserisci il numero di piante o calcola automaticamente dalla spaziatura'
                : 'Enter plant count directly or calculate from spacing'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <Alert className="bg-blue-50 border-blue-200">
              <AlertDescription className="text-sm text-blue-900">
                {currentLanguage === 'it' 
                  ? '⚠️ Compila TUTTI i campi per creare una riga completa nella tabella Parcelle'
                  : '⚠️ Fill in ALL fields to create a complete row in the Parcels table'}
              </AlertDescription>
            </Alert>

            {/* Crop Selection */}
            <div className="space-y-2">
              <label className={`text-sm font-medium ${selectedTreeCrop ? 'text-emerald-600' : 'text-red-600'}`}>
                * {currentLanguage === 'it' ? 'Coltura' : 'Crop'}
              </label>
              <Select 
                value={selectedTreeCrop} 
                onValueChange={(value) => {
                  setSelectedTreeCrop(value);
                  setTreeFormData(prev => ({ ...prev, cultivationType: value }));
                }}
              >
                <SelectTrigger data-testid="select-tree-crop-dialog">
                  <SelectValue placeholder={currentLanguage === 'it' ? 'Scegli una coltura...' : 'Choose a crop...'} />
                </SelectTrigger>
                <SelectContent>
                  {EUFD_2025_001_CATALOG
                    .filter(crop => crop.unit === 'plant')
                    .map(crop => (
                      <SelectItem key={crop.key} value={crop.key}>
                        {crop.italianName} - {crop.baseRateTons} t/plant
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {/* Comune, Foglio, Particella in one row */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className={`text-sm font-medium ${editingRow?.comune ? 'text-emerald-600' : 'text-red-600'}`}>
                  * Comune
                </label>
                <Input
                  value={editingRow?.comune || ''}
                  onChange={(e) => setEditingRow(prev => prev ? { ...prev, comune: e.target.value } : { comune: e.target.value })}
                  placeholder="Es: Catania"
                  data-testid="input-tree-comune"
                />
              </div>
              <div className="space-y-2">
                <label className={`text-sm font-medium ${editingRow?.foglio ? 'text-emerald-600' : 'text-red-600'}`}>
                  * Foglio
                </label>
                <Input
                  value={editingRow?.foglio || ''}
                  onChange={(e) => setEditingRow(prev => prev ? { ...prev, foglio: e.target.value } : { foglio: e.target.value })}
                  placeholder="Es: 12"
                  data-testid="input-tree-foglio"
                />
              </div>
              <div className="space-y-2">
                <label className={`text-sm font-medium ${editingRow?.particella ? 'text-emerald-600' : 'text-red-600'}`}>
                  * Particella
                </label>
                <Input
                  value={editingRow?.particella || ''}
                  onChange={(e) => setEditingRow(prev => prev ? { ...prev, particella: e.target.value } : { particella: e.target.value })}
                  placeholder="Es: 345"
                  data-testid="input-tree-particella"
                />
              </div>
            </div>

            {/* Surface Area Input */}
            <div className="space-y-2">
              <label className={`text-sm font-medium ${treeFormData.superficie > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                * {currentLanguage === 'it' ? 'Superficie (ha)' : 'Surface Area (ha)'}
              </label>
              <Input
                type="number"
                step="0.01"
                value={treeFormData.superficie || ''}
                onChange={(e) => setTreeFormData(prev => ({ ...prev, superficie: parseFloat(e.target.value) || 0 }))}
                placeholder="0.00"
                data-testid="input-tree-surface"
              />
            </div>

            {/* Tree Input Section - Only show when crop is selected */}
            {selectedTreeCrop && treeFormData.superficie > 0 && (
              <TreeInputSection
                formData={treeFormData}
                onFormDataChange={(updates) => setTreeFormData(prev => ({ ...prev, ...updates }))}
                currentLanguage={currentLanguage}
              />
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowTreeDialog(false);
                setSelectedTreeCrop('');
                setTreeFormData({ cultivationType: '', superficie: 0, plantCount: 0 });
                setEditingRow(null);
              }}
              data-testid="button-cancel-tree-config"
            >
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </Button>
            <Button
              onClick={async () => {
                // Prevent double-clicks
                if (isSavingTree) return;
                
                // Validation - ALL fields required
                const missingFields = [];
                if (!selectedTreeCrop) missingFields.push(currentLanguage === 'it' ? 'Coltura' : 'Crop');
                if (!editingRow?.comune) missingFields.push('Comune');
                if (!editingRow?.foglio) missingFields.push('Foglio');
                if (!editingRow?.particella) missingFields.push('Particella');
                if (!treeFormData.superficie) missingFields.push(currentLanguage === 'it' ? 'Superficie' : 'Surface');
                if (!treeFormData.plantCount) missingFields.push(currentLanguage === 'it' ? 'Numero Piante' : 'Plant Count');

                if (missingFields.length > 0) {
                  toast({
                    title: currentLanguage === 'it' ? "⚠️ Campi Obbligatori Mancanti" : "⚠️ Required Fields Missing",
                    description: currentLanguage === 'it' 
                      ? `Compila: ${missingFields.join(', ')}`
                      : `Fill in: ${missingFields.join(', ')}`,
                    variant: "destructive",
                    duration: 5000
                  });
                  return;
                }

                setIsSavingTree(true);
                try {
                  const cropInfo = EUFD_2025_001_CATALOG.find(c => c.key === selectedTreeCrop);
                  const co2 = cropInfo ? treeFormData.plantCount * cropInfo.baseRateTons : 0;

                  const newRow = {
                    projectId,
                    comune: editingRow?.comune || '',
                    foglio: editingRow?.foglio || '',
                    particella: editingRow?.particella || '',
                    cropKey: selectedTreeCrop,
                    surfaceHa: treeFormData.superficie,
                    plantCount: treeFormData.plantCount,
                    co2Absorption: co2,
                    isMatched: true,
                    isManual: true,
                    rowNumber: 0,
                    recognitionConfidence: 1.0,
                    recognitionStrategy: 'manual_tree_config',
                    recognitionDetail: `${treeFormData.plantCount} plants configured`,
                  };

                  console.log('🌳 Saving tree configuration:', newRow);

                  const response = await fetch(`/api/carbon-farming/import-rows/${projectId}/add`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(newRow)
                  });

                  if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.error || 'Failed to save configuration');
                  }

                  const result = await response.json();
                  console.log('✅ Tree configuration saved:', result);

                  toast({
                    title: currentLanguage === 'it' ? "✅ Riga Aggiunta con Successo!" : "✅ Row Added Successfully!",
                    description: currentLanguage === 'it' 
                      ? `${editingRow?.comune}, Foglio ${editingRow?.foglio}, Particella ${editingRow?.particella} - ${treeFormData.plantCount} piante ${cropInfo?.italianName}`
                      : `${editingRow?.comune}, Sheet ${editingRow?.foglio}, Parcel ${editingRow?.particella} - ${treeFormData.plantCount} plants ${cropInfo?.italianName}`,
                    duration: 6000
                  });

                  queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming/import-rows/${projectId}`] });
                  queryClient.invalidateQueries({ queryKey: [`/api/carbon-farming-projects/${projectId}`] });
                  setShowTreeDialog(false);
                  setSelectedTreeCrop('');
                  setTreeFormData({ cultivationType: '', superficie: 0, plantCount: 0 });
                  setEditingRow(null);
                } catch (error: any) {
                  console.error('❌ Failed to save tree configuration:', error);
                  toast({
                    title: currentLanguage === 'it' ? "❌ Errore nel Salvare" : "❌ Save Failed",
                    description: error.message,
                    variant: "destructive",
                    duration: 6000
                  });
                } finally {
                  setIsSavingTree(false);
                }
              }}
              disabled={isSavingTree || !selectedTreeCrop || !editingRow?.comune || !editingRow?.foglio || !editingRow?.particella || !treeFormData.superficie || !treeFormData.plantCount}
              data-testid="button-save-tree-config"
              className="min-w-[200px]"
            >
              {isSavingTree ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...'}
                </>
              ) : (
                <>
                  <TreeDeciduous className="h-4 w-4 mr-2" />
                  {currentLanguage === 'it' ? 'Salva e Aggiungi Riga' : 'Save and Add Row'}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
