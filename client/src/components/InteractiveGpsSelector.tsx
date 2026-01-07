import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { MapPin, Download, Square } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import html2canvas from 'html2canvas';
import { useLanguage } from '@/hooks/useLanguage';

// Google Maps TypeScript declarations
declare global {
  interface Window {
    google: any;
    initMap: () => void;
  }
}

// Translation für GPS selector
const translations = {
  en: {
    title: "GPS Location Selection",
    pointMode: "Select Point",
    polygonMode: "Draw Area",
    downloadImage: "Download Screenshot",
    loadingMap: "Loading Map...",
    noCoordinates: "No GPS coordinates selected",
    address: "Address:",
    enterAddress: "Enter address to search...",
    searchingLocation: "Searching location...",
    locationFound: "Location found",
    locationNotFound: "Location not found",
    screenshot: "Map Screenshot",
    screenshotSuccess: "Screenshot downloaded successfully"
  },
  it: {
    title: "Selezione Posizione GPS",
    pointMode: "Seleziona Punto",
    polygonMode: "Disegna Area",
    downloadImage: "Scarica Screenshot",
    loadingMap: "Caricamento Mappa...",
    noCoordinates: "Nessuna coordinata GPS selezionata",
    address: "Indirizzo:",
    enterAddress: "Inserisci indirizzo per cercare...",
    searchingLocation: "Ricerca posizione...",
    locationFound: "Posizione trovata",
    locationNotFound: "Posizione non trovata",
    screenshot: "Screenshot Mappa",
    screenshotSuccess: "Screenshot scaricato con successo"
  }
};

// Typen für GPS Koordinaten und Polygon Punkte
interface Coordinates {
  lat: number;
  lng: number;
}

interface PolygonPoint {
  id: string;
  lat: number;
  lng: number;
}

// 🎨 HTML5 CANVAS POLYGON DRAWING: Core Interface Definitions
interface Point2D {
  x: number;
  y: number;
}

interface VertexHandle {
  id: string;
  position: Point2D;
  latLng: any;
  radius: number;
  isVisible: boolean;
  isSelected: boolean;
  isDragging: boolean;
}

interface EdgeHandle {
  id: string;
  position: Point2D;
  edgeIndex: number;
  isVisible: boolean;
  isHovered: boolean;
}

type DrawingMode = 'idle' | 'drawing' | 'editing';

interface HitTestResult {
  type: 'none' | 'vertex' | 'edge';
  vertexIndex?: number;
  edgeIndex?: number;
}

interface InteractiveGpsSelectorProps {
  onCoordinatesChange: (coordinates: Coordinates) => void;
  onPolygonChange: (points: PolygonPoint[]) => void;
  onMapImageChange?: (imageUrl: string | null) => void;
  initialCoordinates?: Coordinates | null;
  initialPolygon?: PolygonPoint[];
  mode?: 'point' | 'polygon';
  municipalityName?: string;
  className?: string;
}

