import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { MapPin, Satellite, Globe, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

/**
 * Cadastral Test Page - Test Italian cadastral services
 * This page tests the new Italian cadastral service integration
 * and demonstrates the fallback to Google geocoding
 */
export default function CadastralTestPage() {
  const { toast } = useToast();
  
  // Service availability test results
  const [serviceResults, setServiceResults] = useState<any>(null);
  const [testingServices, setTestingServices] = useState(false);
  
  // Parcel geocoding test
  const [parcelForm, setParcelForm] = useState({
    comune: 'Roma',
    provincia: 'RM', 
    foglio: '123',
    particella: '456',
    localita: ''
  });
  const [geocodingResults, setGeocodingResults] = useState<any>(null);
  const [geocodingLoading, setGeocodingLoading] = useState(false);

  /**
   * Test Italian cadastral services availability
   */
  const testCadastralServices = async () => {
    setTestingServices(true);
    try {
      const response = await fetch('/api/test-cadastral');
      const data = await response.json();
      
      setServiceResults(data);
      
      if (data.success && data.summary.hasWorkingService) {
        toast({
          title: "🏛️ Servizi Catastali Disponibili!",
          description: `Trovati ${data.summary.availableServices.length} servizi attivi`,
          variant: "default"
        });
      } else {
        toast({
          title: "❌ Servizi Catastali Non Disponibili",
          description: "Fallback a Google Maps necessario",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Cadastral test error:', error);
      toast({
        title: "Errore Test",
        description: "Impossibile testare i servizi catastali",
        variant: "destructive"
      });
    } finally {
      setTestingServices(false);
    }
  };

  /**
   * Test parcel geocoding with cadastral services + Google fallback
   */
  const testParcelGeocoding = async () => {
    setGeocodingLoading(true);
    try {
      const response = await fetch('/api/geocode-parcel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parcelForm)
      });
      
      const data = await response.json();
      setGeocodingResults(data);
      
      if (response.ok) {
        const sourceLabel = data.source === 'cadastral' ? '🏛️ Catasto' : 
                          data.source === 'google_fallback' ? '🌍 Google' : '📍 Manuale';
        
        toast({
          title: `${sourceLabel} - Coordinate Trovate!`,
          description: `Lat: ${data.latitude.toFixed(6)}, Lng: ${data.longitude.toFixed(6)}`,
          variant: data.source === 'cadastral' ? 'default' : 'destructive'
        });
      } else {
        toast({
          title: "❌ Geocodifica Fallita", 
          description: data.error || "Impossibile trovare le coordinate",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Geocoding error:', error);
      toast({
        title: "Errore Geocodifica",
        description: "Errore durante la richiesta",
        variant: "destructive"
      });
    } finally {
      setGeocodingLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <MapPin className="w-8 h-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold">Test Servizi Catastali Italiani</h1>
          <p className="text-gray-600">Verifica disponibilità servizi catastali e test geocodifica parcelle</p>
        </div>
      </div>

      {/* SERVICE AVAILABILITY TEST */}
      <Card className="border-l-4 border-l-blue-500">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Test Disponibilità Servizi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={testCadastralServices} 
            disabled={testingServices}
            className="w-full"
          >
            {testingServices ? 'Testando servizi...' : '🔍 Testa Servizi Catastali Italiani'}
          </Button>
          
          {serviceResults && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <ServiceStatus 
                  name="Agenzia delle Entrate"
                  available={serviceResults.results.agenziaEntrate}
                  icon="🏛️"
                />
                <ServiceStatus 
                  name="Geoportale Nazionale"
                  available={serviceResults.results.geoportaleNazionale}
                  icon="🌍"
                />
                <ServiceStatus 
                  name="INSPIRE Cadastral"
                  available={serviceResults.results.inspireCadastral}
                  icon="🇪🇺"
                />
              </div>
              
              {serviceResults.results.errors.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-5 h-5 text-yellow-600" />
                    <span className="font-semibold text-yellow-800">Errori Servizi</span>
                  </div>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    {serviceResults.results.errors.map((error: string, index: number) => (
                      <li key={index}>• {error}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* PARCEL GEOCODING TEST */}
      <Card className="border-l-4 border-l-emerald-500">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Satellite className="w-5 h-5" />
            Test Geocodifica Parcella
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <Label htmlFor="comune">Comune *</Label>
              <Input
                id="comune"
                value={parcelForm.comune}
                onChange={(e) => setParcelForm({...parcelForm, comune: e.target.value})}
                placeholder="Es: Roma"
              />
            </div>
            <div>
              <Label htmlFor="provincia">Provincia *</Label>
              <Input
                id="provincia"
                value={parcelForm.provincia}
                onChange={(e) => setParcelForm({...parcelForm, provincia: e.target.value})}
                placeholder="Es: RM"
              />
            </div>
            <div>
              <Label htmlFor="foglio">Foglio</Label>
              <Input
                id="foglio"
                value={parcelForm.foglio}
                onChange={(e) => setParcelForm({...parcelForm, foglio: e.target.value})}
                placeholder="Es: 123"
              />
            </div>
            <div>
              <Label htmlFor="particella">Particella</Label>
              <Input
                id="particella"
                value={parcelForm.particella}
                onChange={(e) => setParcelForm({...parcelForm, particella: e.target.value})}
                placeholder="Es: 456"
              />
            </div>
            <div>
              <Label htmlFor="localita">Località</Label>
              <Input
                id="localita"
                value={parcelForm.localita}
                onChange={(e) => setParcelForm({...parcelForm, localita: e.target.value})}
                placeholder="Opzionale"
              />
            </div>
          </div>
          
          <Button 
            onClick={testParcelGeocoding}
            disabled={geocodingLoading || !parcelForm.comune || !parcelForm.provincia}
            className="w-full"
          >
            {geocodingLoading ? 'Geocodificando...' : '📍 Trova Coordinate Parcella'}
          </Button>
          
          {geocodingResults && (
            <GeocodingResults results={geocodingResults} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Service Status Component
 */
function ServiceStatus({ name, available, icon }: { name: string; available: boolean; icon: string }) {
  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${
      available ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
    }`}>
      <span className="text-2xl">{icon}</span>
      <div className="flex-1">
        <div className="font-semibold text-sm">{name}</div>
        <div className="flex items-center gap-1 mt-1">
          {available ? (
            <>
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-xs text-green-700">Disponibile</span>
            </>
          ) : (
            <>
              <XCircle className="w-4 h-4 text-red-600" />
              <span className="text-xs text-red-700">Non disponibile</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Geocoding Results Component
 */
function GeocodingResults({ results }: { results: any }) {
  const getSourceInfo = (source: string) => {
    switch (source) {
      case 'cadastral':
        return { icon: '🏛️', label: 'Catasto Italiano', color: 'bg-blue-100 text-blue-800' };
      case 'google_fallback':
        return { icon: '🌍', label: 'Google Maps', color: 'bg-yellow-100 text-yellow-800' };
      case 'manual':
        return { icon: '📍', label: 'Manuale', color: 'bg-green-100 text-green-800' };
      default:
        return { icon: '❓', label: 'Sconosciuto', color: 'bg-gray-100 text-gray-800' };
    }
  };

  const sourceInfo = getSourceInfo(results.source);

  return (
    <div className="bg-gray-50 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Risultati Geocodifica</h3>
        <Badge className={sourceInfo.color}>
          {sourceInfo.icon} {sourceInfo.label}
        </Badge>
      </div>
      
      <Separator />
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <span className="text-sm font-medium text-gray-500">Coordinaten</span>
          <div className="text-lg font-mono">
            {results.latitude?.toFixed(6)}, {results.longitude?.toFixed(6)}
          </div>
        </div>
        <div>
          <span className="text-sm font-medium text-gray-500">Precisione</span>
          <div className="text-lg">
            <Badge variant={results.accuracy === 'precise' ? 'default' : 'secondary'}>
              {results.accuracy === 'precise' ? 'Preciso' : 
               results.accuracy === 'approximate' ? 'Approssimativo' : 'Municipale'}
            </Badge>
          </div>
        </div>
      </div>

      {results.formattedAddress && (
        <div>
          <span className="text-sm font-medium text-gray-500">Indirizzo</span>
          <div className="text-sm">{results.formattedAddress}</div>
        </div>
      )}

      {results.message && (
        <div className="text-sm text-blue-600 bg-blue-50 p-2 rounded">
          {results.message}
        </div>
      )}

      {results.warning && (
        <div className="text-sm text-yellow-700 bg-yellow-50 p-2 rounded">
          {results.warning}
        </div>
      )}

      {results.googleMapsUrl && (
        <div className="pt-2">
          <a 
            href={results.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 underline"
          >
            <MapPin className="w-4 h-4" />
            Visualizza su Google Maps
          </a>
        </div>
      )}
    </div>
  );
}