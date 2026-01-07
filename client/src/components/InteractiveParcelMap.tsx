import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { 
  MapPin, Shapes, RotateCcw, Save, Loader2, Trash2, 
  Navigation, ZoomIn, ZoomOut, Move3D, Edit, Eye, AlertCircle, Info 
} from 'lucide-react';

interface PolygonPoint {
  lat: number;
  lng: number;
}

interface InteractiveParcelMapProps {
  parcelId: string;
  initialCenter?: { lat: number; lng: number };
  comune?: string;
  foglio?: string;
  particella?: string;
  className?: string;
  readOnly?: boolean;
}

declare global {
  interface Window {
    google: any;
    initInteractiveParcelMap: () => void;
  }
}

export function InteractiveParcelMap({
  parcelId,
  initialCenter,
  comune = '',
  foglio = '',
  particella = '',
  className = '',
  readOnly = false
}: InteractiveParcelMapProps) {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  
  // Map refs and state
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const drawingManagerRef = useRef<any>(null);
  const currentPolygonRef = useRef<any>(null);
  const centerMarkerRef = useRef<any>(null);
  
  // Component state
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [polygonPoints, setPolygonPoints] = useState<PolygonPoint[]>([]);
  const [polygonArea, setPolygonArea] = useState<number | null>(null);
  const [centerPoint, setCenterPoint] = useState<{ lat: number; lng: number } | null>(initialCenter || null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Translations
  const translations = {
    it: {
      title: 'Mappa Interattiva Parcella',
      subtitle: 'Disegna i confini della tua parcella sulla mappa',
      centerOn: 'Centra su',
      drawMode: 'Modalità Disegno',
      viewMode: 'Modalità Visualizzazione',
      clearPolygon: 'Cancella Poligono',
      savePolygon: 'Salva Confini',
      savedPolygon: '✅ Confini salvati',
      polygonArea: 'Area del poligono',
      hectares: 'ettari',
      points: 'punti',
      unsaved: 'Non salvato',
      howToUse: 'Come usare:',
      instructions: {
        start: 'Clicca per iniziare a disegnare i confini della parcella',
        drawing: 'Clicca per aggiungere punti. Doppio-click per terminare.',
        edit: 'Trascina i punti per modificare i confini',
        saved: 'Confini salvati nel database'
      },
      errors: {
        loadMap: 'Errore nel caricamento della mappa',
        savePolygon: 'Errore nel salvataggio del poligono',
        invalidPolygon: 'Il poligono deve avere almeno 3 punti',
        apiKey: 'Chiave API Google Maps non configurata'
      },
      loading: 'Caricamento mappa...',
      noLocation: 'Posizione non trovata per questa parcella'
    },
    en: {
      title: 'Interactive Parcel Map',
      subtitle: 'Draw your parcel boundaries on the map',
      centerOn: 'Center on',
      drawMode: 'Drawing Mode',
      viewMode: 'View Mode',
      clearPolygon: 'Clear Polygon',
      savePolygon: 'Save Boundaries',
      savedPolygon: '✅ Boundaries saved',
      polygonArea: 'Polygon area',
      hectares: 'hectares',
      points: 'points',
      unsaved: 'Unsaved',
      howToUse: 'How to use:',
      instructions: {
        start: 'Click to start drawing parcel boundaries',
        drawing: 'Click to add points. Double-click to finish.',
        edit: 'Drag points to modify boundaries',
        saved: 'Boundaries saved to database'
      },
      errors: {
        loadMap: 'Error loading map',
        savePolygon: 'Error saving polygon',
        invalidPolygon: 'Polygon must have at least 3 points',
        apiKey: 'Google Maps API key not configured'
      },
      loading: 'Loading map...',
      noLocation: 'Location not found for this parcel'
    }
  };

  const t = translations[currentLanguage];

  // Load Google Maps script
  const loadGoogleMaps = useCallback(() => {
    // Check if already loaded
    if (window.google && window.google.maps) {
      setIsMapLoaded(true);
      return;
    }

    // Remove existing scripts
    const existingScript = document.getElementById('google-maps-interactive-parcel');
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.id = 'google-maps-interactive-parcel';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&libraries=geometry,drawing&callback=initInteractiveParcelMap&language=${currentLanguage}&region=${currentLanguage === 'it' ? 'IT' : 'US'}`;
    script.async = true;
    script.defer = true;

    window.initInteractiveParcelMap = () => {
      setIsMapLoaded(true);
    };

    script.onerror = () => {
      toast({
        title: '❌ ' + t.errors.loadMap,
        description: t.errors.apiKey,
        variant: 'destructive'
      });
      setIsLoading(false);
    };

    document.head.appendChild(script);
  }, [currentLanguage, t, toast]);

  // Load existing polygon data
  const loadExistingPolygon = useCallback(async () => {
    try {
      const response = await fetch(`/api/carbon-farming-parcels/${parcelId}/polygon`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.polygonBoundaries && Array.isArray(data.polygonBoundaries)) {
          setPolygonPoints(data.polygonBoundaries);
        }
        if (data.centerPoint) {
          setCenterPoint(data.centerPoint);
        }
        if (data.polygonArea) {
          setPolygonArea(data.polygonArea);
        }
      }
    } catch (error) {
      console.warn('Could not load existing polygon data:', error);
    }
  }, [parcelId]);

  // Initialize map
  const initializeMap = useCallback(() => {
    if (!mapRef.current || !window.google || mapInstance.current) return;

    // Default center (Rome, Italy)
    const defaultCenter = { lat: 41.9028, lng: 12.4964 };
    const mapCenter = centerPoint || initialCenter || defaultCenter;

    // Create map
    const map = new window.google.maps.Map(mapRef.current, {
      center: mapCenter,
      zoom: centerPoint || initialCenter ? 16 : (comune && comune.trim() !== '') ? 13 : 6,
      mapTypeId: window.google.maps.MapTypeId.SATELLITE,
      mapTypeControl: true,
      mapTypeControlOptions: {
        style: window.google.maps.MapTypeControlStyle.DROPDOWN_MENU,
        position: window.google.maps.ControlPosition.TOP_RIGHT
      },
      zoomControl: true,
      streetViewControl: false,
      fullscreenControl: true,
      gestureHandling: 'cooperative'
    });

    mapInstance.current = map;

    // Add red marker at center point (like Overview satellite images)
    if (centerPoint || initialCenter) {
      const markerPosition = centerPoint || initialCenter;
      if (markerPosition) {
        const marker = new window.google.maps.Marker({
          position: markerPosition,
          map: map,
          title: `${comune || ''} F.${foglio || ''} P.${particella || ''}`,
        icon: {
          url: 'data:image/svg+xml;base64,' + btoa(`
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#DC2626"/>
            </svg>
          `),
          scaledSize: new window.google.maps.Size(24, 24),
          anchor: new window.google.maps.Point(12, 24)
        },
        optimized: false
      });
      
      centerMarkerRef.current = marker;
      
      // Add info window with coordinates (like Overview page)
      const infoWindow = new window.google.maps.InfoWindow({
        content: `
          <div style="padding: 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
            <h4 style="margin: 0 0 8px 0; color: #1f2937; font-size: 14px; font-weight: 600;">
              📍 ${comune || ''} F.${foglio || ''} P.${particella || ''}
            </h4>
            <div style="font-size: 12px; color: #6b7280; line-height: 1.4;">
              <div><strong>Latitude:</strong> ${markerPosition.lat.toFixed(6)}°N</div>
              <div><strong>Longitude:</strong> ${markerPosition.lng.toFixed(6)}°E</div>
            </div>
          </div>
        `
      });
      
      marker.addListener('click', () => {
        infoWindow.open(map, marker);
      });
      }
    }

    // If municipality is provided but no GPS coordinates, try to center on municipality
    if (comune && comune.trim() !== '' && !centerPoint && !initialCenter) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode(
        { 
          address: `${comune}, Italy`,
          componentRestrictions: { country: 'IT' }
        },
        (results: any, status: any) => {
          if (status === 'OK' && results?.[0]) {
            const location = results[0].geometry.location;
            map.setCenter(location);
            map.setZoom(13);
            console.log(`🗺️ Map centered on ${comune} via geocoding`);
            
            // Add marker at geocoded location if no initial coordinates
            if (!centerPoint && !initialCenter) {
              const geocodedMarker = new window.google.maps.Marker({
                position: location,
                map: map,
                title: `${comune} (Geocoded Location)`,
                icon: {
                  url: 'data:image/svg+xml;base64,' + btoa(`
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#DC2626"/>
                    </svg>
                  `),
                  scaledSize: new window.google.maps.Size(24, 24),
                  anchor: new window.google.maps.Point(12, 24)
                },
                optimized: false
              });
              
              centerMarkerRef.current = geocodedMarker;
              
              const geocodedInfoWindow = new window.google.maps.InfoWindow({
                content: `
                  <div style="padding: 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
                    <h4 style="margin: 0 0 8px 0; color: #1f2937; font-size: 14px; font-weight: 600;">
                      📍 ${comune} (${currentLanguage === 'it' ? 'Posizione Stimata' : 'Estimated Location'})
                    </h4>
                    <div style="font-size: 12px; color: #6b7280; line-height: 1.4;">
                      <div><strong>Latitude:</strong> ${location.lat().toFixed(6)}°N</div>
                      <div><strong>Longitude:</strong> ${location.lng().toFixed(6)}°E</div>
                      <div style="margin-top: 4px; font-style: italic; color: #f59e0b;">
                        ${currentLanguage === 'it' ? '⚠️ Posizione approssimativa basata su geocodifica' : '⚠️ Approximate position based on geocoding'}
                      </div>
                    </div>
                  </div>
                `
              });
              
              geocodedMarker.addListener('click', () => {
                geocodedInfoWindow.open(map, geocodedMarker);
              });
            }
          }
        }
      );
    }

    // Create drawing manager
    const drawingManager = new window.google.maps.drawing.DrawingManager({
      drawingMode: null,
      drawingControl: false,
      polygonOptions: {
        fillColor: '#2563eb',
        fillOpacity: 0.3,
        strokeColor: '#1d4ed8',
        strokeWeight: 2,
        editable: !readOnly,
        draggable: !readOnly
      }
    });

    drawingManager.setMap(map);
    drawingManagerRef.current = drawingManager;

    // Load existing polygon if available
    if (polygonPoints.length > 0) {
      const polygon = new window.google.maps.Polygon({
        paths: polygonPoints,
        fillColor: '#2563eb',
        fillOpacity: 0.3,
        strokeColor: '#1d4ed8',
        strokeWeight: 2,
        editable: !readOnly,
        draggable: !readOnly
      });
      
      polygon.setMap(map);
      currentPolygonRef.current = polygon;

      // Add event listeners for editing
      if (!readOnly) {
        addPolygonEditListeners(polygon);
      }

      // Fit bounds to polygon
      const bounds = new window.google.maps.LatLngBounds();
      polygonPoints.forEach(point => bounds.extend(point));
      map.fitBounds(bounds);
    }

    // Drawing manager event listeners
    if (!readOnly) {
      window.google.maps.event.addListener(drawingManager, 'polygoncomplete', (polygon: any) => {
        // Remove any existing polygon
        if (currentPolygonRef.current) {
          currentPolygonRef.current.setMap(null);
        }

        currentPolygonRef.current = polygon;
        setIsDrawingMode(false);
        drawingManager.setDrawingMode(null);

        // Get polygon coordinates
        const path = polygon.getPath();
        const coordinates: PolygonPoint[] = [];
        
        for (let i = 0; i < path.getLength(); i++) {
          const latLng = path.getAt(i);
          coordinates.push({
            lat: latLng.lat(),
            lng: latLng.lng()
          });
        }

        setPolygonPoints(coordinates);
        setHasUnsavedChanges(true);

        // Calculate area
        const area = window.google.maps.geometry.spherical.computeArea(path);
        const areaInHectares = area / 10000;
        setPolygonArea(areaInHectares);

        // Calculate center
        const bounds = new window.google.maps.LatLngBounds();
        coordinates.forEach(point => bounds.extend(point));
        const center = bounds.getCenter();
        setCenterPoint({ lat: center.lat(), lng: center.lng() });

        // Add edit listeners
        addPolygonEditListeners(polygon);

        toast({
          title: '✅ ' + t.title,
          description: `${t.polygonArea}: ${areaInHectares.toFixed(3)} ${t.hectares}`
        });
      });
    }

    setIsLoading(false);
  }, [polygonPoints, centerPoint, initialCenter, readOnly, t, toast]);

  // Add polygon edit listeners
  const addPolygonEditListeners = (polygon: any) => {
    if (!polygon || readOnly) return;

    ['set_at', 'insert_at', 'remove_at'].forEach(event => {
      window.google.maps.event.addListener(polygon.getPath(), event, () => {
        const path = polygon.getPath();
        const coordinates: PolygonPoint[] = [];
        
        for (let i = 0; i < path.getLength(); i++) {
          const latLng = path.getAt(i);
          coordinates.push({
            lat: latLng.lat(),
            lng: latLng.lng()
          });
        }

        setPolygonPoints(coordinates);
        setHasUnsavedChanges(true);

        // Recalculate area
        const area = window.google.maps.geometry.spherical.computeArea(path);
        const areaInHectares = area / 10000;
        setPolygonArea(areaInHectares);

        // Recalculate center
        const bounds = new window.google.maps.LatLngBounds();
        coordinates.forEach(point => bounds.extend(point));
        const center = bounds.getCenter();
        setCenterPoint({ lat: center.lat(), lng: center.lng() });
      });
    });
  };

  // Toggle drawing mode
  const toggleDrawingMode = () => {
    if (!drawingManagerRef.current || readOnly) return;

    if (isDrawingMode) {
      setIsDrawingMode(false);
      drawingManagerRef.current.setDrawingMode(null);
    } else {
      setIsDrawingMode(true);
      drawingManagerRef.current.setDrawingMode(window.google.maps.drawing.OverlayType.POLYGON);
    }
  };

  // Clear polygon
  const clearPolygon = () => {
    if (currentPolygonRef.current) {
      currentPolygonRef.current.setMap(null);
      currentPolygonRef.current = null;
    }
    setPolygonPoints([]);
    setPolygonArea(null);
    setHasUnsavedChanges(true);
  };

  // Save polygon to database
  const savePolygon = async () => {
    if (polygonPoints.length < 3) {
      toast({
        title: '❌ ' + t.errors.invalidPolygon,
        description: t.errors.invalidPolygon,
        variant: 'destructive'
      });
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/carbon-farming-parcels/${parcelId}/polygon`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          polygonBoundaries: polygonPoints,
          centerPoint: centerPoint,
          polygonArea: polygonArea
        })
      });

      if (!response.ok) {
        throw new Error('Failed to save polygon');
      }

      setHasUnsavedChanges(false);
      toast({
        title: t.savedPolygon,
        description: t.instructions.saved
      });
    } catch (error) {
      console.error('Error saving polygon:', error);
      toast({
        title: '❌ ' + t.errors.savePolygon,
        description: t.errors.savePolygon,
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Center map on parcel location
  const centerOnParcel = async () => {
    if (!mapInstance.current) return;

    // Try to geocode based on cadastral data
    if (comune && foglio && particella) {
      const geocoder = new window.google.maps.Geocoder();
      const address = `${comune}, Italy`;
      
      geocoder.geocode({ address }, (results: any, status: any) => {
        if (status === 'OK' && results[0]) {
          const location = results[0].geometry.location;
          mapInstance.current.setCenter(location);
          mapInstance.current.setZoom(16);
          setCenterPoint({ lat: location.lat(), lng: location.lng() });
          
          // Update or create center marker
          if (centerMarkerRef.current) {
            centerMarkerRef.current.setPosition(location);
          } else {
            const newMarker = new window.google.maps.Marker({
              position: location,
              map: mapInstance.current,
              title: `${comune} F.${foglio} P.${particella}`,
              icon: {
                url: 'data:image/svg+xml;base64,' + btoa(`
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#DC2626"/>
                  </svg>
                `),
                scaledSize: new window.google.maps.Size(24, 24),
                anchor: new window.google.maps.Point(12, 24)
              },
              optimized: false
            });
            
            const infoWindow = new window.google.maps.InfoWindow({
              content: `
                <div style="padding: 8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
                  <h4 style="margin: 0 0 8px 0; color: #1f2937; font-size: 14px; font-weight: 600;">
                    📍 ${comune} F.${foglio} P.${particella}
                  </h4>
                  <div style="font-size: 12px; color: #6b7280; line-height: 1.4;">
                    <div><strong>Latitude:</strong> ${location.lat().toFixed(6)}°N</div>
                    <div><strong>Longitude:</strong> ${location.lng().toFixed(6)}°E</div>
                  </div>
                </div>
              `
            });
            
            newMarker.addListener('click', () => {
              infoWindow.open(mapInstance.current, newMarker);
            });
            
            centerMarkerRef.current = newMarker;
          }
        } else {
          toast({
            title: '⚠️ ' + t.noLocation,
            description: `${comune}, ${foglio}/${particella}`,
            variant: 'destructive'
          });
        }
      });
    }
  };

  // Load map when component mounts
  useEffect(() => {
    loadGoogleMaps();
    loadExistingPolygon();
  }, [loadGoogleMaps, loadExistingPolygon]);

  // Initialize map when Google Maps loads
  useEffect(() => {
    if (isMapLoaded) {
      initializeMap();
    }
  }, [isMapLoaded, initializeMap]);

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-blue-600" />
            <span>{t.title}</span>
            {polygonPoints.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {polygonPoints.length} {t.points}
              </Badge>
            )}
          </div>
          {hasUnsavedChanges && (
            <Badge variant="outline" className="text-orange-600">
              <AlertCircle className="w-3 h-3 mr-1" />
              {t.unsaved}
            </Badge>
          )}
        </CardTitle>
        <p className="hidden text-sm text-gray-600">
          {t.subtitle} {comune && `• ${comune} F.${foglio} P.${particella}`}
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Controls */}
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant={isDrawingMode ? "default" : "outline"}
              size="sm"
              onClick={toggleDrawingMode}
              disabled={isLoading}
              data-testid="button-toggle-drawing"
              className="hidden"
            >
              <Shapes className="w-4 h-4 mr-2" />
              {isDrawingMode ? t.viewMode : t.drawMode}
            </Button>

            {polygonPoints.length > 0 && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearPolygon}
                  disabled={isLoading}
                  data-testid="button-clear-polygon"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {t.clearPolygon}
                </Button>

                <Button
                  variant="default"
                  size="sm"
                  onClick={savePolygon}
                  disabled={isLoading || isSaving || !hasUnsavedChanges}
                  data-testid="button-save-polygon"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {t.savePolygon}
                </Button>
              </>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={centerOnParcel}
              disabled={isLoading}
              data-testid="button-center-parcel"
              className="hidden"
            >
              <Navigation className="w-4 h-4 mr-2" />
              {t.centerOn} {comune}
            </Button>
          </div>
        )}

        {/* Location and Area info */}
        <div className="space-y-2">
          {(centerPoint || initialCenter) && (
            <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-50 p-2 rounded">
              <MapPin className="w-4 h-4" />
              <span>
                <strong>GPS:</strong> {(centerPoint || initialCenter)?.lat.toFixed(6)}°N, {(centerPoint || initialCenter)?.lng.toFixed(6)}°E
              </span>
            </div>
          )}
          {polygonArea && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Info className="w-4 h-4" />
              <span>
                {t.polygonArea}: <strong>{polygonArea.toFixed(3)} {t.hectares}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Map container */}
        <div className="relative">
          <div
            ref={mapRef}
            className="w-full h-96 rounded-lg border border-gray-300"
            data-testid="map-container"
          />
          
          {isLoading && (
            <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center rounded-lg">
              <div className="flex items-center gap-2 text-gray-600">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>{t.loading}</span>
              </div>
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="hidden text-xs text-gray-500 space-y-1">
          <p>
            <strong>{t.howToUse}</strong>
          </p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>{t.instructions.start}</li>
            <li>{t.instructions.drawing}</li>
            <li>{t.instructions.edit}</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}