import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TreePine, Info } from "lucide-react";

interface TreeCrop {
  parcelId: string;
  cropType: string;
  area: number;
  suggestedDensity?: number;
}

interface TreeDensityModalProps {
  isOpen: boolean;
  treeCrops: TreeCrop[];
  onSubmit: (densities: Record<string, number>) => void;
  language: string;
}

const SUGGESTED_DENSITIES = {
  OLIVETO: { min: 100, max: 400, typical: 250 },
  FRUTTETO: { min: 300, max: 1500, typical: 600 },
  VIGNETO: { min: 2500, max: 6000, typical: 4000 },
  NOCCIOLO: { min: 200, max: 600, typical: 400 },
  AGRUMETO: { min: 200, max: 800, typical: 400 },
  MANDORLETO: { min: 150, max: 400, typical: 280 },
};

const translations = {
  en: {
    title: "Tree Density Required",
    description: "Please specify the number of trees/plants per hectare for accurate CO₂ calculation",
    cropLabel: "Crop Type",
    areaLabel: "Area",
    densityLabel: "Trees/Plants per hectare",
    required: "This information is required",
    suggestion: "Typical range",
    perHa: "per ha",
    submit: "Calculate CO₂",
    cancel: "Cancel Import",
    validation: "Please enter a valid number greater than 0",
    info: "As a farmer, you should know the exact planting density of your crops. This is essential for accurate CO₂ absorption calculations.",
  },
  it: {
    title: "Densità di Impianto Richiesta",
    description: "Specificare il numero di alberi/piante per ettaro per un calcolo accurato del CO₂",
    cropLabel: "Tipo di Coltura",
    areaLabel: "Superficie",
    densityLabel: "Alberi/Piante per ettaro",
    required: "Questa informazione è obbligatoria",
    suggestion: "Range tipico",
    perHa: "per ha",
    submit: "Calcola CO₂",
    cancel: "Annulla Importazione",
    validation: "Inserire un numero valido maggiore di 0",
    info: "Come agricoltore, dovresti conoscere l'esatta densità di impianto delle tue colture. Questo è essenziale per calcoli accurati dell'assorbimento di CO₂.",
  },
};

export function TreeDensityModal({ isOpen, treeCrops, onSubmit, language }: TreeDensityModalProps) {
  const [densities, setDensities] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const t = translations[language as keyof typeof translations] || translations.en;

  useEffect(() => {
    // Initialize with suggested densities
    const initialDensities: Record<string, string> = {};
    treeCrops.forEach((crop) => {
      const suggested = SUGGESTED_DENSITIES[crop.cropType as keyof typeof SUGGESTED_DENSITIES];
      if (suggested) {
        initialDensities[crop.parcelId] = suggested.typical.toString();
      }
    });
    setDensities(initialDensities);
  }, [treeCrops]);

  const handleDensityChange = (parcelId: string, value: string) => {
    // Allow only numbers
    if (value === "" || /^\d+$/.test(value)) {
      setDensities({ ...densities, [parcelId]: value });
      setErrors({ ...errors, [parcelId]: false });
    }
  };

  const handleSubmit = () => {
    const newErrors: Record<string, boolean> = {};
    let hasError = false;

    treeCrops.forEach((crop) => {
      const density = densities[crop.parcelId];
      if (!density || parseInt(density) <= 0) {
        newErrors[crop.parcelId] = true;
        hasError = true;
      }
    });

    if (hasError) {
      setErrors(newErrors);
      return;
    }

    // Convert to numbers and submit
    const numericDensities: Record<string, number> = {};
    Object.entries(densities).forEach(([id, value]) => {
      numericDensities[id] = parseInt(value);
    });

    onSubmit(numericDensities);
  };

  return (
    <Dialog open={isOpen} modal={true}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TreePine className="w-5 h-5 text-green-600" />
            {t.title}
          </DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>

        <Alert className="bg-blue-50 border-blue-200">
          <Info className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-sm text-blue-800">
            {t.info}
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-4">
          {treeCrops.map((crop) => {
            const suggested = SUGGESTED_DENSITIES[crop.cropType as keyof typeof SUGGESTED_DENSITIES];
            return (
              <div key={crop.parcelId} className="border rounded-lg p-4 bg-gray-50">
                <div className="grid grid-cols-3 gap-4 mb-3">
                  <div>
                    <Label className="text-xs text-gray-600">{t.cropLabel}</Label>
                    <p className="font-semibold">{crop.cropType}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-600">{t.areaLabel}</Label>
                    <p className="font-semibold">{crop.area.toFixed(2)} ha</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`density-${crop.parcelId}`}>
                    {t.densityLabel} <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id={`density-${crop.parcelId}`}
                    type="text"
                    value={densities[crop.parcelId] || ""}
                    onChange={(e) => handleDensityChange(crop.parcelId, e.target.value)}
                    placeholder={suggested ? suggested.typical.toString() : ""}
                    className={errors[crop.parcelId] ? "border-red-500" : ""}
                  />
                  {suggested && (
                    <p className="text-xs text-gray-600">
                      {t.suggestion}: {suggested.min} - {suggested.max} {t.perHa}
                    </p>
                  )}
                  {errors[crop.parcelId] && (
                    <p className="text-xs text-red-500">{t.validation}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => window.location.reload()}>
            {t.cancel}
          </Button>
          <Button onClick={handleSubmit} className="bg-green-600 hover:bg-green-700">
            {t.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}