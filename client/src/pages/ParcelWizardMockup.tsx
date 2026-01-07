import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Upload, Leaf, Info, ArrowRight, ArrowLeft, CheckCircle2, MapPin, Trees, Ruler, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Mock data
const mockTerreni = [
  { id: '1', name: 'Terreno Principale', comune: 'Viterbo', superficie: '15.5 ha', foglio: '12', particella: '340' },
  { id: '2', name: 'Campo Nord', comune: 'Roma', superficie: '8.2 ha', foglio: '8', particella: '125' },
  { id: '3', name: 'Oliveto Sud', comune: 'Orvieto', superficie: '3.7 ha', foglio: '5', particella: '89' },
];

const mockCrops = [
  { key: 'frumento', name: 'Frumento', unit: 'ha', rate: 7.5 },
  { key: 'oliveto', name: 'Oliveto', unit: 'plant', rate: 0.02 },
  { key: 'mais', name: 'Mais', unit: 'ha', rate: 13 },
  { key: 'melo', name: 'Melo', unit: 'plant', rate: 0.05 },
];

export default function ParcelWizardMockup() {
  const [entryMode, setEntryMode] = useState<'none' | 'excel' | 'manual' | 'info'>('none');
  const [wizardStep, setWizardStep] = useState(1);
  const [selectedCrop, setSelectedCrop] = useState<typeof mockCrops[0] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTerreno, setSelectedTerreno] = useState<typeof mockTerreni[0] | null>(null);
  const [foglio, setFoglio] = useState('');
  const [particella, setParticella] = useState('');
  const [knowsPlantCount, setKnowsPlantCount] = useState<'yes' | 'no' | null>(null);
  const [plantCount, setPlantCount] = useState('');
  const [surfaceHa, setSurfaceHa] = useState('');
  const [rowSpacing, setRowSpacing] = useState('5');
  const [plantSpacing, setPlantSpacing] = useState('4');

  // Calculate plants from spacing
  const calculatedPlants = surfaceHa && rowSpacing && plantSpacing
    ? Math.floor((parseFloat(surfaceHa) * 10000) / (parseFloat(rowSpacing) * parseFloat(plantSpacing)))
    : 0;

  const finalPlantCount = knowsPlantCount === 'yes' ? parseInt(plantCount) : calculatedPlants;

  // Calculate CO2
  const co2 = selectedCrop && selectedTerreno
    ? selectedCrop.unit === 'ha'
      ? parseFloat(selectedTerreno.superficie) * selectedCrop.rate
      : finalPlantCount * selectedCrop.rate
    : 0;

  const filteredCrops = mockCrops.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const resetWizard = () => {
    setWizardStep(1);
    setSelectedCrop(null);
    setSearchQuery('');
    setSelectedTerreno(null);
    setFoglio('');
    setParticella('');
    setKnowsPlantCount(null);
    setPlantCount('');
    setSurfaceHa('');
  };

  // Entry Mode Selection (3 Buttons)
  if (entryMode === 'none') {
    return (
      <div className="container mx-auto p-8 max-w-5xl">
        <div className="space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold">Parzellen zum Projekt hinzufügen</h1>
            <p className="text-muted-foreground">Wähle wie du deine Parzellen eingeben möchtest</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Excel Upload */}
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-emerald-500"
              onClick={() => setEntryMode('excel')}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-emerald-700">
                  <Upload className="h-6 w-6" />
                  Excel Tabelle
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Schnelle Eingabe mehrerer Parzellen über Excel-Datei
                </p>
                <Badge className="bg-emerald-100 text-emerald-700">
                  Nur für "per Hektar" Kulturen
                </Badge>
              </CardContent>
            </Card>

            {/* Manual Entry */}
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-blue-500"
              onClick={() => { setEntryMode('manual'); resetWizard(); }}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-700">
                  <Leaf className="h-6 w-6" />
                  Einzeln eingeben
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Schritt-für-Schritt Eingabe einzelner Parzellen
                </p>
                <Badge className="bg-blue-100 text-blue-700">
                  Für alle Kulturen geeignet
                </Badge>
              </CardContent>
            </Card>

            {/* Info Center */}
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow border-2 hover:border-purple-500"
              onClick={() => setEntryMode('info')}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-700">
                  <Info className="h-6 w-6" />
                  Info-Zentrum
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Erklärung: Pro Hektar vs Pro Baum
                </p>
                <Badge className="bg-purple-100 text-purple-700">
                  Hilfe & Informationen
                </Badge>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Info Center
  if (entryMode === 'info') {
    return (
      <div className="container mx-auto p-8 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Info className="h-6 w-6 text-purple-600" />
              Info-Zentrum: CO₂-Berechnung verstehen
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 rounded-lg border-l-4 border-emerald-500">
                <div className="flex items-center gap-2 mb-2">
                  <Ruler className="h-5 w-5 text-emerald-600" />
                  <h3 className="font-semibold text-emerald-900">Pro Hektar Berechnung</h3>
                </div>
                <p className="text-sm text-emerald-800 mb-2">
                  Für Feld-Kulturen wie Weizen, Mais, Gerste, etc.
                </p>
                <code className="block bg-emerald-100 p-2 rounded text-sm">
                  CO₂ = Hektare × Rate
                </code>
                <p className="text-xs text-emerald-700 mt-2">
                  Beispiel: 5 ha Frumento × 7.5 t/ha = 37.5 t CO₂
                </p>
              </div>

              <div className="p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                <div className="flex items-center gap-2 mb-2">
                  <Trees className="h-5 w-5 text-blue-600" />
                  <h3 className="font-semibold text-blue-900">Pro Baum Berechnung</h3>
                </div>
                <p className="text-sm text-blue-800 mb-2">
                  Für Bäume und Obstplantagen wie Oliveto, Melo, Cipresso, etc.
                </p>
                <code className="block bg-blue-100 p-2 rounded text-sm">
                  CO₂ = Anzahl Bäume × Rate
                </code>
                <p className="text-xs text-blue-700 mt-2">
                  Beispiel: 200 Olivenbäume × 0.02 t/Baum = 4.0 t CO₂
                </p>
              </div>
            </div>

            <Button onClick={() => setEntryMode('none')} variant="outline" className="w-full">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Zurück zur Auswahl
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Excel Mode
  if (entryMode === 'excel') {
    return (
      <div className="container mx-auto p-8 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-6 w-6 text-emerald-600" />
              Excel Upload
            </CardTitle>
            <CardDescription>Bestehende Excel-Upload Funktion (bereits implementiert)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert className="border-emerald-200 bg-emerald-50">
              <Info className="h-4 w-4 text-emerald-600" />
              <AlertDescription className="text-emerald-800">
                Diese Funktion ist bereits vollständig implementiert im bestehenden System.
                Excel-Upload funktioniert für "per Hektar" Kulturen.
              </AlertDescription>
            </Alert>
            <Button onClick={() => setEntryMode('none')} variant="outline" className="w-full">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Zurück zur Auswahl
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Manual Wizard
  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Leaf className="h-6 w-6 text-blue-600" />
              Parzelle einzeln eingeben
            </span>
            <Badge variant="outline">Schritt {wizardStep} von 5</Badge>
          </CardTitle>
          <div className="flex gap-2 mt-4">
            {[1, 2, 3, 4, 5].map((step) => (
              <div
                key={step}
                className={`h-2 flex-1 rounded ${
                  step <= wizardStep ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              />
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Step 1: Crop Search */}
          {wizardStep === 1 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Welche Pflanze möchtest du eingeben?</h3>
              <div className="space-y-2">
                <Label>Suche nach Kultur</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="z.B. Oliveto, Frumento, Mais..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredCrops.map((crop) => (
                  <div
                    key={crop.key}
                    onClick={() => {
                      setSelectedCrop(crop);
                      setWizardStep(2);
                    }}
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      crop.unit === 'ha'
                        ? 'border-emerald-200 hover:border-emerald-500 bg-emerald-50/30'
                        : 'border-blue-200 hover:border-blue-500 bg-blue-50/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {crop.unit === 'ha' ? (
                          <Ruler className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Trees className="h-5 w-5 text-blue-600" />
                        )}
                        <span className="font-medium">{crop.name}</span>
                      </div>
                      <Badge className={crop.unit === 'ha' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}>
                        {crop.unit === 'ha' ? 'per Hektar' : 'per Baum'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Terreno Selection */}
          {wizardStep === 2 && selectedCrop && (
            <div className="space-y-4">
              <Alert className="border-blue-200 bg-blue-50">
                <Info className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800">
                  Gewählt: <strong>{selectedCrop.name}</strong> ({selectedCrop.unit === 'ha' ? 'per Hektar' : 'per Baum'})
                </AlertDescription>
              </Alert>
              <h3 className="text-lg font-semibold">Wähle das registrierte Terreno (aus KYC)</h3>
              <p className="text-sm text-muted-foreground">
                Diese Terreni wurden bereits im KYC-Prozess registriert
              </p>
              <div className="space-y-2">
                {mockTerreni.map((terreno) => (
                  <div
                    key={terreno.id}
                    onClick={() => {
                      setSelectedTerreno(terreno);
                      setWizardStep(3);
                    }}
                    className="p-4 rounded-lg border-2 border-gray-200 hover:border-emerald-500 cursor-pointer transition-all bg-white hover:bg-emerald-50/30"
                  >
                    <div className="flex items-center gap-3">
                      <MapPin className="h-5 w-5 text-emerald-600" />
                      <div className="flex-1">
                        <div className="font-medium">{terreno.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {terreno.comune} • {terreno.superficie} • Foglio {terreno.foglio}, Particella {terreno.particella}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Button onClick={() => setWizardStep(1)} variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Zurück
              </Button>
            </div>
          )}

          {/* Step 3: Foglio/Particella */}
          {wizardStep === 3 && selectedTerreno && (
            <div className="space-y-4">
              <Alert className="border-emerald-200 bg-emerald-50">
                <MapPin className="h-4 w-4 text-emerald-600" />
                <AlertDescription className="text-emerald-800">
                  Terreno: <strong>{selectedTerreno.name}</strong> ({selectedTerreno.comune})
                </AlertDescription>
              </Alert>
              <h3 className="text-lg font-semibold">Parzellen-Details eingeben</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Foglio</Label>
                  <Input
                    placeholder={`Standard: ${selectedTerreno.foglio}`}
                    value={foglio}
                    onChange={(e) => setFoglio(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Particella</Label>
                  <Input
                    placeholder={`Standard: ${selectedTerreno.particella}`}
                    value={particella}
                    onChange={(e) => setParticella(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <Button onClick={() => setWizardStep(2)} variant="outline" className="flex-1">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Zurück
                </Button>
                <Button onClick={() => setWizardStep(4)} className="flex-1">
                  Weiter
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Plant Count (only for plant-based crops) */}
          {wizardStep === 4 && selectedCrop && (
            <div className="space-y-4">
              {selectedCrop.unit === 'plant' ? (
                <>
                  <h3 className="text-lg font-semibold">Weißt du die Anzahl der Bäume für diese Parzelle?</h3>
                  <RadioGroup value={knowsPlantCount || ''} onValueChange={(v) => setKnowsPlantCount(v as any)}>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg">
                      <RadioGroupItem value="yes" id="yes" />
                      <Label htmlFor="yes" className="flex-1 cursor-pointer">
                        Ja, ich kenne die Anzahl der Bäume
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2 p-3 border rounded-lg">
                      <RadioGroupItem value="no" id="no" />
                      <Label htmlFor="no" className="flex-1 cursor-pointer">
                        Nein, ich kenne nur die Abstände
                      </Label>
                    </div>
                  </RadioGroup>

                  {knowsPlantCount === 'yes' && (
                    <div className="space-y-2">
                      <Label>Anzahl der Bäume</Label>
                      <Input
                        type="number"
                        placeholder="z.B. 200"
                        value={plantCount}
                        onChange={(e) => setPlantCount(e.target.value)}
                      />
                    </div>
                  )}

                  {knowsPlantCount === 'no' && (
                    <div className="space-y-4 p-4 bg-blue-50 rounded-lg">
                      <p className="text-sm text-blue-800">
                        Das System berechnet die Anzahl der Bäume aus den Abständen
                      </p>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs">Superficie (ha)</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={surfaceHa}
                            onChange={(e) => setSurfaceHa(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Reihenabstand (m)</Label>
                          <Input
                            type="number"
                            step="0.1"
                            value={rowSpacing}
                            onChange={(e) => setRowSpacing(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Baumabstand (m)</Label>
                          <Input
                            type="number"
                            step="0.1"
                            value={plantSpacing}
                            onChange={(e) => setPlantSpacing(e.target.value)}
                          />
                        </div>
                      </div>
                      <Alert className="border-blue-300 bg-blue-100">
                        <Trees className="h-4 w-4 text-blue-600" />
                        <AlertDescription className="text-blue-800">
                          Berechnet: <strong>{calculatedPlants} Bäume</strong>
                        </AlertDescription>
                      </Alert>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button onClick={() => setWizardStep(3)} variant="outline" className="flex-1">
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Zurück
                    </Button>
                    <Button 
                      onClick={() => setWizardStep(5)} 
                      className="flex-1"
                      disabled={!knowsPlantCount || (knowsPlantCount === 'yes' && !plantCount) || (knowsPlantCount === 'no' && !surfaceHa)}
                    >
                      Weiter
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </div>
                </>
              ) : (
                // For ha-based crops, skip directly
                <>
                  <Alert className="border-emerald-200 bg-emerald-50">
                    <Info className="h-4 w-4 text-emerald-600" />
                    <AlertDescription className="text-emerald-800">
                      {selectedCrop.name} wird per Hektar berechnet. Die Superficie kommt vom Terreno.
                    </AlertDescription>
                  </Alert>
                  <div className="flex gap-3">
                    <Button onClick={() => setWizardStep(3)} variant="outline" className="flex-1">
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Zurück
                    </Button>
                    <Button onClick={() => setWizardStep(5)} className="flex-1">
                      Weiter
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Step 5: Summary & Confirmation */}
          {wizardStep === 5 && selectedCrop && selectedTerreno && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Zusammenfassung & Bestätigung</h3>
              
              <div className="space-y-3">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-muted-foreground">Kultur</div>
                  <div className="font-medium">{selectedCrop.name}</div>
                </div>
                
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-muted-foreground">Terreno</div>
                  <div className="font-medium">{selectedTerreno.name} ({selectedTerreno.comune})</div>
                </div>

                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-muted-foreground">Parzelle</div>
                  <div className="font-medium">Foglio {foglio || selectedTerreno.foglio}, Particella {particella || selectedTerreno.particella}</div>
                </div>

                {selectedCrop.unit === 'plant' && (
                  <div className="p-4 bg-blue-50 rounded-lg">
                    <div className="text-sm text-blue-600">Anzahl Bäume</div>
                    <div className="font-medium text-blue-900">{finalPlantCount} Bäume</div>
                  </div>
                )}

                <Alert className="border-green-200 bg-green-50">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-900">
                    <strong className="block mb-1">CO₂ Absorption:</strong>
                    <span className="text-2xl font-bold">{co2.toFixed(2)} t</span>
                    <div className="text-sm mt-2 text-green-700">
                      {selectedCrop.unit === 'ha' 
                        ? `${selectedTerreno.superficie} × ${selectedCrop.rate} t/ha`
                        : `${finalPlantCount} Bäume × ${selectedCrop.rate} t/Baum`
                      }
                    </div>
                  </AlertDescription>
                </Alert>
              </div>

              <div className="flex gap-3">
                <Button onClick={() => setWizardStep(4)} variant="outline" className="flex-1">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Zurück
                </Button>
                <Button className="flex-1 bg-green-600 hover:bg-green-700">
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Zum Projekt hinzufügen
                </Button>
              </div>
            </div>
          )}

          {/* Cancel */}
          <Button onClick={() => { setEntryMode('none'); resetWizard(); }} variant="ghost" className="w-full">
            Abbrechen
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
