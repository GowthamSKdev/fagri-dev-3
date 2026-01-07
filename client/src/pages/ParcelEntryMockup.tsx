import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Ruler, Trees, Upload, Info, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

// Mock crop data
const mockCrops = [
  { key: 'frumento', name: 'Frumento', unit: 'ha', rate: 7.5, category: 'ERBACEE' },
  { key: 'oliveto', name: 'Oliveto', unit: 'plant', rate: 0.02, category: 'ARBOREE' },
  { key: 'mais', name: 'Mais', unit: 'ha', rate: 13, category: 'ERBACEE' },
  { key: 'melo', name: 'Melo', unit: 'plant', rate: 0.05, category: 'ARBOREE' },
  { key: 'sorgo', name: 'Sorgo', unit: 'ha', rate: 20, category: 'ERBACEE' },
  { key: 'cipresso', name: 'Cipresso', unit: 'plant', rate: 0.12, category: 'AGROFORESTALI' },
  { key: 'avena', name: 'Avena', unit: 'ha', rate: 4, category: 'ERBACEE' },
];

export default function ParcelEntryMockup() {
  const [open, setOpen] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState<typeof mockCrops[0] | null>(null);
  const [inputMethod, setInputMethod] = useState<'direct' | 'spacing'>('direct');
  const [surfaceHa, setSurfaceHa] = useState('1.6');
  const [plantCount, setPlantCount] = useState('200');
  const [rowSpacing, setRowSpacing] = useState('5');
  const [plantSpacing, setPlantSpacing] = useState('4');
  const [showExcelResult, setShowExcelResult] = useState(false);

  // Calculate plant count from spacing
  const calculatedPlants = surfaceHa && rowSpacing && plantSpacing
    ? Math.floor((parseFloat(surfaceHa) * 10000) / (parseFloat(rowSpacing) * parseFloat(plantSpacing)))
    : 0;

  const finalPlantCount = inputMethod === 'direct' ? parseInt(plantCount) : calculatedPlants;

  // Calculate CO2
  const co2 = selectedCrop
    ? selectedCrop.unit === 'ha'
      ? parseFloat(surfaceHa) * selectedCrop.rate
      : finalPlantCount * selectedCrop.rate
    : 0;

  return (
    <div className="container mx-auto p-8 space-y-8 max-w-6xl">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">UX Mockup: Smart Parcel Entry</h1>
        <p className="text-muted-foreground">Visual preview of the new per-plant workflow</p>
      </div>

      {/* Excel Upload Result Mockup */}
      <Card className="border-orange-200 bg-orange-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Excel Import Result (Mockup)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={() => setShowExcelResult(!showExcelResult)}
            variant="outline"
          >
            {showExcelResult ? 'Hide' : 'Show'} Import Result
          </Button>

          {showExcelResult && (
            <div className="space-y-4">
              <Alert className="border-green-200 bg-green-50">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">
                  <strong>✅ 23 Righe importate con successo</strong>
                </AlertDescription>
              </Alert>

              <Alert className="border-blue-200 bg-blue-50">
                <AlertCircle className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800 space-y-3">
                  <div>
                    <strong>⚠️ 5 Righe saltate - Inserimento manuale richiesto</strong>
                  </div>
                  <div className="text-sm mt-2">
                    Queste colture richiedono il numero di piante (non ettari):
                  </div>
                  <ul className="text-sm space-y-1 ml-4">
                    <li className="flex items-center gap-2">
                      <Trees className="h-3 w-3" />
                      Oliveto (3 righe)
                    </li>
                    <li className="flex items-center gap-2">
                      <Trees className="h-3 w-3" />
                      Melo (2 righe)
                    </li>
                  </ul>
                  <Button size="sm" className="mt-2">
                    Aggiungi Manualmente
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Manual Entry with Smart Crop Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Aggiungi Riga Manualmente</CardTitle>
          <CardDescription>Intelligent form adapts based on crop type</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Smart Crop Selector */}
          <div className="space-y-2">
            <Label>Seleziona Coltura</Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between"
                  data-testid="button-crop-select"
                >
                  {selectedCrop ? (
                    <span className="flex items-center gap-2">
                      {selectedCrop.unit === 'ha' ? (
                        <Ruler className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Trees className="h-4 w-4 text-blue-600" />
                      )}
                      {selectedCrop.name}
                      <span className={cn(
                        "ml-auto px-2 py-0.5 text-xs rounded-full",
                        selectedCrop.unit === 'ha'
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-blue-100 text-blue-700"
                      )}>
                        {selectedCrop.unit === 'ha' ? 'ettari' : 'piante'}
                      </span>
                    </span>
                  ) : (
                    "Cerca coltura..."
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[400px] p-0">
                <Command>
                  <CommandInput placeholder="Digita per cercare..." />
                  <CommandList>
                    <CommandEmpty>Nessuna coltura trovata.</CommandEmpty>
                    <CommandGroup heading="Colture Disponibili">
                      {mockCrops.map((crop) => (
                        <CommandItem
                          key={crop.key}
                          value={crop.name}
                          onSelect={() => {
                            setSelectedCrop(crop);
                            setOpen(false);
                          }}
                          className={cn(
                            "flex items-center gap-2 cursor-pointer border-l-4",
                            crop.unit === 'ha' ? "border-l-emerald-500" : "border-l-blue-500"
                          )}
                        >
                          {crop.unit === 'ha' ? (
                            <Ruler className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <Trees className="h-4 w-4 text-blue-600" />
                          )}
                          <span className="flex-1">{crop.name}</span>
                          <span className={cn(
                            "px-2 py-0.5 text-xs rounded-full",
                            crop.unit === 'ha'
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-blue-100 text-blue-700"
                          )}>
                            {crop.unit === 'ha' ? 'ettari' : 'piante'}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Dynamic Form based on crop type */}
          {selectedCrop && (
            <>
              {/* Info Banner for plant-based crops */}
              {selectedCrop.unit === 'plant' && (
                <Alert className="border-blue-200 bg-blue-50">
                  <Info className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-800">
                    <strong>{selectedCrop.name}</strong> viene calcolato per numero di piante, non ettari.
                    <br />
                    Calcolo CO₂: <code className="bg-blue-100 px-1 rounded">numero piante × {selectedCrop.rate} t/pianta</code>
                  </AlertDescription>
                </Alert>
              )}

              {/* Per Hectare Input */}
              {selectedCrop.unit === 'ha' && (
                <div className="space-y-4 p-4 rounded-lg border-2 border-emerald-200 bg-emerald-50/30">
                  <div className="space-y-2">
                    <Label>Superficie (ha)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={surfaceHa}
                      onChange={(e) => setSurfaceHa(e.target.value)}
                      className="bg-white"
                      data-testid="input-surface-ha"
                    />
                  </div>
                  <Alert className="border-emerald-300 bg-emerald-100">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <AlertDescription className="text-emerald-900">
                      <strong>CO₂ Assorbita:</strong> {co2.toFixed(2)} t
                      <br />
                      <span className="text-sm">({surfaceHa} ha × {selectedCrop.rate} t/ha)</span>
                    </AlertDescription>
                  </Alert>
                </div>
              )}

              {/* Per Plant Input */}
              {selectedCrop.unit === 'plant' && (
                <div className="space-y-4 p-4 rounded-lg border-2 border-blue-200 bg-blue-50/30">
                  <div className="space-y-2">
                    <Label>Metodo di Calcolo</Label>
                    <RadioGroup value={inputMethod} onValueChange={(v) => setInputMethod(v as any)}>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="direct" id="direct" />
                        <Label htmlFor="direct" className="font-normal cursor-pointer">
                          Numero diretto di piante
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="spacing" id="spacing" />
                        <Label htmlFor="spacing" className="font-normal cursor-pointer">
                          Calcola da spaziatura
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>

                  {inputMethod === 'direct' ? (
                    <div className="space-y-2">
                      <Label>Numero di Piante</Label>
                      <Input
                        type="number"
                        value={plantCount}
                        onChange={(e) => setPlantCount(e.target.value)}
                        className="bg-white"
                        data-testid="input-plant-count"
                      />
                    </div>
                  ) : (
                    <div className="space-y-4 p-3 bg-white rounded border">
                      <p className="text-sm font-medium">Calcolatore Spaziatura</p>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs">Superficie (ha)</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={surfaceHa}
                            onChange={(e) => setSurfaceHa(e.target.value)}
                            data-testid="input-surface-spacing"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Dist. tra file (m)</Label>
                          <Input
                            type="number"
                            step="0.1"
                            value={rowSpacing}
                            onChange={(e) => setRowSpacing(e.target.value)}
                            data-testid="input-row-spacing"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Dist. tra piante (m)</Label>
                          <Input
                            type="number"
                            step="0.1"
                            value={plantSpacing}
                            onChange={(e) => setPlantSpacing(e.target.value)}
                            data-testid="input-plant-spacing"
                          />
                        </div>
                      </div>
                      <Alert className="border-blue-300 bg-blue-50">
                        <Info className="h-4 w-4 text-blue-600" />
                        <AlertDescription className="text-blue-800">
                          <strong>Calcolato:</strong> {calculatedPlants} piante
                        </AlertDescription>
                      </Alert>
                    </div>
                  )}

                  <Alert className="border-blue-300 bg-blue-100">
                    <CheckCircle2 className="h-4 w-4 text-blue-700" />
                    <AlertDescription className="text-blue-900">
                      <strong>CO₂ Assorbita:</strong> {co2.toFixed(2)} t
                      <br />
                      <span className="text-sm">({finalPlantCount} piante × {selectedCrop.rate} t/pianta)</span>
                    </AlertDescription>
                  </Alert>
                </div>
              )}

              <Button className="w-full" size="lg" data-testid="button-save-parcel">
                Salva Riga
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* Legend */}
      <Card className="border-purple-200 bg-purple-50/30">
        <CardHeader>
          <CardTitle className="text-lg">Legenda Visuale</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded border-l-4 border-emerald-500 bg-emerald-50">
              <Ruler className="h-4 w-4 text-emerald-600" />
              <span className="text-sm">Ettari</span>
            </div>
            <span className="text-sm text-muted-foreground">Colture calcolate per superficie (ha × rate)</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded border-l-4 border-blue-500 bg-blue-50">
              <Trees className="h-4 w-4 text-blue-600" />
              <span className="text-sm">Piante</span>
            </div>
            <span className="text-sm text-muted-foreground">Colture calcolate per numero piante (count × rate)</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
