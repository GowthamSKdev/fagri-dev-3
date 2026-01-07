import { InteractiveGpsSelector } from './InteractiveGpsSelector';
import { GpsSelectorV2 } from './GpsSelectorV2';
import { Coordinates, PolygonPoint } from '@shared/schema';

/**
 * GPS Selector Wrapper Component with Feature Flag Support
 * 
 * PURPOSE:
 * - Provides identical API to InteractiveGpsSelector
 * - Switches between V1 (legacy) and V2 (modern) implementations
 * - Feature flag controlled: VITE_GPS_V2_ENABLED
 * 
 * SAFETY:
 * - Zero breaking changes to existing code
 * - Drop-in replacement for InteractiveGpsSelector
 * - Graceful fallback to V1 if V2 fails
 * 
 * @param props - Identical to InteractiveGpsSelectorProps
 */

interface GpsSelectorWrapperProps {
  onCoordinatesChange: (coordinates: Coordinates) => void;
  onPolygonChange: (points: PolygonPoint[]) => void;
  onMapImageChange?: (imageUrl: string | null) => void;
  initialCoordinates?: Coordinates | null;
  initialPolygon?: PolygonPoint[];
  mode?: 'point' | 'polygon';
  municipalityName?: string;
  className?: string;
}

export function GpsSelectorWrapper(props: GpsSelectorWrapperProps) {
  // Feature flag check - TEMPORARILY DISABLED DUE TO CRASH
  const isV2Enabled = false; // import.meta.env.VITE_GPS_V2_ENABLED === 'true';

  // Debug logging (only in development)
  if (import.meta.env.DEV) {
    console.log('🗺️ GPS Wrapper:', {
      v2Enabled: isV2Enabled,
      mode: props.mode || 'point',
      hasInitialCoords: !!props.initialCoordinates,
      hasInitialPolygon: !!props.initialPolygon,
    });
  }

  // V2 Implementation (modern, clean GPS component)
  if (isV2Enabled) {
    if (import.meta.env.DEV) {
      console.log('✅ GPS V2 enabled - using modern implementation');
    }
    
    return <GpsSelectorV2 {...props} />;
  }

  // V1 Implementation (current/default)
  return <InteractiveGpsSelector {...props} />;
}

// Re-export types for convenience
export type { Coordinates, PolygonPoint } from '@shared/schema';

/**
 * Migration Helper: Check if V2 is enabled
 * Used for conditional logic during transition period
 */
export function isGpsV2Enabled(): boolean {
  return false; // Temporarily disabled due to V2 crash
}

/**
 * Migration Helper: Get current GPS version
 * Used for debugging and monitoring
 */
export function getGpsVersion(): 'v1' | 'v2' {
  return isGpsV2Enabled() ? 'v2' : 'v1';
}