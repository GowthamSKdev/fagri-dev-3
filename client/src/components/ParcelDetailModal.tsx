import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  Edit, Save, X, Info, Wheat, TrendingUp, Shield, ChevronsUpDown, Trees, AlertTriangle
} from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ParcelDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parcel: any;
  currentLanguage: 'it' | 'en';
  onSave?: (updatedParcel: any) => void;
  isSaving?: boolean;
  getCropLabel?: (cropType: string, lang: 'it' | 'en') => string;
  cropOptions?: Array<{ value: string; label: string; co2Rate?: number; unit?: string }>;
}

export function ParcelDetailModal({
  open,
  onOpenChange,
  parcel,
  currentLanguage,
  onSave,
  isSaving = false,
  getCropLabel,
  cropOptions = []
}: ParcelDetailModalProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [editedParcel, setEditedParcel] = useState<any>(null);
  const [cropSearchOpen, setCropSearchOpen] = useState(false);
  const [showSaveConfirmDialog, setShowSaveConfirmDialog] = useState(false);

  // Reset edit mode and edited data when modal opens or different parcel selected
  // ✅ FIX LOOP: Use parcel.id instead of parcel to avoid reset on re-renders
  useEffect(() => {
    if (open && parcel) {
      setIsEditMode(false);
      setEditedParcel({ ...parcel });
    }
  }, [open, parcel?.id]);

  // ✅ UPDATE VIEW DATA: Sync editedParcel with fresh parcel data (without resetting edit mode)
  useEffect(() => {
    if (!isEditMode && parcel && editedParcel?.id === parcel.id) {
      // Only update if NOT in edit mode and same parcel (avoid overwriting user edits)
      setEditedParcel({ ...parcel });
    }
  }, [parcel, isEditMode, editedParcel?.id]);

  if (!parcel) return null;

  const displayParcel = isEditMode ? editedParcel : parcel;

  // Check if current crop is per-plant type
  const selectedCropOption = cropOptions.find(opt => 
    opt.value === (displayParcel.cultivationType || displayParcel.cropType)
  );
  const isPerPlantCrop = selectedCropOption?.unit === 'per_plant';

  // ✅ LIVE CO₂ CALCULATION: Shows GROSS value (before deductions)
  // Deductions are applied ONLY in CO₂ & Certificati section!
  const calculatedCO2 = isPerPlantCrop
    ? (displayParcel.plantCount || displayParcel.treeCount || 0) * (selectedCropOption?.co2Rate || 0)
    : (displayParcel.annualCO2 || displayParcel.annualCO2Absorption || displayParcel.carbonCredits || 0);

  const handleSave = () => {
    // Open confirmation dialog instead of saving immediately
    setShowSaveConfirmDialog(true);
  };

  const handleConfirmSave = async () => {
    if (onSave && editedParcel) {
      // ✅ CRITICAL: Include ID for backend PUT endpoint to work
      // ✅ CRITICAL: Convert numbers to strings for backend Zod validation
      const co2Value = isPerPlantCrop ? calculatedCO2 : (editedParcel.annualCO2 || editedParcel.annualCO2Absorption || 0);
      
      const dataToSave = {
        ...editedParcel,
        id: parcel.id,
        cropType: editedParcel.cultivationType || editedParcel.cropType,
        cultivationType: editedParcel.cultivationType || editedParcel.cropType,
        // ✅ Convert to STRING for backend validation
        annualCO2: co2Value.toString(),
        annualCO2Absorption: co2Value.toString(),
        co2Certifiable: co2Value.toString()
      };
      
      console.log('🚀 SENDING TO BACKEND:', {
        id: dataToSave.id,
        cropType: dataToSave.cropType,
        localita: dataToSave.localita,
        notes: dataToSave.notes,
        fullPayload: dataToSave
      });
      
      // ✅ CRITICAL FIX: AWAIT onSave to complete BEFORE closing dialog!
      await onSave(dataToSave);
      
      // ✅ CRITICAL: Close dialog AFTER save completes (not before!)
      setShowSaveConfirmDialog(false);
      // ✅ Exit edit mode after successful save
      setIsEditMode(false);
    }
  };

  const handleCancel = () => {
    setIsEditMode(false);
    setEditedParcel({ ...parcel });
  };

  const updateField = (field: string, value: any) => {
    setEditedParcel((prev: any) => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Info className="w-5 h-5 text-emerald-600" />
              {currentLanguage === 'it' ? 'Dettagli Parcella' : 'Parcel Details'}
              <Badge variant="outline" className="ml-2 text-xs font-mono">
                {displayParcel.foglio || '-'} • {displayParcel.particella || '-'}
              </Badge>
            </DialogTitle>
            <div className="flex items-center gap-2">
              {!isEditMode ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsEditMode(true)}
                  className="border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                  data-testid="button-edit-parcel"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'Modifica' : 'Edit'}
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCancel}
                    disabled={isSaving}
                    data-testid="button-cancel-edit"
                  >
                    <X className="w-4 h-4 mr-2" />
                    {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    data-testid="button-save-parcel"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {isSaving 
                      ? (currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...') 
                      : (currentLanguage === 'it' ? 'Salva' : 'Save')
                    }
                  </Button>
                </>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Single Screen - All Information */}
        <div className="space-y-4 mt-6">
          
          {/* CO₂ Display - TOP Priority */}
          <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-6 rounded-lg border-2 border-green-300 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-base text-green-900 flex items-center mb-1">
                  <TrendingUp className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'CO₂ Assorbimento Annuo' : 'Annual CO₂ Absorption'}
                </h3>
                <p className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Calcolato secondo EUFD2025-001' : 'Calculated per EUFD2025-001'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-green-600" data-testid="text-co2-total">
                  {Number(calculatedCO2).toFixed(3)} t
                </p>
                <p className="text-sm text-gray-500">
                  {currentLanguage === 'it' ? 'CO₂/anno (Lordo)' : 'CO₂/year (Gross)'}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {currentLanguage === 'it' 
                    ? 'Abzüge in CO₂ & Certificati' 
                    : 'Deductions in CO₂ & Certificates'
                  }
                </p>
              </div>
            </div>
          </div>

          {/* Cadastral Reference Section */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 rounded-lg border border-blue-200 shadow-sm">
            <h3 className="font-semibold text-base mb-4 text-blue-900 flex items-center">
              <Shield className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Riferimento Catastale' : 'Cadastral Reference'}
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Foglio' : 'Sheet'}
                </Label>
                {isEditMode ? (
                  <Input
                    value={editedParcel.foglio || ''}
                    onChange={(e) => updateField('foglio', e.target.value)}
                    className="mt-1 text-base"
                    data-testid="input-foglio"
                  />
                ) : (
                  <p className="font-medium mt-1 text-base" data-testid="text-foglio">{displayParcel.foglio || '-'}</p>
                )}
              </div>
              <div>
                <Label className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Particella' : 'Parcel'}
                </Label>
                {isEditMode ? (
                  <Input
                    value={editedParcel.particella || ''}
                    onChange={(e) => updateField('particella', e.target.value)}
                    className="mt-1 text-base"
                    data-testid="input-particella"
                  />
                ) : (
                  <p className="font-medium mt-1 text-base" data-testid="text-particella">{displayParcel.particella || '-'}</p>
                )}
              </div>
              <div>
                <Label className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Subalterno' : 'Sub-unit'}
                </Label>
                {isEditMode ? (
                  <Input
                    value={editedParcel.subalterno || ''}
                    onChange={(e) => updateField('subalterno', e.target.value)}
                    className="mt-1 text-base"
                    data-testid="input-subalterno"
                  />
                ) : (
                  <p className="font-medium mt-1 text-base" data-testid="text-subalterno">{displayParcel.subalterno || '-'}</p>
                )}
              </div>
            </div>
          </div>

          {/* Crop Information Section */}
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 p-6 rounded-lg border border-emerald-200 shadow-sm">
            <h3 className="font-semibold text-base mb-4 text-emerald-900 flex items-center">
              <Wheat className="w-4 h-4 mr-2" />
              {currentLanguage === 'it' ? 'Informazioni Coltura' : 'Crop Information'}
            </h3>
            <div className="space-y-4">
              {/* Crop Type Selector with CO₂ values */}
              <div>
                <Label className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Tipo Coltura' : 'Crop Type'}
                </Label>
                {isEditMode && cropOptions.length > 0 ? (
                  <Popover open={cropSearchOpen} onOpenChange={setCropSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={cropSearchOpen}
                        className="w-full justify-between mt-1 text-base"
                        data-testid="select-crop-type"
                      >
                        <span className="truncate">
                          {editedParcel.cultivationType || editedParcel.cropType
                            ? (getCropLabel 
                                ? getCropLabel(editedParcel.cultivationType || editedParcel.cropType, currentLanguage)
                                : (editedParcel.cultivationType || editedParcel.cropType))
                            : (currentLanguage === 'it' ? 'Seleziona coltura...' : 'Select crop...')}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[500px] p-0">
                      <Command>
                        <CommandInput 
                          placeholder={currentLanguage === 'it' ? 'Cerca coltura o scrolla...' : 'Search crop or scroll...'} 
                        />
                        <CommandEmpty>
                          {currentLanguage === 'it' ? 'Nessuna coltura trovata.' : 'No crop found.'}
                        </CommandEmpty>
                        <ScrollArea className="h-[400px]">
                          <CommandGroup>
                            {cropOptions.map((option) => (
                              <CommandItem
                                key={option.value}
                                value={option.value + ' ' + option.label}
                                onSelect={() => {
                                  updateField('cultivationType', option.value);
                                  updateField('cropType', option.value);
                                  setCropSearchOpen(false);
                                }}
                                className="flex items-center justify-between py-2 px-3"
                              >
                                <div className="flex items-center gap-2">
                                  <Check
                                    className={cn(
                                      "h-4 w-4",
                                      (editedParcel.cultivationType || editedParcel.cropType) === option.value 
                                        ? "opacity-100" 
                                        : "opacity-0"
                                    )}
                                  />
                                  <span className="text-base">{option.label}</span>
                                </div>
                                {option.co2Rate && (
                                  <span className="text-sm text-green-600 font-mono ml-4">
                                    {option.co2Rate} t/{option.unit || 'ha'}
                                  </span>
                                )}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </ScrollArea>
                      </Command>
                    </PopoverContent>
                  </Popover>
                ) : (
                  <p className="font-medium mt-1 text-base" data-testid="text-crop-type">
                    {getCropLabel 
                      ? getCropLabel(displayParcel.cultivationType || displayParcel.cropType, currentLanguage)
                      : (displayParcel.cultivationType || displayParcel.cropType)
                    }
                  </p>
                )}
              </div>

              {/* Tree Count Field - ONLY for per-plant crops with LIVE CO2 calculation */}
              {isPerPlantCrop && (
                <div className="bg-amber-50 p-4 rounded-lg border-2 border-amber-300">
                  <div className="flex items-center gap-2 mb-3">
                    <Trees className="w-4 h-4 text-amber-900" />
                    <h4 className="text-sm font-semibold text-amber-900">
                      {currentLanguage === 'it' ? 'Calcolo per Pianta' : 'Per-Plant Calculation'}
                    </h4>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm text-amber-900">
                        {currentLanguage === 'it' ? 'Numero Piante' : 'Number of Plants'}
                      </Label>
                      {isEditMode ? (
                        <Input
                          type="number"
                          min="1"
                          value={editedParcel.plantCount || editedParcel.treeCount || ''}
                          onChange={(e) => {
                            const count = parseInt(e.target.value) || 0;
                            updateField('plantCount', count);
                            updateField('treeCount', count);
                          }}
                          className="mt-1 text-base"
                          placeholder="255"
                          data-testid="input-tree-count"
                        />
                      ) : (
                        <p className="font-bold text-lg text-amber-700 mt-1" data-testid="text-tree-count">
                          {displayParcel.plantCount || displayParcel.treeCount || 0}
                        </p>
                      )}
                      <p className="text-xs text-amber-700 mt-1">
                        {selectedCropOption?.co2Rate || 0} t/pianta
                      </p>
                    </div>
                    <div>
                      <Label className="text-sm text-amber-900">
                        {currentLanguage === 'it' ? 'CO₂ Lordo' : 'CO₂ Gross'}
                      </Label>
                      <p className="font-bold text-2xl text-green-600 mt-1" data-testid="text-tree-co2-total">
                        {((editedParcel?.plantCount || editedParcel?.treeCount || displayParcel.plantCount || displayParcel.treeCount || 0) * (selectedCropOption?.co2Rate || 0)).toFixed(3)} t
                      </p>
                      <p className="text-xs text-gray-600 mt-1">
                        {currentLanguage === 'it' ? 'Vor Abzügen' : 'Before deductions'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Surface Areas - BOTH Catastale AND Utile */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm text-gray-600">
                    {currentLanguage === 'it' ? 'Superficie Utile (ha)' : 'Useful Surface (ha)'}
                  </Label>
                  {isEditMode ? (
                    <Input
                      type="number"
                      step="0.0001"
                      value={editedParcel.superficieUtile || editedParcel.surfaceHa || 0}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value) || 0;
                        updateField('superficieUtile', value);
                        updateField('surfaceHa', value);
                      }}
                      className="mt-1 text-base"
                      data-testid="input-surface-utile"
                    />
                  ) : (
                    <p className="font-medium mt-1 text-base text-emerald-700" data-testid="text-surface-utile">
                      {Number(displayParcel.superficieUtile || displayParcel.surfaceHa || 0).toFixed(4)} ha
                    </p>
                  )}
                </div>
                <div>
                  <Label className="text-sm text-gray-600">
                    {currentLanguage === 'it' ? 'Superficie Catastale (m²)' : 'Cadastral Surface (m²)'}
                  </Label>
                  {isEditMode ? (
                    <Input
                      type="number"
                      step="1"
                      value={editedParcel.superficieCatastale || 0}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value) || 0;
                        updateField('superficieCatastale', value);
                      }}
                      className="mt-1 text-base"
                      data-testid="input-surface-catastale"
                    />
                  ) : (
                    <p className="font-medium mt-1 text-base text-blue-700" data-testid="text-surface-catastale">
                      {Number(displayParcel.superficieCatastale || 0).toFixed(0)} m²
                    </p>
                  )}
                </div>
              </div>

              {/* Show Difference if both exist - Convert superficieCatastale from m² to ha */}
              {(displayParcel.superficieCatastale && displayParcel.superficieUtile) && (
                <div className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                  <span className="font-semibold">
                    {currentLanguage === 'it' ? 'Differenza:' : 'Difference:'} 
                  </span>
                  {' '}
                  {((Number(displayParcel.superficieCatastale) / 10000) - Number(displayParcel.superficieUtile || displayParcel.surfaceHa || 0)).toFixed(4)} ha
                </div>
              )}
            </div>
          </div>

          {/* Municipality Section */}
          <div className="bg-gradient-to-br from-gray-50 to-slate-50 p-6 rounded-lg border border-gray-200 shadow-sm">
            <h3 className="font-semibold text-base mb-4 text-gray-900">
              {currentLanguage === 'it' ? 'Località' : 'Location'}
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Comune' : 'Municipality'}
                </Label>
                {isEditMode ? (
                  <Input
                    value={editedParcel.comune || ''}
                    onChange={(e) => updateField('comune', e.target.value)}
                    className="mt-1 text-base"
                    data-testid="input-comune"
                  />
                ) : (
                  <p className="font-medium mt-1 text-base" data-testid="text-comune">{displayParcel.comune || '-'}</p>
                )}
              </div>
              <div>
                <Label className="text-sm text-gray-600">
                  {currentLanguage === 'it' ? 'Località/Indirizzo' : 'Locality/Address'}
                </Label>
                {isEditMode ? (
                  <Input
                    value={editedParcel.localita || ''}
                    onChange={(e) => updateField('localita', e.target.value)}
                    className="mt-1 text-base"
                    data-testid="input-localita"
                  />
                ) : (
                  <p className="font-medium mt-1 text-base" data-testid="text-localita">{displayParcel.localita || '-'}</p>
                )}
              </div>
            </div>
          </div>

          {/* Notes Section with Helper Text */}
          <div className="bg-amber-50 p-6 rounded-lg border border-amber-200 shadow-sm">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-semibold text-base text-amber-900">
                  {currentLanguage === 'it' ? 'Note' : 'Notes'}
                </h3>
                <p className="text-sm text-amber-700 mt-1">
                  {currentLanguage === 'it' 
                    ? 'Aggiungi informazioni aggiuntive, modifiche manuali o annotazioni per questa parcella'
                    : 'Add additional information, manual modifications or annotations for this parcel'
                  }
                </p>
              </div>
            </div>
            {isEditMode ? (
              <Input
                value={editedParcel.notes || ''}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder={currentLanguage === 'it' 
                  ? 'Es: Modificato manualmente, superficie aggiornata, ecc.' 
                  : 'E.g.: Manually modified, surface updated, etc.'
                }
                className="mt-2 text-base"
                data-testid="input-notes"
              />
            ) : (
              <p className="text-base text-gray-700 mt-2" data-testid="text-notes">
                {displayParcel.notes || (currentLanguage === 'it' ? 'Nessuna nota' : 'No notes')}
              </p>
            )}
          </div>

        </div>
      </DialogContent>

      {/* Save Confirmation Dialog - Same pattern as Delete Dialog */}
      <AlertDialog open={showSaveConfirmDialog} onOpenChange={setShowSaveConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-emerald-600">
              <Save className="w-5 h-5" />
              {currentLanguage === 'it' ? 'Conferma Salvataggio' : 'Confirm Save'}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 pt-2">
              <p className="font-medium">
                {currentLanguage === 'it' 
                  ? '💾 Salvare le seguenti modifiche alla parcella?' 
                  : '💾 Save the following changes to the parcel?'}
              </p>
              
              {/* Show what changed */}
              <div className="bg-blue-50 p-3 rounded-lg space-y-2 text-sm">
                <p className="font-semibold text-blue-900">
                  {currentLanguage === 'it' ? 'Parcella:' : 'Parcel:'} F.{parcel.foglio} P.{parcel.particella}
                </p>
                
                {editedParcel && editedParcel.cultivationType !== parcel.cultivationType && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Coltura:' : 'Crop:'}</span>
                    <span className="line-through text-red-500">{getCropLabel?.(parcel.cultivationType, currentLanguage) || parcel.cultivationType}</span>
                    <span className="text-gray-400">→</span>
                    <span className="text-green-600 font-medium">{getCropLabel?.(editedParcel.cultivationType, currentLanguage) || editedParcel.cultivationType}</span>
                  </div>
                )}
                
                {editedParcel && editedParcel.localita !== parcel.localita && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Località:' : 'Locality:'}</span>
                    <span className="line-through text-red-500">{parcel.localita || '-'}</span>
                    <span className="text-gray-400">→</span>
                    <span className="text-green-600 font-medium">{editedParcel.localita || '-'}</span>
                  </div>
                )}
                
                {editedParcel && editedParcel.notes !== parcel.notes && (
                  <div className="flex items-center gap-2">
                    <span className="text-gray-600">{currentLanguage === 'it' ? 'Note:' : 'Notes:'}</span>
                    <span className="line-through text-red-500 max-w-[150px] truncate">{parcel.notes || (currentLanguage === 'it' ? 'Nessuna' : 'None')}</span>
                    <span className="text-gray-400">→</span>
                    <span className="text-green-600 font-medium max-w-[150px] truncate">{editedParcel.notes || (currentLanguage === 'it' ? 'Nessuna' : 'None')}</span>
                  </div>
                )}
              </div>

              <p className="text-xs text-gray-500">
                {currentLanguage === 'it' 
                  ? '✅ Dopo la conferma, i dati verranno aggiornati automaticamente' 
                  : '✅ After confirmation, the data will be automatically updated'}
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>
              {currentLanguage === 'it' ? 'Annulla' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmSave}
              disabled={isSaving}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isSaving 
                ? (currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...') 
                : (currentLanguage === 'it' ? 'Sì, Salva' : 'Yes, Save')
              }
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
