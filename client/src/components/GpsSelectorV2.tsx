import { useState, useEffect, useRef, useCallback } from 'react';
import { useGoogleMapsLoader } from '@/hooks/useGoogleMapsLoader';
import { useLanguage } from '@/contexts/LanguageContext';
import { Coordinates, PolygonPoint } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MapPin, Square, RotateCcw, Check } from 'lucide-react';

// Google Maps Type Declarations (to avoid @types/googlemaps dependency)
declare global {
  interface Window {
    google: any;
  }
  namespace google {
    namespace maps {
      class Map {
        constructor(element: HTMLElement, options: any);
        addListener(event: string, handler: Function): any;
        setCenter(latLng: any): void;
        setZoom(zoom: number): void;
      }
      class Marker {
        constructor(options: any);
        setMap(map: Map | null): void;
      }
      class Polygon {
        constructor(options: any);
        setMap(map: Map | null): void;
      }
      class Geocoder {
        constructor();
        geocode(request: any, callback: Function): void;
      }
      namespace event {
        function removeListener(listener: any): void;
      }
      enum SymbolPath {
        CIRCLE = 0
      }
      interface MapMouseEvent {
        latLng?: {
          lat(): number;
          lng(): number;
        };
      }
    }
  }
}

/**
 * Modern GPS Selector Component (V2)
 * 
 * IMPROVEMENTS OVER V1:
 * - Clean separation of concerns
 * - Modern hooks-based architecture
 * - Proper Google Maps API management
 * - Canvas-based polygon drawing (no deprecated Drawing API)
 * - Better error handling and loading states
 * - TypeScript-first design
 * - Smaller, more maintainable codebase
 */

interface GpsSelectorV2Props {
  onCoordinatesChange: (coordinates: Coordinates) => void;
  onPolygonChange: (points: PolygonPoint[]) => void;
  onMapImageChange?: (imageUrl: string | null) => void;
  initialCoordinates?: Coordinates | null;
  initialPolygon?: PolygonPoint[];
  mode?: 'point' | 'polygon';
  municipalityName?: string;
  className?: string;
}

