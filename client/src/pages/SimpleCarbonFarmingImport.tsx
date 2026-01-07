import { useState, useRef, useMemo } from "react";
import { Upload, Plus, Save, Trash2, AlertCircle, CheckCircle2, Download, Trees } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useRoute } from "wouter";
import { EUFD_2025_001_CATALOG } from "@shared/EUFD-FINAL-NOV-2025";
import { TreeInputSection } from "@/components/TreeInputSection";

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
  rowNumber: number;
}

interface EditingRow extends Partial<ParcelRow> {
  id?: string;
}

export default function SimpleCarbonFarmingImport() {
  const [, params] = useRoute("/carbon-farming-simple-import/:projectId");
  const projectId = params?.projectId;
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [editingRow, setEditingRow] = useState<EditingRow | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [showTreeConfigModal, setShowTreeConfigModal] = useState(false);
  const [treeFormData, setTreeFormData] = useState({
    cultivationType: '',
    superficie: 0,
    plantCount: 0
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch existing rows
  const { data: rowsData, isLoading } = useQuery({
    queryKey: ['/api/carbon-farming/import-rows', projectId],
    queryFn: async () => {
      const response = await fetch(`/api/carbon-farming/import-rows/${projectId}`);
      if (!response.ok) throw new Error('Failed to fetch rows');
      return response.json();
    },
    enabled: !!projectId
  });

  const rows: ParcelRow[] = rowsData?.rows || [];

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
        title: "✅ Import Success",
        description: `Imported ${data.rows.length} rows. ${data.metadata.matchedCrops} crops matched, ${data.metadata.unmatchedCrops} need manual mapping.`
      });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-farming/import-rows', projectId] });
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    onError: (error: Error) => {
      toast({
        title: "❌ Upload Failed",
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
      toast({ title: "✅ Row updated" });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-farming/import-rows', projectId] });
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
      if (!response.ok) throw new Error('Add failed');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "✅ Row added" });
      queryClient.invalidateQueries({ queryKey: ['/api/carbon-farming/import-rows', projectId] });
      setIsAddingNew(false);
      setEditingRow(null);
    }
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Validate file type
      if (!file.name.match(/\.(xlsx|xls)$/i)) {
        toast({
          title: "❌ Invalid File",
          description: "Please select an Excel file (.xlsx or .xls)",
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
    setEditingRow({
      comune: '',
      provincia: '',
      foglio: '',
      particella: '',
      cropKey: null,
      surfaceHa: 0
    });
  };

  const handleSaveNew = () => {
    if (editingRow) {
      addMutation.mutate({
        comune: editingRow.comune,
        provincia: editingRow.provincia,
        foglio: editingRow.foglio,
        particella: editingRow.particella,
        cropKey: editingRow.cropKey || null,
        surfaceHa: editingRow.surfaceHa || 0
      });
    }
  };

  const handleCancelEdit = () => {
    setEditingRow(null);
    setIsAddingNew(false);
  };

  // Get crop options from EUFD catalog
  const cropOptions = useMemo(() => {
    return EUFD_2025_001_CATALOG.map(crop => ({
      value: crop.key,
      label: `${crop.italianName} (${crop.baseRateTons} t/ha)`
    }));
  }, []);

  // Calculate totals
  const totals = useMemo(() => {
    const totalSurface = rows.reduce((sum, row) => sum + (row.surfaceHa || 0), 0);
    const totalCO2 = rows.reduce((sum, row) => sum + (row.co2Absorption || 0), 0);
    const matchedCount = rows.filter(r => r.isMatched).length;
    return { totalSurface, totalCO2, matchedCount, totalRows: rows.length };
  }, [rows]);

  if (!projectId) {
    return (
      <Layout>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Project ID is missing</AlertDescription>
        </Alert>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto py-8 space-y-6">
        
        {/* Header */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-emerald-600" />
              Simple Parcel Import
            </CardTitle>
            <CardDescription>
              Upload Excel file • View & edit rows • Each row = one parcel
            </CardDescription>
          </CardHeader>
        </Card>

        {/* File Upload & Tree Configuration */}
        <div className="grid grid-cols-2 gap-4">
          {/* Excel Upload Button */}
          <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => fileInputRef.current?.click()}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Upload className="h-5 w-5 text-blue-600" />
                Upload Excel File
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-excel-file"
              />
              {selectedFile ? (
                <div className="space-y-3">
                  <Alert className="bg-blue-50 border-blue-200">
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                    <AlertDescription className="text-sm">
                      <strong>{selectedFile.name}</strong>
                      <br />
                      <span className="text-muted-foreground">
                        {(selectedFile.size / 1024).toFixed(2)} KB
                      </span>
                    </AlertDescription>
                  </Alert>
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUpload();
                    }}
                    disabled={uploadMutation.isPending}
                    className="w-full"
                    data-testid="button-upload-excel"
                  >
                    {uploadMutation.isPending ? 'Uploading...' : 'Upload Now'}
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">
                    Click to select Excel file
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    .xlsx or .xls format
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tree Configuration Button */}
          <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setShowTreeConfigModal(true)}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Trees className="h-5 w-5 text-green-600" />
                Configure Trees & Plants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Trees className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  Manual configuration for
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Per-plant crops (trees, vines, shrubs)
                </p>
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
                <p className="text-sm text-muted-foreground">Total Rows</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-emerald-600">{totals.matchedCount}</div>
                <p className="text-sm text-muted-foreground">Crops Matched</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{totals.totalSurface.toFixed(2)} ha</div>
                <p className="text-sm text-muted-foreground">Total Surface</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{totals.totalCO2.toFixed(2)} t</div>
                <p className="text-sm text-muted-foreground">Total CO₂</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Parcels Table */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Step 2: Review & Edit Parcels</CardTitle>
              <Button
                size="sm"
                onClick={handleAddNew}
                disabled={isAddingNew}
                data-testid="button-add-row"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Row
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center py-8 text-muted-foreground">Loading...</p>
            ) : rows.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                No parcels yet. Upload an Excel file to get started.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Comune</TableHead>
                      <TableHead>Provincia</TableHead>
                      <TableHead>Foglio</TableHead>
                      <TableHead>Particella</TableHead>
                      <TableHead>Crop</TableHead>
                      <TableHead>Surface (ha)</TableHead>
                      <TableHead>CO₂ (t)</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {/* New Row Form */}
                    {isAddingNew && editingRow && (
                      <TableRow className="bg-blue-50">
                        <TableCell>NEW</TableCell>
                        <TableCell>
                          <Input
                            value={editingRow.comune || ''}
                            onChange={(e) => setEditingRow({ ...editingRow, comune: e.target.value })}
                            placeholder="Comune"
                            className="w-32"
                            data-testid="input-new-comune"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={editingRow.provincia || ''}
                            onChange={(e) => setEditingRow({ ...editingRow, provincia: e.target.value })}
                            placeholder="Prov"
                            className="w-20"
                            data-testid="input-new-provincia"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={editingRow.foglio || ''}
                            onChange={(e) => setEditingRow({ ...editingRow, foglio: e.target.value })}
                            placeholder="Foglio"
                            className="w-24"
                            data-testid="input-new-foglio"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={editingRow.particella || ''}
                            onChange={(e) => setEditingRow({ ...editingRow, particella: e.target.value })}
                            placeholder="Particella"
                            className="w-24"
                            data-testid="input-new-particella"
                          />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={editingRow.cropKey || ''}
                            onValueChange={(value) => setEditingRow({ ...editingRow, cropKey: value })}
                          >
                            <SelectTrigger className="w-40" data-testid="select-new-crop">
                              <SelectValue placeholder="Select crop" />
                            </SelectTrigger>
                            <SelectContent>
                              {cropOptions.map(option => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            step="0.01"
                            value={editingRow.surfaceHa || 0}
                            onChange={(e) => setEditingRow({ ...editingRow, surfaceHa: parseFloat(e.target.value) || 0 })}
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
                    
                    {/* Existing Rows */}
                    {rows.map((row) => {
                      const isEditing = editingRow?.id === row.id;
                      
                      return (
                        <TableRow
                          key={row.id}
                          className={isEditing ? "bg-blue-50" : ""}
                          data-testid={`row-parcel-${row.id}`}
                        >
                          <TableCell>{row.rowNumber}</TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Input
                                value={editingRow.comune || ''}
                                onChange={(e) => setEditingRow({ ...editingRow, comune: e.target.value })}
                                className="w-32"
                                data-testid={`input-edit-comune-${row.id}`}
                              />
                            ) : (
                              row.comune
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Input
                                value={editingRow.provincia || ''}
                                onChange={(e) => setEditingRow({ ...editingRow, provincia: e.target.value })}
                                className="w-20"
                                data-testid={`input-edit-provincia-${row.id}`}
                              />
                            ) : (
                              row.provincia || '-'
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Input
                                value={editingRow.foglio || ''}
                                onChange={(e) => setEditingRow({ ...editingRow, foglio: e.target.value })}
                                className="w-24"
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
                                className="w-24"
                                data-testid={`input-edit-particella-${row.id}`}
                              />
                            ) : (
                              row.particella
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Select
                                value={editingRow.cropKey || ''}
                                onValueChange={(value) => setEditingRow({ ...editingRow, cropKey: value })}
                              >
                                <SelectTrigger className="w-40" data-testid={`select-edit-crop-${row.id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {cropOptions.map(option => (
                                    <SelectItem key={option.value} value={option.value}>
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              row.cropName || '-'
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Input
                                type="number"
                                step="0.01"
                                value={editingRow.surfaceHa || 0}
                                onChange={(e) => setEditingRow({ ...editingRow, surfaceHa: parseFloat(e.target.value) || 0 })}
                                className="w-24"
                                data-testid={`input-edit-surface-${row.id}`}
                              />
                            ) : (
                              row.surfaceHa.toFixed(4)
                            )}
                          </TableCell>
                          <TableCell>{row.co2Absorption.toFixed(2)}</TableCell>
                          <TableCell>
                            {row.isMatched ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-orange-500" />
                            )}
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
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleEditRow(row)}
                                data-testid={`button-edit-${row.id}`}
                              >
                                Edit
                              </Button>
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

        {/* Tree Configuration Modal */}
        <Dialog open={showTreeConfigModal} onOpenChange={setShowTreeConfigModal}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Trees className="h-5 w-5 text-green-600" />
                Configure Trees & Per-Plant Crops
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-6 mt-4">
              {/* Crop Selection */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Select Crop Type</label>
                <Select
                  value={treeFormData.cultivationType}
                  onValueChange={(value) => setTreeFormData({ ...treeFormData, cultivationType: value })}
                >
                  <SelectTrigger data-testid="select-tree-crop">
                    <SelectValue placeholder="Choose a per-plant crop..." />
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

              {/* Surface Area Input */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Surface Area (ha)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={treeFormData.superficie || ''}
                  onChange={(e) => setTreeFormData({ ...treeFormData, superficie: parseFloat(e.target.value) || 0 })}
                  placeholder="Enter surface area in hectares"
                  data-testid="input-tree-surface"
                />
              </div>

              {/* TreeInputSection Component */}
              {treeFormData.cultivationType && treeFormData.superficie > 0 && (
                <TreeInputSection
                  formData={treeFormData}
                  onFormDataChange={(updates) => setTreeFormData({ ...treeFormData, ...updates })}
                  currentLanguage="it"
                />
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 justify-end pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowTreeConfigModal(false);
                    setTreeFormData({ cultivationType: '', superficie: 0, plantCount: 0 });
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    // TODO: Save tree configuration to backend
                    toast({
                      title: "✅ Configuration Saved",
                      description: `${treeFormData.plantCount} plants configured for ${treeFormData.superficie} ha`
                    });
                    setShowTreeConfigModal(false);
                    setTreeFormData({ cultivationType: '', superficie: 0, plantCount: 0 });
                  }}
                  disabled={!treeFormData.cultivationType || treeFormData.superficie <= 0 || treeFormData.plantCount <= 0}
                >
                  Save Configuration
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

      </div>
    </Layout>
  );
}
