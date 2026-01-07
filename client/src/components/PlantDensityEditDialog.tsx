import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calculator, Users, Ruler } from 'lucide-react';

interface PlantDensityEditDialogProps {
  open: boolean;
  onClose: () => void;
  row: {
    id: string;
    cropName: string;
    surfaceHa: number;
    plantCount: number | null;
    co2RatePerPlant: number | null;
    standardDensityUsed: number | null;
  };
  onUpdate: (rowId: string, data: any) => Promise<void>;
  currentLanguage: 'it' | 'en';
}

export function PlantDensityEditDialog({ 
  open, 
  onClose, 
  row, 
  onUpdate,
  currentLanguage 
}: PlantDensityEditDialogProps) {
  const [inputMode, setInputMode] = useState<'direct_count' | 'plants_per_ha' | 'tree_spacing'>('direct_count');
  const [directCount, setDirectCount] = useState(row.plantCount?.toString() || '');
  const [plantsPerHa, setPlantsPerHa] = useState(row.standardDensityUsed?.toString() || '');
  const [spacingX, setSpacingX] = useState('');
  const [spacingY, setSpacingY] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset form state when row changes
  useEffect(() => {
    if (open && row) {
      setDirectCount(row.plantCount?.toString() || '');
      setPlantsPerHa(row.standardDensityUsed?.toString() || '');
      setSpacingX('');
      setSpacingY('');
      setInputMode('direct_count');
    }
  }, [open, row]);

  const t = {
    title: currentLanguage === 'it' ? 'Modifica Densità Piante' : 'Edit Plant Density',
    description: currentLanguage === 'it' 
      ? 'Scegli il metodo di input più comodo per correggere il numero di piante'
      : 'Choose the most convenient input method to correct the plant count',
    directTab: currentLanguage === 'it' ? 'Numero Diretto' : 'Direct Count',
    perHaTab: currentLanguage === 'it' ? 'Piante/ha' : 'Plants/ha',
    spacingTab: currentLanguage === 'it' ? 'Distanza Alberi' : 'Tree Spacing',
    directLabel: currentLanguage === 'it' ? 'Numero totale di piante' : 'Total number of plants',
    perHaLabel: currentLanguage === 'it' ? 'Piante per ettaro' : 'Plants per hectare',
    spacingXLabel: currentLanguage === 'it' ? 'Distanza tra file (m)' : 'Row spacing (m)',
    spacingYLabel: currentLanguage === 'it' ? 'Distanza sulla fila (m)' : 'Plant spacing (m)',
    preview: currentLanguage === 'it' ? 'Anteprima Calcolo' : 'Calculation Preview',
    plants: currentLanguage === 'it' ? 'piante' : 'plants',
    cancel: currentLanguage === 'it' ? 'Annulla' : 'Cancel',
    save: currentLanguage === 'it' ? 'Salva' : 'Save',
    saving: currentLanguage === 'it' ? 'Salvataggio...' : 'Saving...'
  };

  const calculatePreview = () => {
    const co2Rate = row.co2RatePerPlant || 0.02;
    
    if (inputMode === 'direct_count') {
      const count = Number(directCount) || 0;
      return {
        plantCount: count,
        co2: count * co2Rate,
        density: count / row.surfaceHa
      };
    } else if (inputMode === 'plants_per_ha') {
      const density = Number(plantsPerHa) || 0;
      const count = Math.round(density * row.surfaceHa);
      return {
        plantCount: count,
        co2: count * co2Rate,
        density
      };
    } else {
      const sx = Number(spacingX) || 0;
      const sy = Number(spacingY) || 0;
      if (sx === 0 || sy === 0) {
        return { plantCount: 0, co2: 0, density: 0 };
      }
      const density = Math.round(10000 / (sx * sy));
      const count = Math.round(density * row.surfaceHa);
      return {
        plantCount: count,
        co2: count * co2Rate,
        density
      };
    }
  };

  const preview = calculatePreview();

  const handleSave = async () => {
    setIsSubmitting(true);
    try {
      const data: any = { inputMode };
      
      if (inputMode === 'direct_count') {
        data.value = Number(directCount);
      } else if (inputMode === 'plants_per_ha') {
        data.value = Number(plantsPerHa);
      } else {
        data.spacingX = Number(spacingX);
        data.spacingY = Number(spacingY);
      }
      
      await onUpdate(row.id, data);
      onClose();
    } catch (error) {
      console.error('Failed to update plant density:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>
            {row.cropName} - {row.surfaceHa.toFixed(4)} ha
          </DialogDescription>
        </DialogHeader>

        <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as any)} className="mt-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="direct_count" data-testid="tab-direct-count">
              <Calculator className="w-4 h-4 mr-2" />
              {t.directTab}
            </TabsTrigger>
            <TabsTrigger value="plants_per_ha" data-testid="tab-plants-per-ha">
              <Users className="w-4 h-4 mr-2" />
              {t.perHaTab}
            </TabsTrigger>
            <TabsTrigger value="tree_spacing" data-testid="tab-tree-spacing">
              <Ruler className="w-4 h-4 mr-2" />
              {t.spacingTab}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="direct_count" className="space-y-4 mt-4">
            <div>
              <Label htmlFor="direct-count">{t.directLabel}</Label>
              <Input
                id="direct-count"
                type="number"
                value={directCount}
                onChange={(e) => setDirectCount(e.target.value)}
                placeholder="es. 1200"
                data-testid="input-direct-count"
              />
            </div>
          </TabsContent>

          <TabsContent value="plants_per_ha" className="space-y-4 mt-4">
            <div>
              <Label htmlFor="plants-per-ha">{t.perHaLabel}</Label>
              <Input
                id="plants-per-ha"
                type="number"
                value={plantsPerHa}
                onChange={(e) => setPlantsPerHa(e.target.value)}
                placeholder="es. 400"
                data-testid="input-plants-per-ha"
              />
            </div>
          </TabsContent>

          <TabsContent value="tree_spacing" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="spacing-x">{t.spacingXLabel}</Label>
                <Input
                  id="spacing-x"
                  type="number"
                  step="0.1"
                  value={spacingX}
                  onChange={(e) => setSpacingX(e.target.value)}
                  placeholder="es. 5"
                  data-testid="input-spacing-x"
                />
              </div>
              <div>
                <Label htmlFor="spacing-y">{t.spacingYLabel}</Label>
                <Input
                  id="spacing-y"
                  type="number"
                  step="0.1"
                  value={spacingY}
                  onChange={(e) => setSpacingY(e.target.value)}
                  placeholder="es. 5"
                  data-testid="input-spacing-y"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mt-4">
          <h4 className="font-semibold text-blue-900 mb-2">{t.preview}</h4>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-gray-600">{t.plants}</div>
              <div className="text-lg font-bold text-blue-700" data-testid="preview-plant-count">
                {preview.plantCount.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-gray-600">Densità</div>
              <div className="text-lg font-bold text-blue-700" data-testid="preview-density">
                {preview.density.toFixed(0)} /ha
              </div>
            </div>
            <div>
              <div className="text-gray-600">CO₂</div>
              <div className="text-lg font-bold text-emerald-700" data-testid="preview-co2">
                {preview.co2.toFixed(3)} t/anno
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <Button 
            variant="outline" 
            onClick={onClose}
            disabled={isSubmitting}
            data-testid="button-cancel"
          >
            {t.cancel}
          </Button>
          <Button 
            onClick={handleSave}
            disabled={isSubmitting || preview.plantCount === 0}
            data-testid="button-save"
          >
            {isSubmitting ? t.saving : t.save}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