export function GpsSelectorV2({
  onCoordinatesChange,
  onPolygonChange,
  onMapImageChange,
  initialCoordinates,
  initialPolygon = [],
  mode = 'point',
  municipalityName,
  className = '',
}: GpsSelectorV2Props) {
  const { currentLanguage } = useLanguage();
  const { isLoaded, isLoading, error } = useGoogleMapsLoader(currentLanguage);
  
  // State Management - Stable refs for map lifecycle
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [selectedCoordinates, setSelectedCoordinates] = useState<Coordinates | null>(initialCoordinates || null);
  const [polygonPoints, setPolygonPoints] = useState<PolygonPoint[]>(initialPolygon);
  const [isDrawing, setIsDrawing] = useState(false);
  
  // Refs - Single source of truth for map objects
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const polygonRef = useRef<google.maps.Polygon | null>(null);
  const clickListenerRef = useRef<any | null>(null);
  
  // Track if user has manually set coordinates - prevents auto-recentering
  const userHasSetCoordinatesRef = useRef(false);
  
  // Stable refs for state access in event handlers
  const isDrawingRef = useRef(isDrawing);
  const modeRef = useRef(mode);
  
  // Update refs when state changes
  useEffect(() => {
    isDrawingRef.current = isDrawing;
  }, [isDrawing]);
  
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  
  // Initialize map when Google Maps is loaded
  useEffect(() => {
    if (!isLoaded || !mapRef.current) return;

    const mapInstance = new google.maps.Map(mapRef.current, {
      zoom: 10,
      center: { lat: 45.0703, lng: 7.6869 }, // Default to Turin, Italy
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: false,
      zoomControl: true,
      gestureHandling: 'cooperative',
    });

    setMap(mapInstance);

    // Only auto-center if user hasn't manually set coordinates yet and no coordinates exist in state
    if (!userHasSetCoordinatesRef.current && !selectedCoordinates) {
      if (municipalityName && !initialCoordinates) {
        const geocoder = new google.maps.Geocoder();
        geocoder.geocode(
          { address: `${municipalityName}, Italy` },
          (results: any, status: any) => {
            if (status === 'OK' && results?.[0] && !userHasSetCoordinatesRef.current && !selectedCoordinates) {
              mapInstance.setCenter(results[0].geometry.location);
              mapInstance.setZoom(13);
            }
          }
        );
      } else if (initialCoordinates) {
        // If initial coordinates exist, center on them instead
        mapInstance.setCenter({ lat: initialCoordinates.lat, lng: initialCoordinates.lng });
        mapInstance.setZoom(15);
      }
    } else if (selectedCoordinates) {
      // If coordinates already exist in state, center on them
      mapInstance.setCenter({ lat: selectedCoordinates.lat, lng: selectedCoordinates.lng });
      mapInstance.setZoom(15);
    }

    return () => {
      // Cleanup markers and polygons
      markersRef.current.forEach(marker => marker.setMap(null));
      markersRef.current = [];
      if (polygonRef.current) {
        polygonRef.current.setMap(null);
        polygonRef.current = null;
      }
    };
  }, [isLoaded, municipalityName]);

  // Setup map click listeners
  useEffect(() => {
    if (!map) return;

    const clickListener = (event: google.maps.MapMouseEvent) => {
      if (!event.latLng) return;

      const coordinates: Coordinates = {
        lat: event.latLng.lat(),
        lng: event.latLng.lng(),
      };

      if (mode === 'point') {
        handlePointSelection(coordinates);
      } else if (mode === 'polygon' && isDrawing) {
        handlePolygonPointAdd(coordinates);
      }
    };

    const listener = map.addListener('click', clickListener);

    return () => {
      google.maps.event.removeListener(listener);
    };
  }, [map, mode, isDrawing]);

  // Handle point selection (mode: 'point')
  const handlePointSelection = useCallback((coordinates: Coordinates) => {
    // Mark that user has manually set coordinates - prevents auto-recentering on city
    userHasSetCoordinatesRef.current = true;
    
    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Create new marker
    if (map) {
      const marker = new google.maps.Marker({
        position: coordinates,
        map: map,
        title: 'Selected Location',
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: '#0ea5e9',
          fillOpacity: 1,
          strokeColor: '#0369a1',
          strokeWeight: 2,
          scale: 8,
        },
      });

      markersRef.current.push(marker);
      
      // CENTER THE MAP ON THE USER'S PIN - this is the final word!
      map.setCenter(coordinates);
      map.setZoom(15);
    }

    setSelectedCoordinates(coordinates);
    onCoordinatesChange(coordinates);
    
    // Generate map image if callback provided
    if (onMapImageChange && map) {
      generateMapImage(coordinates);
    }
  }, [map, onCoordinatesChange, onMapImageChange]);

  // Handle polygon point addition (mode: 'polygon')
  const handlePolygonPointAdd = useCallback((coordinates: Coordinates) => {
    const newPoint: PolygonPoint = {
      id: `point-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      lat: coordinates.lat,
      lng: coordinates.lng,
    };

    const updatedPoints = [...polygonPoints, newPoint];
    setPolygonPoints(updatedPoints);
    onPolygonChange(updatedPoints);

    // Update visual polygon
    updatePolygonDisplay(updatedPoints);
    
    // Add marker for the point
    if (map) {
      const marker = new google.maps.Marker({
        position: coordinates,
        map: map,
        title: `Point ${updatedPoints.length}`,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: '#10b981',
          fillOpacity: 1,
          strokeColor: '#059669',
          strokeWeight: 2,
          scale: 6,
        },
      });

      markersRef.current.push(marker);
    }
  }, [map, polygonPoints, onPolygonChange]);

  // Update polygon display on map
  const updatePolygonDisplay = useCallback((points: PolygonPoint[]) => {
    if (!map) return;

    // Remove existing polygon
    if (polygonRef.current) {
      polygonRef.current.setMap(null);
    }

    // Create new polygon if we have at least 3 points
    if (points.length >= 3) {
      const path = points.map(point => ({ lat: point.lat, lng: point.lng }));
      
      polygonRef.current = new google.maps.Polygon({
        paths: path,
        strokeColor: '#10b981',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#10b981',
        fillOpacity: 0.2,
        map: map,
      });
    }
  }, [map]);

  // Initialize with existing data
  useEffect(() => {
    if (!map) return;

    // Initialize point mode
    if (mode === 'point' && initialCoordinates) {
      handlePointSelection(initialCoordinates);
    }

    // Initialize polygon mode
    if (mode === 'polygon' && initialPolygon.length > 0) {
      // Clear existing markers
      markersRef.current.forEach(marker => marker.setMap(null));
      markersRef.current = [];

      // Add markers for each point
      initialPolygon.forEach((point, index) => {
        const marker = new google.maps.Marker({
          position: { lat: point.lat, lng: point.lng },
          map: map,
          title: `Point ${index + 1}`,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            fillColor: '#10b981',
            fillOpacity: 1,
            strokeColor: '#059669',
            strokeWeight: 2,
            scale: 6,
          },
        });

        markersRef.current.push(marker);
      });

      // Update polygon display
      updatePolygonDisplay(initialPolygon);
    }
  }, [map, mode, initialCoordinates, initialPolygon.length]);

  // Generate map image (placeholder implementation)
  const generateMapImage = useCallback((coordinates: Coordinates) => {
    if (!map || !onMapImageChange) return;
    
    // TODO: Implement proper map image generation
    // For now, return null
    onMapImageChange(null);
  }, [map, onMapImageChange]);

  // Control functions
  const startDrawing = () => {
    setIsDrawing(true);
  };

  const finishDrawing = () => {
    setIsDrawing(false);
  };

  const clearAll = () => {
    // Clear markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];
    
    // Clear polygon
    if (polygonRef.current) {
      polygonRef.current.setMap(null);
      polygonRef.current = null;
    }
    
    // Reset state
    setSelectedCoordinates(null);
    setPolygonPoints([]);
    setIsDrawing(false);
    
    // Notify parent
    if (mode === 'point') {
      // Don't call onCoordinatesChange with null as it might break forms
    } else {
      onPolygonChange([]);
    }
  };

  // Render loading state
  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center justify-center space-x-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span className="text-sm text-gray-600">
              {currentLanguage === 'it' ? 'Caricamento mappa...' : 'Loading map...'}
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Render error state
  if (error) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="text-center">
            <p className="text-sm text-red-600 mb-2">
              {currentLanguage === 'it' ? 'Errore nel caricamento della mappa' : 'Error loading map'}
            </p>
            <p className="text-xs text-gray-500">{error}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardContent className="p-4">
        {/* Controls */}
        <div className="flex flex-wrap gap-2 mb-4">
          {mode === 'polygon' && (
            <>
              <Button
                variant={isDrawing ? "default" : "outline"}
                size="sm"
                onClick={startDrawing}
                disabled={isDrawing}
                data-testid="button-start-drawing"
              >
                <Square className="w-4 h-4 mr-2" />
                {currentLanguage === 'it' ? 'Inizia Disegno' : 'Start Drawing'}
              </Button>
              
              {isDrawing && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={finishDrawing}
                  data-testid="button-finish-drawing"
                >
                  <Check className="w-4 h-4 mr-2" />
                  {currentLanguage === 'it' ? 'Completa' : 'Finish'}
                </Button>
              )}
            </>
          )}
          
          <Button
            variant="outline"
            size="sm"
            onClick={clearAll}
            data-testid="button-clear-gps"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            {currentLanguage === 'it' ? 'Cancella' : 'Clear'}
          </Button>
        </div>

        {/* Status */}
        <div className="mb-4 text-sm text-gray-600">
          {mode === 'point' ? (
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4" />
              <span>
                {selectedCoordinates 
                  ? (currentLanguage === 'it' ? 'Posizione selezionata' : 'Location selected')
                  : (currentLanguage === 'it' ? 'Clicca sulla mappa per selezionare' : 'Click on map to select')
                }
              </span>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <Square className="w-4 h-4" />
              <span>
                {isDrawing 
                  ? (currentLanguage === 'it' ? `Punti: ${polygonPoints.length} - Clicca per aggiungere` : `Points: ${polygonPoints.length} - Click to add`)
                  : (currentLanguage === 'it' ? `Poligono: ${polygonPoints.length} punti` : `Polygon: ${polygonPoints.length} points`)
                }
              </span>
            </div>
          )}
        </div>

        {/* Map Container */}
        <div 
          ref={mapRef} 
          className="w-full h-80 rounded-lg border border-gray-200"
          data-testid="map-container"
        />

        {/* Debug Info (development only) */}
        {import.meta.env.DEV && (
          <div className="mt-2 p-2 bg-gray-50 rounded text-xs">
            <div>Mode: {mode}</div>
            <div>Drawing: {isDrawing ? 'Yes' : 'No'}</div>
            <div>Points: {polygonPoints.length}</div>
            {selectedCoordinates && (
              <div>Selected: {selectedCoordinates.lat.toFixed(6)}, {selectedCoordinates.lng.toFixed(6)}</div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}