export function InteractiveGpsSelector({
  onCoordinatesChange,
  onPolygonChange,
  onMapImageChange,
  initialCoordinates,
  initialPolygon,
  mode = 'point',
  municipalityName = '',
  className = ''
}: InteractiveGpsSelectorProps) {
  const { currentLanguage } = useLanguage();
  const { toast } = useToast();
  const t = translations[currentLanguage];
  
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const polygonRef = useRef<any>(null);
  const drawingManagerRef = useRef<any>(null);
  
  // 🎨 HTML5 CANVAS POLYGON DRAWING: Complete Canvas-based Polygon System
  const canvasOverlayRef = useRef<any>(null);
  const polygonDrawingSystemRef = useRef<any>(null);
  
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [currentMode, setCurrentMode] = useState(mode);
  const [selectedPoint, setSelectedPoint] = useState<Coordinates | null>(initialCoordinates || null);
  const [polygonPoints, setPolygonPoints] = useState<PolygonPoint[]>(() => {
    console.log('🔄 Initializing polygonPoints with:', initialPolygon?.length || 0, 'points');
    return initialPolygon || [];
  });
  const [isCapturingImage, setIsCapturingImage] = useState(false);
  
  // 🎨 CANVAS FOUNDATION: State Management
  const [canvasReady, setCanvasReady] = useState(false);
  
  // FIX: Refs to prevent infinite loops
  const lastAppliedCoordsRef = useRef<Coordinates | null>(null);
  const lastEmittedCoordsRef = useRef<Coordinates | null>(null);
  const hasInitializedRef = useRef(false);
  
  // FIX: Helper function for coordinate comparison
  const areCoordsEqual = (a: Coordinates | null, b: Coordinates | null, eps = 1e-6) => {
    if (!a || !b) return a === b;
    return Math.abs(a.lat - b.lat) < eps && Math.abs(a.lng - b.lng) < eps;
  };

  // Google Maps Script laden
  const loadGoogleMaps = useCallback(() => {
    // FIX: Check if Google Maps is already loaded to prevent duplicate loading
    if (window.google && window.google.maps) {
      console.log('✅ Google Maps already loaded, skipping script injection');
      setIsMapLoaded(true);
      return;
    }
    
    const googleMapsLanguage = currentLanguage === 'it' ? 'it' : 'en';
    
    // Remove existing scripts
    const allGoogleScripts = document.querySelectorAll('script[src*="maps.googleapis.com"]');
    allGoogleScripts.forEach(script => script.remove());
    
    // Clear globals
    if (window.google) {
      delete (window as any).google;
    }
    if ((window as any).initMap) {
      delete (window as any).initMap;
    }
    
    setTimeout(() => {
      const script = document.createElement('script');
      script.id = 'google-maps-script';
      script.src = `https://maps.googleapis.com/maps/api/js?key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}&libraries=places&callback=initMap&hl=${googleMapsLanguage}&language=${googleMapsLanguage}&region=${googleMapsLanguage === 'it' ? 'IT' : 'US'}`;
      script.async = true;
      script.defer = true;

      window.initMap = () => {
        console.log('✅ Google Maps initialized via callback');
        setIsMapLoaded(true);
      };

      document.head.appendChild(script);
    }, 100);
  }, [currentLanguage]);

  // Karte initialisieren
  const initializeMap = useCallback(() => {
    if (!mapRef.current || !window.google || mapInstance.current) return;

    const defaultCenter = { lat: 41.8719, lng: 12.5674 }; // Rom
    
    const mapOptions = {
      zoom: municipalityName ? 13 : 6,
      center: initialCoordinates || defaultCenter,
      mapTypeId: window.google.maps.MapTypeId.HYBRID,
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true,
      zoomControl: true,
      gestureHandling: 'greedy'
    };

    mapInstance.current = new window.google.maps.Map(mapRef.current, mapOptions);

    // Municipality-basierte Suche
    if (municipalityName && municipalityName.trim() !== '') {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ 
        address: `${municipalityName}, Italy`,
        componentRestrictions: { country: 'IT' }
      }, (results: any, status: any) => {
        if (status === 'OK' && results[0]) {
          const location = results[0].geometry.location;
          mapInstance.current.setCenter(location);
          mapInstance.current.setZoom(13);
        }
      });
    }

    // Map Click Handler für Point-Modus
    mapInstance.current.addListener('click', handleMapClick);

    // 🎨 HTML5 CANVAS POLYGON DRAWING: Initialize Canvas-based Polygon System
    if (currentMode === 'polygon') {
      console.log('🎨 Initializing Canvas Polygon Drawing System');
      initializeCanvasPolygonDrawing();
    }

    // Initial Marker/Polygon anzeigen
    if (initialCoordinates && currentMode === 'point') {
      addMarker(initialCoordinates);
    }
    if (initialPolygon && initialPolygon.length > 0 && currentMode === 'polygon') {
      drawPolygon(initialPolygon);
    }
  }, [isMapLoaded, municipalityName, initialCoordinates, initialPolygon, currentMode]);

  // 🎨 CANVAS FOUNDATION: OverlayView Implementation (Step 1)
  const initializeCanvasOverlay = useCallback(() => {
    if (!mapInstance.current || !window.google || canvasOverlayRef.current) return;

    // Create minimal Canvas Overlay class
    class CanvasFoundationOverlay extends window.google.maps.OverlayView {
      private canvas: HTMLCanvasElement | null = null;
      private ctx: CanvasRenderingContext2D | null = null;
      
      onAdd(): void {
        
        // Create canvas element
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'absolute';
        this.canvas.style.left = '0';
        this.canvas.style.top = '0';
        this.canvas.style.pointerEvents = 'none'; // Non-interactive for now
        // No zIndex - let overlayLayer handle stacking order
        this.canvas.id = 'polygon-drawing-canvas';
        
        // Get 2D context
        this.ctx = this.canvas.getContext('2d');
        if (!this.ctx) return;
        
        // Add to overlay layer (NON-INTERACTIVE) - Fix Event Blocking
        const panes = this.getPanes();
        if (panes) {
          panes.overlayLayer.appendChild(this.canvas);
        }
      }
      
      draw(): void {
        const projection = this.getProjection();
        if (!projection || !this.canvas || !this.ctx) return;
        
        // Get map bounds for proper projection-based sizing
        const map = mapInstance.current;
        const bounds = map.getBounds();
        if (!bounds) return;
        
        // Use OverlayView projection for accurate positioning
        const sw = projection.fromLatLngToDivPixel(bounds.getSouthWest());
        const ne = projection.fromLatLngToDivPixel(bounds.getNorthEast());
        if (!sw || !ne) return;
        
        // Calculate proper canvas dimensions
        const width = Math.abs(ne.x - sw.x);
        const height = Math.abs(sw.y - ne.y);
        
        // Position canvas using projection coordinates
        this.canvas.style.left = Math.min(sw.x, ne.x) + 'px';
        this.canvas.style.top = Math.min(sw.y, ne.y) + 'px';
        this.canvas.style.width = width + 'px';
        this.canvas.style.height = height + 'px';
        
        // Set canvas resolution for high DPI
        this.canvas.width = width * window.devicePixelRatio;
        this.canvas.height = height * window.devicePixelRatio;
        
        // Scale context for high DPI
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        
        // Clear canvas
        this.ctx.clearRect(0, 0, width, height);
        
        // Clear canvas - ready for future drawing features
        // (Visual indicator removed to prevent log flood)
      }
      
      onRemove(): void {
        if (this.canvas && this.canvas.parentNode) {
          this.canvas.parentNode.removeChild(this.canvas);
        }
      }
    }
    
    // Initialize and attach overlay
    canvasOverlayRef.current = new CanvasFoundationOverlay();
    canvasOverlayRef.current.setMap(mapInstance.current);
    setCanvasReady(true);
  }, []);

  // 🎨 HTML5 CANVAS POLYGON DRAWING: RE-ENABLED FOR VISUAL PIN FEEDBACK
  const initializeCanvasPolygonDrawing = useCallback(() => {
    console.log('✅ Canvas polygon system ENABLED for visual pin feedback');
    console.log('🎯 Initializing visual markers and polygon drawing');
    
    if (!mapInstance.current || !(window as any).google || polygonDrawingSystemRef.current) {
      console.log('🎨 Canvas polygon initialization skipped:', {
        hasMap: !!mapInstance.current,
        hasGoogle: !!(window as any).google,
        hasExistingSystem: !!polygonDrawingSystemRef.current
      });
      return;
    }
    console.log('🎨 Creating new PolygonDrawingOverlay');

    // Create the complete PolygonDrawingOverlay class
    class PolygonDrawingOverlay extends (window as any).google.maps.OverlayView {
      private canvas!: HTMLCanvasElement;
      private ctx!: CanvasRenderingContext2D;
      private projection: any | null = null;
      
      // Drawing state
      private currentMode: DrawingMode = 'idle';
      private polygonPoints: PolygonPoint[] = [];
      private vertexHandles: VertexHandle[] = [];
      private edgeHandles: EdgeHandle[] = [];
      private selectedVertexIndex: number = -1;
      private isDrawing: boolean = false;
      private isDragging: boolean = false;
      private activePointerId: number | null = null;
      
      // Drawing preview
      private previewPoints: PolygonPoint[] = [];
      private previewLine: Point2D | null = null;
      
      // Visual constants matching existing styling
      private readonly POLYGON_FILL_COLOR = '#4F46E5';
      private readonly POLYGON_FILL_OPACITY = 0.3;
      private readonly POLYGON_STROKE_COLOR = '#4F46E5';
      private readonly POLYGON_STROKE_WIDTH = 2;
      private readonly VERTEX_HANDLE_RADIUS = 8;
      private readonly MIN_VERTICES = 3;

      constructor(
        private map: any,
        private onPolygonComplete: (points: PolygonPoint[]) => void,
        private onPolygonUpdate: (points: PolygonPoint[]) => void
      ) {
        super();
        this.setMap(map);
      }

      onAdd(): void {
        // Create canvas element
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'absolute';
        this.canvas.style.pointerEvents = 'auto';
        this.canvas.style.left = '0';
        this.canvas.style.top = '0';
        this.canvas.style.width = '100%';
        this.canvas.style.height = '100%';
        this.canvas.style.touchAction = 'none';
        this.canvas.id = 'polygon-drawing-canvas';
        
        this.ctx = this.canvas.getContext('2d')!;
        
        // Add to overlay layer with proper z-index
        const panes = this.getPanes()!;
        panes.overlayMouseTarget.appendChild(this.canvas);
        
        // Set up event listeners
        this.setupEventListeners();
      }

      draw(): void {
        const projection = this.getProjection();
        if (!projection) return;
        
        this.projection = projection;
        this.updateCanvasSize();
        this.updateVertexHandles();
        this.redrawCanvas();
      }

      onRemove(): void {
        if (this.canvas && this.canvas.parentNode) {
          this.canvas.parentNode.removeChild(this.canvas);
        }
        this.cleanup();
      }

      // 🎯 COORDINATE CONVERSION METHODS
      private latLngToPixel(latLng: any): Point2D {
        if (!this.projection) throw new Error('Projection not available');
        const pixelPoint = this.projection.fromLatLngToDivPixel(latLng);
        if (!pixelPoint) throw new Error('Invalid coordinate conversion');
        return { x: pixelPoint.x, y: pixelPoint.y };
      }

      private pixelToLatLng(pixel: Point2D): any {
        if (!this.projection) throw new Error('Projection not available');
        const divPixel = new window.google.maps.Point(pixel.x, pixel.y);
        const latLng = this.projection.fromDivPixelToLatLng(divPixel);
        if (!latLng) throw new Error('Invalid pixel conversion');
        return latLng;
      }

      // 🎯 EVENT HANDLING SYSTEM
      private setupEventListeners(): void {
        // Mouse events
        this.canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
        this.canvas.addEventListener('dblclick', this.handleDoubleClick.bind(this));
        this.canvas.addEventListener('contextmenu', this.handleContextMenu.bind(this));
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', this.handleTouchStart.bind(this));
        this.canvas.addEventListener('touchmove', this.handleTouchMove.bind(this));
        this.canvas.addEventListener('touchend', this.handleTouchEnd.bind(this));
        
        // Keyboard events
        document.addEventListener('keydown', this.handleKeyDown.bind(this));
        
        // Map events for synchronization
        this.map.addListener('bounds_changed', () => this.scheduleRedraw());
        this.map.addListener('zoom_changed', () => this.scheduleRedraw());
      }

      private getPointerPosition(event: MouseEvent | TouchEvent): Point2D {
        const rect = this.canvas.getBoundingClientRect();
        let clientX: number, clientY: number;
        
        if ('touches' in event && event.touches.length > 0) {
          clientX = event.touches[0].clientX;
          clientY = event.touches[0].clientY;
        } else {
          clientX = (event as MouseEvent).clientX;
          clientY = (event as MouseEvent).clientY;
        }
        
        return {
          x: (clientX - rect.left) * (this.canvas.width / rect.width),
          y: (clientY - rect.top) * (this.canvas.height / rect.height)
        };
      }

      private handleMouseDown(event: MouseEvent): void {
        event.preventDefault();
        const point = this.getPointerPosition(event);
        this.handlePointerStart(point, event.button === 2);
      }

      private handleMouseMove(event: MouseEvent): void {
        event.preventDefault();
        const point = this.getPointerPosition(event);
        this.handlePointerMove(point);
      }

      private handleMouseUp(event: MouseEvent): void {
        event.preventDefault();
        const point = this.getPointerPosition(event);
        this.handlePointerEnd(point);
      }

      private handleDoubleClick(event: MouseEvent): void {
        event.preventDefault();
        if (this.currentMode === 'drawing' && this.previewPoints.length >= this.MIN_VERTICES) {
          this.completePolygon();
        }
      }

      private handleContextMenu(event: MouseEvent): void {
        event.preventDefault();
        const point = this.getPointerPosition(event);
        this.handleVertexDeletion(point);
      }

      private handleTouchStart(event: TouchEvent): void {
        event.preventDefault();
        if (event.touches.length === 1) {
          const point = this.getPointerPosition(event);
          this.handlePointerStart(point, false);
        }
      }

      private handleTouchMove(event: TouchEvent): void {
        event.preventDefault();
        if (event.touches.length === 1) {
          const point = this.getPointerPosition(event);
          this.handlePointerMove(point);
        }
      }

      private handleTouchEnd(event: TouchEvent): void {
        event.preventDefault();
        if (event.changedTouches.length === 1) {
          const point = this.getPointerPosition(event);
          this.handlePointerEnd(point);
        }
      }

      private handleKeyDown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
          if (this.currentMode === 'drawing' && this.previewPoints.length >= this.MIN_VERTICES) {
            this.completePolygon();
          } else {
            this.setMode('idle');
          }
        }
      }

      // 🎯 DRAWING LOGIC
      private handlePointerStart(point: Point2D, isRightClick: boolean): void {
        if (isRightClick) {
          this.handleVertexDeletion(point);
          return;
        }

        const hitResult = this.hitTest(point);

        if (this.currentMode === 'drawing') {
          // Add vertex to current polygon
          const latLng = this.pixelToLatLng(point);
          const newPoint: PolygonPoint = {
            id: `point-${this.previewPoints.length}`,
            lat: latLng.lat(),
            lng: latLng.lng()
          };
          this.previewPoints.push(newPoint);
          this.scheduleRedraw();
          
        } else if (this.currentMode === 'editing') {
          if (hitResult.type === 'vertex' && hitResult.vertexIndex !== undefined) {
            // Start vertex dragging
            this.selectedVertexIndex = hitResult.vertexIndex;
            this.isDragging = true;
            this.updateVertexHandle(this.selectedVertexIndex, true);
            this.preventMapInteraction(true);
          } else if (hitResult.type === 'edge' && hitResult.edgeIndex !== undefined) {
            // Insert new vertex
            this.insertVertex(hitResult.edgeIndex, point);
          }
        }
      }

      private handlePointerMove(point: Point2D): void {
        if (this.currentMode === 'drawing') {
          this.previewLine = point;
          this.scheduleRedraw();
        } else if (this.currentMode === 'editing' && this.isDragging && this.selectedVertexIndex >= 0) {
          // Update vertex position
          const latLng = this.pixelToLatLng(point);
          this.polygonPoints[this.selectedVertexIndex].lat = latLng.lat();
          this.polygonPoints[this.selectedVertexIndex].lng = latLng.lng();
          this.onPolygonUpdate(this.polygonPoints);
          this.scheduleRedraw();
        }
      }

      private handlePointerEnd(point: Point2D): void {
        if (this.isDragging) {
          this.isDragging = false;
          this.updateVertexHandle(this.selectedVertexIndex, false);
          this.preventMapInteraction(false);
        }
      }

      private completePolygon(): void {
        if (this.previewPoints.length >= this.MIN_VERTICES) {
          this.polygonPoints = [...this.previewPoints];
          this.previewPoints = [];
          this.previewLine = null;
          this.setMode('editing');
          this.onPolygonComplete(this.polygonPoints);
        }
      }

      // 🎯 HIT TESTING
      private hitTest(point: Point2D): HitTestResult {
        // Test vertex handles first
        for (let i = 0; i < this.vertexHandles.length; i++) {
          const handle = this.vertexHandles[i];
          const distance = this.calculateDistance(point, handle.position);
          if (distance <= handle.radius + 5) {
            return { type: 'vertex', vertexIndex: i };
          }
        }

        // Test edge handles
        for (let i = 0; i < this.edgeHandles.length; i++) {
          const handle = this.edgeHandles[i];
          const distance = this.calculateDistance(point, handle.position);
          if (distance <= 10) {
            return { type: 'edge', edgeIndex: i };
          }
        }

        return { type: 'none' };
      }

      private calculateDistance(p1: Point2D, p2: Point2D): number {
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        return Math.sqrt(dx * dx + dy * dy);
      }

      // 🎯 VERTEX EDITING
      private insertVertex(edgeIndex: number, point: Point2D): void {
        const latLng = this.pixelToLatLng(point);
        const newPoint: PolygonPoint = {
          id: `point-${Date.now()}`,
          lat: latLng.lat(),
          lng: latLng.lng()
        };
        
        this.polygonPoints.splice(edgeIndex + 1, 0, newPoint);
        this.selectedVertexIndex = edgeIndex + 1;
        this.onPolygonUpdate(this.polygonPoints);
        this.scheduleRedraw();
      }

      private handleVertexDeletion(point: Point2D): void {
        if (this.currentMode !== 'editing') return;
        if (this.polygonPoints.length <= this.MIN_VERTICES) return;

        const hitResult = this.hitTest(point);
        if (hitResult.type === 'vertex' && hitResult.vertexIndex !== undefined) {
          this.polygonPoints.splice(hitResult.vertexIndex, 1);
          this.selectedVertexIndex = -1;
          this.onPolygonUpdate(this.polygonPoints);
          this.scheduleRedraw();
        }
      }

      // 🎯 VISUAL RENDERING
      private updateCanvasSize(): void {
        if (!this.canvas) return;
        
        const mapDiv = this.map.getDiv();
        const mapRect = mapDiv.getBoundingClientRect();
        
        this.canvas.style.width = `${mapRect.width}px`;
        this.canvas.style.height = `${mapRect.height}px`;
        this.canvas.width = mapRect.width * devicePixelRatio;
        this.canvas.height = mapRect.height * devicePixelRatio;
        
        this.ctx.scale(devicePixelRatio, devicePixelRatio);
      }

      private updateVertexHandles(): void {
        if (!this.projection) return;

        const points = this.currentMode === 'editing' ? this.polygonPoints : this.previewPoints;
        
        this.vertexHandles = points.map((point, index) => {
          const pixelPos = this.latLngToPixel(new window.google.maps.LatLng(point.lat, point.lng));
          return {
            id: `vertex-${index}`,
            position: pixelPos,
            latLng: new window.google.maps.LatLng(point.lat, point.lng),
            radius: this.VERTEX_HANDLE_RADIUS,
            isVisible: true,
            isSelected: index === this.selectedVertexIndex,
            isDragging: index === this.selectedVertexIndex && this.isDragging
          };
        });

        // Update edge handles for editing mode
        if (this.currentMode === 'editing' && this.vertexHandles.length > 2) {
          this.edgeHandles = [];
          for (let i = 0; i < this.vertexHandles.length; i++) {
            const current = this.vertexHandles[i];
            const next = this.vertexHandles[(i + 1) % this.vertexHandles.length];
            
            const midPoint: Point2D = {
              x: (current.position.x + next.position.x) / 2,
              y: (current.position.y + next.position.y) / 2
            };

            this.edgeHandles.push({
              id: `edge-${i}`,
              position: midPoint,
              edgeIndex: i,
              isVisible: true,
              isHovered: false
            });
          }
        }
      }

      private redrawCanvas(): void {
        if (!this.ctx) return;

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width / devicePixelRatio, this.canvas.height / devicePixelRatio);

        // Draw completed polygon
        if (this.polygonPoints.length > 0) {
          this.drawPolygon(this.polygonPoints, false);
        }

        // Draw preview polygon
        if (this.previewPoints.length > 0) {
          this.drawPolygon(this.previewPoints, true);
        }

        // Draw preview line
        if (this.previewLine && this.previewPoints.length > 0) {
          this.drawPreviewLine();
        }

        // Draw handles in editing mode
        if (this.currentMode === 'editing') {
          this.drawEdgeHandles();
          this.drawVertexHandles();
        }
      }

      private drawPolygon(points: PolygonPoint[], isPreview: boolean): void {
        if (points.length < 2) return;

        const pixelPoints = points.map(point => 
          this.latLngToPixel(new window.google.maps.LatLng(point.lat, point.lng))
        );

        // Draw filled polygon
        if (points.length >= 3) {
          this.ctx.beginPath();
          this.ctx.moveTo(pixelPoints[0].x, pixelPoints[0].y);
          for (let i = 1; i < pixelPoints.length; i++) {
            this.ctx.lineTo(pixelPoints[i].x, pixelPoints[i].y);
          }
          this.ctx.closePath();
          
          this.ctx.fillStyle = isPreview ? 
            `${this.POLYGON_FILL_COLOR}40` : 
            `${this.POLYGON_FILL_COLOR}${Math.round(this.POLYGON_FILL_OPACITY * 255).toString(16).padStart(2, '0')}`;
          this.ctx.fill();
        }

        // Draw polygon stroke
        this.ctx.beginPath();
        this.ctx.moveTo(pixelPoints[0].x, pixelPoints[0].y);
        for (let i = 1; i < pixelPoints.length; i++) {
          this.ctx.lineTo(pixelPoints[i].x, pixelPoints[i].y);
        }
        if (points.length >= 3) {
          this.ctx.closePath();
        }
        
        this.ctx.strokeStyle = this.POLYGON_STROKE_COLOR;
        this.ctx.lineWidth = this.POLYGON_STROKE_WIDTH;
        this.ctx.stroke();
      }

      private drawPreviewLine(): void {
        if (!this.previewLine || this.previewPoints.length === 0) return;

        const lastPoint = this.previewPoints[this.previewPoints.length - 1];
        const lastPixel = this.latLngToPixel(new window.google.maps.LatLng(lastPoint.lat, lastPoint.lng));

        this.ctx.beginPath();
        this.ctx.moveTo(lastPixel.x, lastPixel.y);
        this.ctx.lineTo(this.previewLine.x, this.previewLine.y);
        this.ctx.strokeStyle = this.POLYGON_STROKE_COLOR;
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([5, 5]);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
      }

      private drawVertexHandles(): void {
        this.vertexHandles.forEach(handle => {
          if (!handle.isVisible) return;

          const fillColor = handle.isDragging ? this.POLYGON_FILL_COLOR :
                          handle.isSelected ? this.POLYGON_FILL_COLOR : '#ffffff';
          const strokeColor = this.POLYGON_STROKE_COLOR;

          // Draw shadow
          this.ctx.beginPath();
          this.ctx.arc(handle.position.x + 1, handle.position.y + 1, handle.radius, 0, 2 * Math.PI);
          this.ctx.fillStyle = 'rgba(0,0,0,0.2)';
          this.ctx.fill();

          // Draw handle
          this.ctx.beginPath();
          this.ctx.arc(handle.position.x, handle.position.y, handle.radius, 0, 2 * Math.PI);
          this.ctx.fillStyle = fillColor;
          this.ctx.fill();
          
          this.ctx.strokeStyle = strokeColor;
          this.ctx.lineWidth = 2;
          this.ctx.stroke();

          // Draw selection indicator
          if (handle.isSelected) {
            this.ctx.beginPath();
            this.ctx.arc(handle.position.x, handle.position.y, handle.radius + 3, 0, 2 * Math.PI);
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
          }
        });
      }

      private drawEdgeHandles(): void {
        this.edgeHandles.forEach(handle => {
          if (!handle.isVisible) return;

          const size = 6;
          const fillColor = handle.isHovered ? this.POLYGON_FILL_COLOR : '#ffffff';

          this.ctx.fillStyle = fillColor;
          this.ctx.fillRect(
            handle.position.x - size / 2,
            handle.position.y - size / 2,
            size,
            size
          );

          this.ctx.strokeStyle = this.POLYGON_STROKE_COLOR;
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(
            handle.position.x - size / 2,
            handle.position.y - size / 2,
            size,
            size
          );
        });
      }

      // 🎯 UTILITY METHODS
      private updateVertexHandle(index: number, isDragging: boolean): void {
        if (index >= 0 && index < this.vertexHandles.length) {
          this.vertexHandles[index].isDragging = isDragging;
          this.vertexHandles[index].isSelected = true;
        }
      }

      private preventMapInteraction(prevent: boolean): void {
        const mapDiv = this.map.getDiv();
        if (!this.canvas) {
          console.warn('Canvas not initialized for preventMapInteraction');
          return;
        }
        if (prevent) {
          mapDiv.style.pointerEvents = 'none';
          this.canvas.style.pointerEvents = 'auto';
        } else {
          mapDiv.style.pointerEvents = 'auto';
          this.canvas.style.pointerEvents = 'auto';
        }
      }

      private scheduleRedraw(): void {
        requestAnimationFrame(() => this.redrawCanvas());
      }

      private cleanup(): void {
        // Remove event listeners
        if (this.canvas) {
          this.canvas.removeEventListener('mousedown', this.handleMouseDown.bind(this));
          this.canvas.removeEventListener('mousemove', this.handleMouseMove.bind(this));
          this.canvas.removeEventListener('mouseup', this.handleMouseUp.bind(this));
          this.canvas.removeEventListener('dblclick', this.handleDoubleClick.bind(this));
          this.canvas.removeEventListener('contextmenu', this.handleContextMenu.bind(this));
        }
        
        document.removeEventListener('keydown', this.handleKeyDown.bind(this));
        this.preventMapInteraction(false);
      }

      // 🎯 PUBLIC INTERFACE
      setMode(mode: DrawingMode): void {
        if (this.currentMode === mode) return;

        // Wait for canvas to be ready
        if (!this.canvas) {
          console.warn('Canvas not ready, deferring mode change to:', mode);
          // Try again after a short delay
          setTimeout(() => this.setMode(mode), 100);
          return;
        }

        // Cleanup current mode
        if (this.currentMode === 'drawing' && this.previewPoints.length > 0) {
          if (this.previewPoints.length >= this.MIN_VERTICES) {
            this.completePolygon();
          } else {
            this.previewPoints = [];
            this.previewLine = null;
          }
        }

        this.currentMode = mode;
        this.selectedVertexIndex = -1;
        this.isDragging = false;
        this.preventMapInteraction(false);
        this.scheduleRedraw();
      }

      getCurrentMode(): DrawingMode {
        return this.currentMode;
      }

      loadPolygon(points: PolygonPoint[]): void {
        this.polygonPoints = points;
        this.setMode('editing');
        this.scheduleRedraw();
      }

      getCurrentPolygon(): PolygonPoint[] {
        return [...this.polygonPoints];
      }

      clearPolygon(): void {
        console.log('🧹 Clearing polygon');
        this.polygonPoints = [];
        this.previewPoints = [];
        this.previewLine = null;
        this.setMode('idle');
        this.scheduleRedraw();
      }
    }

    // Initialize the polygon drawing system
    console.log('🎨 Creating PolygonDrawingOverlay instance');
    const polygonDrawingOverlay = new PolygonDrawingOverlay(
      mapInstance.current,
      (points: PolygonPoint[]) => {
        console.log('📍 Polygon complete:', points.length, 'points');
        setPolygonPoints(points);
        onPolygonChange(points);
      },
      (points: PolygonPoint[]) => {
        console.log('📝 Polygon updated:', points.length, 'points');
        setPolygonPoints(points);
        onPolygonChange(points);
      }
    );

    polygonDrawingSystemRef.current = polygonDrawingOverlay;
    console.log('✅ PolygonDrawingOverlay created and assigned to ref');
    
    // Set initial drawing mode with proper timing
    setTimeout(() => {
      if (polygonDrawingSystemRef.current && polygonDrawingSystemRef.current.canvas) {
        console.log('🎯 Setting initial polygon mode to "drawing" (delayed)');
        polygonDrawingSystemRef.current.setMode('drawing');
      } else {
        console.warn('⚠️ Canvas not ready, skipping polygon mode initialization');
      }
    }, 500);
  }, [onPolygonChange]);

  // DIRECT Map Click Handler - NO CANVAS, DIRECT GOOGLE MAPS API
  const handleMapClick = useCallback((event: any) => {
    console.log('🖱️ Map clicked - DIRECT MODE, Event:', event?.latLng ? 'Valid' : 'Invalid');
    
    if (!mapInstance.current || !event?.latLng) {
      console.log('❌ Click ignored - no map or latLng');
      return;
    }

    const clickedPosition = {
      lat: event.latLng.lat(),
      lng: event.latLng.lng()
    };
    
    console.log('📍 DIRECT Processing click at:', clickedPosition, 'Current mode:', currentMode);

    if (currentMode === 'point') {
      // POINT MODE: Set single marker IMMEDIATELY
      console.log('📍 POINT MODE - Creating marker IMMEDIATELY');
      
      // Clear existing marker
      if (markerRef.current) {
        markerRef.current.setMap(null);
      }
      
      // Create new marker IMMEDIATELY
      markerRef.current = new window.google.maps.Marker({
        position: clickedPosition,
        map: mapInstance.current,
        title: 'GPS Position',
        draggable: true,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 15,
          fillColor: '#22c55e',
          fillOpacity: 1,
          strokeWeight: 4,
          strokeColor: '#FFFFFF'
        }
      });
      
      setSelectedPoint(clickedPosition);
      onCoordinatesChange(clickedPosition);
      
      console.log('✅ GREEN MARKER CREATED at:', clickedPosition);
      
    } else if (currentMode === 'polygon') {
      // POLYGON MODE: Add point to polygon IMMEDIATELY
      console.log('📐 POLYGON MODE - Adding point IMMEDIATELY');
      
      // Add point to polygon
      const newPoints = [...polygonPoints, { 
        id: `point-${polygonPoints.length}`,
        lat: clickedPosition.lat,
        lng: clickedPosition.lng
      }];
      
      setPolygonPoints(newPoints);
      onPolygonChange(newPoints);
      
      console.log('📐 Added point to polygon. Total points:', newPoints.length);
      
      // Draw polygon visually if we have enough points
      if (newPoints.length >= 2) {
        // Clear existing polygon
        if (polygonRef.current) {
          polygonRef.current.setMap(null);
        }

        if (newPoints.length === 2) {
          // Draw line for 2 points
          if (window.google && window.google.maps) {
            const lineCoordinates = newPoints.map(point => ({ lat: point.lat, lng: point.lng }));
            
            polygonRef.current = new window.google.maps.Polyline({
              path: lineCoordinates,
              geodesic: true,
              strokeColor: '#22c55e',
              strokeOpacity: 1.0,
              strokeWeight: 3
            });
            
            polygonRef.current.setMap(mapInstance.current);
            console.log('✅ GREEN LINE drawn with 2 points');
          }
        } else {
          // Draw polygon for 3+ points
          const path = newPoints.map(point => ({ lat: point.lat, lng: point.lng }));

          polygonRef.current = new window.google.maps.Polygon({
            paths: path,
            strokeColor: '#22c55e',
            strokeOpacity: 1.0,
            strokeWeight: 3,
            fillColor: '#22c55e',
            fillOpacity: 0.3,
            editable: true,
            draggable: false
          });

          polygonRef.current.setMap(mapInstance.current);
          console.log('✅ GREEN POLYGON drawn with', newPoints.length, 'points');
        }
      }
    }
  }, [currentMode, onCoordinatesChange, polygonPoints, onPolygonChange]);

  // Marker hinzufügen/aktualisieren
  const addMarker = useCallback((position: Coordinates) => {
    if (!mapInstance.current || !window.google) return;

    // Vorherigen Marker entfernen
    if (markerRef.current) {
      try {
        markerRef.current.setMap(null);
      } catch (error) {
        console.log('⚠️ Error removing old marker:', error);
      }
    }

    try {
      markerRef.current = new window.google.maps.Marker({
        position,
        map: mapInstance.current,
        title: 'Feldposition',
        draggable: true,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#dc2626',
          fillOpacity: 1,
          strokeWeight: 4,
          strokeColor: '#FFFFFF'
        }
      });

      // Draggable Marker Handler
      markerRef.current.addListener('dragend', (event: any) => {
        const newPosition = {
          lat: event.latLng.lat(),
          lng: event.latLng.lng()
        };
        setSelectedPoint(newPosition);
        onCoordinatesChange(newPosition);
      });
    } catch (error) {
      console.log('⚠️ Error creating marker:', error);
    }
  }, [onCoordinatesChange]);

  // Polygon zeichnen
  const drawPolygon = useCallback((points: PolygonPoint[]) => {
    if (!mapInstance.current || !window.google || points.length === 0) return;

    // Vorheriges Polygon entfernen
    if (polygonRef.current) {
      polygonRef.current.setMap(null);
    }

    const path = points.map(point => ({ lat: point.lat, lng: point.lng }));

    polygonRef.current = new window.google.maps.Polygon({
      paths: path,
      strokeColor: '#22c55e',
      strokeOpacity: 1.0,
      strokeWeight: 3,
      fillColor: '#22c55e',
      fillOpacity: 0.4,
      editable: true,
      draggable: false
    });

    polygonRef.current.setMap(mapInstance.current);

    // Event Listener für Polygon-Änderungen
    polygonRef.current.getPath().addListener('set_at', updatePolygonCoordinates);
    polygonRef.current.getPath().addListener('insert_at', updatePolygonCoordinates);
    polygonRef.current.getPath().addListener('remove_at', updatePolygonCoordinates);
  }, []);

  // Polygon Koordinaten aktualisieren
  const updatePolygonCoordinates = useCallback(() => {
    if (!polygonRef.current) return;

    const path = polygonRef.current.getPath();
    const coordinates: PolygonPoint[] = [];

    for (let i = 0; i < path.getLength(); i++) {
      const point = path.getAt(i);
      coordinates.push({
        id: `point-${i}`,
        lat: point.lat(),
        lng: point.lng()
      });
    }

    setPolygonPoints(coordinates);
    onPolygonChange(coordinates);
  }, [onPolygonChange]);

  // DIRECT Mode Switching - No Canvas, Clean & Simple
  const switchMode = useCallback((newMode: 'point' | 'polygon') => {
    console.log('🔄 DIRECT Mode switch requested:', currentMode, '->', newMode);
    
    setCurrentMode(newMode);

    if (!mapInstance.current) {
      console.log('❌ Mode switch failed - no map instance');
      return;
    }
    
    if (newMode === 'polygon') {
      console.log('🔧 Switching to POLYGON mode - DIRECT');
      
      // Remove point marker when switching to polygon mode
      if (markerRef.current) {
        markerRef.current.setMap(null);
        markerRef.current = null;
        console.log('📍 Point marker removed');
      }
      setSelectedPoint(null);
      
    } else if (newMode === 'point') {
      console.log('🔧 Switching to POINT mode - DIRECT');
      
      // Clear polygon data when switching to point mode
      if (polygonRef.current) {
        polygonRef.current.setMap(null);
        polygonRef.current = null;
        console.log('📐 Polygon cleared');
      }
      setPolygonPoints([]);
    }
    
    console.log('✅ DIRECT Mode switch completed to:', newMode);
  }, [currentMode]);

  // 🎨 HTML5 CANVAS POLYGON DRAWING: Enhanced Clear All Function
  const clearAll = useCallback(() => {
    // Clear point marker
    if (markerRef.current) {
      markerRef.current.setMap(null);
      markerRef.current = null;
    }
    
    // Clear legacy polygon
    if (polygonRef.current) {
      polygonRef.current.setMap(null);
      polygonRef.current = null;
    }
    
    // Clean up deprecated drawing manager
    if (drawingManagerRef.current) {
      drawingManagerRef.current.setMap(null);
      drawingManagerRef.current = null;
    }

    // Clear Canvas polygon system
    if (polygonDrawingSystemRef.current) {
      polygonDrawingSystemRef.current.clearPolygon();
    }

    setSelectedPoint(null);
    setPolygonPoints([]);
    
    // Re-initialize if in polygon mode
    if (currentMode === 'polygon' && polygonDrawingSystemRef.current) {
      polygonDrawingSystemRef.current.setMode('drawing');
    }
  }, [currentMode]);

  // Screenshot erstellen mit Google Static Maps API
  const captureMapImage = useCallback(async () => {
    setIsCapturingImage(true);
    try {
      // Bestimme GPS-Koordinaten basierend auf aktueller Auswahl
      let coordinates: { latitude: number; longitude: number } | null = null;
      let entityType = 'parcel';
      let entityId = `map-${Date.now()}`;

      if (currentMode === 'point' && selectedPoint) {
        coordinates = { latitude: selectedPoint.lat, longitude: selectedPoint.lng };
        entityType = 'point';
        entityId = `point-${selectedPoint.lat}-${selectedPoint.lng}`;
      } else if (currentMode === 'polygon' && polygonPoints.length > 0) {
        // Berechne Mittelpunkt des Polygons
        const latSum = polygonPoints.reduce((sum, point) => sum + point.lat, 0);
        const lngSum = polygonPoints.reduce((sum, point) => sum + point.lng, 0);
        coordinates = { 
          latitude: latSum / polygonPoints.length, 
          longitude: lngSum / polygonPoints.length 
        };
        entityType = 'polygon';
        entityId = `polygon-${polygonPoints.length}-points`;
      } else if (mapInstance.current) {
        // Fallback: Aktuelles Kartenzentrum verwenden
        const center = mapInstance.current.getCenter();
        coordinates = { latitude: center.lat(), longitude: center.lng() };
        entityType = 'map-center';
        entityId = `center-${Date.now()}`;
      }

      if (!coordinates) {
        toast({
          title: currentLanguage === 'it' ? "Errore" : "Error",
          description: currentLanguage === 'it' ? 
            "Nessuna posizione disponibile per screenshot" : 
            "No location available for screenshot",
          variant: "destructive",
        });
        return;
      }

      console.log(`📸 Capturing satellite snapshot:`, coordinates);

      // API-Call zur Google Static Maps Service
      const response = await fetch('/api/geolocation/snapshot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          entityType,
          entityId,
          options: {
            zoom: mapInstance.current?.getZoom() || 16,
            size: "640x640",
            maptype: "satellite",
            format: "png",
            scale: 2
          }
        })
      });

      const data = await response.json();
      
      if (data.success && data.snapshot) {
        console.log(`✅ Snapshot ready:`, data.snapshot);
        
        // FIX: Use proper download link instead of window.open() to avoid 404
        const link = document.createElement('a');
        link.href = data.snapshot.snapshotUrl;
        link.download = `satellite-snapshot-${Date.now()}.png`;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast({
          title: currentLanguage === 'it' ? "Screenshot Completato" : "Screenshot Complete",
          description: currentLanguage === 'it' ? 
            "Screenshot satellite scaricato con successo" : 
            "Satellite screenshot downloaded successfully",
        });
      } else {
        throw new Error(data.message || 'Failed to generate screenshot');
      }
    } catch (error) {
      console.error('Screenshot error:', error);
      toast({
        title: currentLanguage === 'it' ? "Errore Screenshot" : "Screenshot Error",
        description: currentLanguage === 'it' ? 
          "Impossibile creare screenshot satellite" : 
          "Failed to create satellite screenshot",
        variant: "destructive",
      });
    } finally {
      setIsCapturingImage(false);
    }
  }, [currentMode, selectedPoint, polygonPoints, mapInstance, toast, currentLanguage]);

  // FIX: Update map when coordinates change WITHOUT causing infinite loop
  useEffect(() => {
    if (!mapInstance.current || !initialCoordinates || !initialCoordinates.lat || !initialCoordinates.lng) return;
    
    // Only update if coordinates actually changed
    const changed = !areCoordsEqual(lastAppliedCoordsRef.current, initialCoordinates);
    if (changed) {
      console.log('🗺️ Centering map to new coordinates:', initialCoordinates);
      lastAppliedCoordsRef.current = initialCoordinates;
      
      // Center map
      mapInstance.current.setCenter({ lat: initialCoordinates.lat, lng: initialCoordinates.lng });
      
      // Only zoom on first initialization
      if (!hasInitializedRef.current) {
        mapInstance.current.setZoom(15);
        hasInitializedRef.current = true;
      }
      
      // Update visual marker only (no callbacks)
      if (currentMode === 'point') {
        addMarker({ lat: initialCoordinates.lat, lng: initialCoordinates.lng });
        setSelectedPoint({ lat: initialCoordinates.lat, lng: initialCoordinates.lng });
        // NO onCoordinatesChange here! This was causing the infinite loop
      }
    }
  }, [initialCoordinates, currentMode]); // Removed addMarker and onCoordinatesChange from dependencies

  // Effects
  useEffect(() => {
    if (!isMapLoaded) {
      loadGoogleMaps();
    }
  }, [loadGoogleMaps, isMapLoaded]);

  useEffect(() => {
    if (isMapLoaded) {
      initializeMap();
    }
  }, [isMapLoaded, initializeMap]);

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex items-center gap-3 mb-4">
        <h3 className="text-lg font-semibold">{t.title}</h3>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            switchMode('point');
          }}
          variant={currentMode === 'point' ? 'default' : 'outline'}
          size="sm"
          data-testid="button-mode-point"
        >
          <MapPin className="w-4 h-4 mr-2" />
          {t.pointMode}
        </Button>

        <Button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            switchMode('polygon');
          }}
          variant={currentMode === 'polygon' ? 'default' : 'outline'}
          size="sm"
          data-testid="button-mode-polygon"
          style={{ display: 'none' }}
        >
          <Square className="w-4 h-4 mr-2" />
          {t.polygonMode}
        </Button>

        <Button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            clearAll();
          }}
          variant="outline"
          size="sm"
          data-testid="button-clear-all"
        >
          Clear All
        </Button>

        <Button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            captureMapImage();
          }}
          variant="outline"
          size="sm"
          disabled={isCapturingImage}
          data-testid="button-download-screenshot"
          style={{ display: 'none' }}
        >
          <Download className="w-4 h-4 mr-2" />
          {isCapturingImage ? 'Capturing...' : t.downloadImage}
        </Button>
      </div>

      {/* SCHRITT-FÜR-SCHRITT ANWEISUNGEN */}
      <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mb-4">
        <h4 className="font-semibold text-blue-800 mb-2">
          📍 {currentLanguage === 'it' ? 'Come identificare la tua area agricola:' : 'How to identify your agricultural area:'}
        </h4>
        <ol className="text-sm text-blue-700 space-y-1">
          <li>1. {currentLanguage === 'it' ? 'Zoom sulla mappa per trovare la tua proprietà agricola' : 'Zoom on the map to find your agricultural property'}</li>
          <li>2. {currentLanguage === 'it' ? 'Clicca esattamente sul centro della tua area agricola' : 'Click exactly on the center of your agricultural area'}</li>
          <li>3. {currentLanguage === 'it' ? 'Un marcatore rosso apparirà con le coordinate GPS' : 'A red marker will appear with GPS coordinates'}</li>
          <li>4. {currentLanguage === 'it' ? 'Verifica che le coordinate siano corrette' : 'Verify that the coordinates are correct'}</li>
        </ol>
      </div>

      {/* Map Container */}
      <div 
        ref={mapRef} 
        className="w-full h-[600px] border rounded-lg overflow-hidden"
        style={{ minHeight: '600px' }}
        data-testid="map-container"
      >
        {!isMapLoaded && (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
              <p className="text-sm text-gray-600">{t.loadingMap}</p>
            </div>
          </div>
        )}
      </div>

      {/* Status Display - REMOVED: Redundant with parent page coordinate display */}
    </div>
  );
}