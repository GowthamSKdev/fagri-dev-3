import fetch from 'node-fetch';
import fs from 'fs/promises';
import path from 'path';

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_API_KEY_002;
const CACHE_DIR = './cache/satellite_images';

// Ensure cache directory exists
async function ensureCacheDir() {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
  } catch (error) {
    console.error('Error creating cache directory:', error);
  }
}

interface GeocodeResult {
  latitude: number;
  longitude: number;
  formattedAddress: string;
  googleMapsUrl: string;
}

interface SatelliteImageResult {
  imageUrl: string;
  cachedPath: string;
}

export class GoogleMapsService {
  constructor() {
    ensureCacheDir();
  }

  /**
   * Geocode address to get coordinates
   */
  async geocodeAddress(address: string): Promise<GeocodeResult | null> {
    if (!GOOGLE_MAPS_API_KEY) {
      console.error('Google Maps API key not configured');
      return null;
    }

    try {
      const encodedAddress = encodeURIComponent(address);
      const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodedAddress}&key=${GOOGLE_MAPS_API_KEY}`;
      
      const response = await fetch(geocodeUrl);
      const data = await response.json() as any;
      
      if (data.status === 'OK' && data.results && data.results.length > 0) {
        const result = data.results[0];
        const location = result.geometry.location;
        
        return {
          latitude: location.lat,
          longitude: location.lng,
          formattedAddress: result.formatted_address,
          googleMapsUrl: `https://maps.google.com/maps?q=${location.lat},${location.lng}`
        };
      }
      
      console.warn('Geocoding failed for address:', address, 'Status:', data.status);
      return null;
    } catch (error) {
      console.error('Geocoding error:', error);
      return null;
    }
  }

  /**
   * Build address string from parcel data
   */
  buildAddressFromParcel(parcel: {
    comune?: string | null;
    provincia?: string | null;
    localita?: string | null;
    foglio?: string | null;
    particella?: string | null;
  }): string {
    const parts = [];
    
    if (parcel.localita) parts.push(parcel.localita);
    if (parcel.comune) parts.push(parcel.comune);
    if (parcel.provincia) parts.push(parcel.provincia);
    
    // Add cadastral reference if no location data
    if (parts.length === 0 && (parcel.foglio || parcel.particella)) {
      if (parcel.foglio) parts.push(`Foglio ${parcel.foglio}`);
      if (parcel.particella) parts.push(`Particella ${parcel.particella}`);
    }
    
    // Add Italy at the end for better geocoding
    parts.push('Italia');
    
    return parts.join(', ');
  }

  /**
   * Get satellite image for coordinates
   */
  async getSatelliteImage(
    latitude: number, 
    longitude: number,
    zoom: number = 18,
    size: string = '640x640'
  ): Promise<SatelliteImageResult | null> {
    if (!GOOGLE_MAPS_API_KEY) {
      console.error('Google Maps API key not configured');
      return null;
    }

    try {
      // Generate cache filename based on coordinates and parameters
      const cacheFileName = `sat_${latitude.toFixed(6)}_${longitude.toFixed(6)}_z${zoom}_${size}.jpg`;
      const cachePath = path.join(CACHE_DIR, cacheFileName);
      
      // Check if image is already cached
      try {
        await fs.access(cachePath);
        console.log('Using cached satellite image:', cacheFileName);
        return {
          imageUrl: `/api/satellite-cache/${cacheFileName}`,
          cachedPath: cachePath
        };
      } catch {
        // File doesn't exist, need to fetch
      }
      
      // Fetch from Google Maps Static API
      const staticMapUrl = `https://maps.googleapis.com/maps/api/staticmap?` +
        `center=${latitude},${longitude}` +
        `&zoom=${zoom}` +
        `&size=${size}` +
        `&maptype=satellite` +
        `&key=${GOOGLE_MAPS_API_KEY}`;
      
      const response = await fetch(staticMapUrl);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch satellite image: ${response.statusText}`);
      }
      
      const buffer = await response.buffer();
      
      // Save to cache
      await fs.writeFile(cachePath, buffer);
      console.log('Cached new satellite image:', cacheFileName);
      
      return {
        imageUrl: `/api/satellite-cache/${cacheFileName}`,
        cachedPath: cachePath
      };
    } catch (error) {
      console.error('Error fetching satellite image:', error);
      return null;
    }
  }

  /**
   * Update parcel with Google Maps data
   */
  async enrichParcelWithMapsData(parcel: any): Promise<any> {
    // ✅ FIXED SKIP CONDITION: Only skip if we have both latitude AND longitude (coordinates are essential)
    if (parcel.latitude && parcel.longitude) {
      const enrichedParcel = { ...parcel };
      
      // Still generate missing Google Maps URL if coordinates exist
      if (!parcel.googleMapsUrl) {
        enrichedParcel.googleMapsUrl = `https://maps.google.com/maps?q=${parcel.latitude},${parcel.longitude}`;
      }
      
      // Still get satellite image if missing
      if (!parcel.satelliteImageUrl) {
        const lat = parseFloat(enrichedParcel.latitude);
        const lng = parseFloat(enrichedParcel.longitude);
        
        if (!isNaN(lat) && !isNaN(lng)) {
          const satelliteResult = await this.getSatelliteImage(lat, lng);
          if (satelliteResult) {
            enrichedParcel.satelliteImageUrl = satelliteResult.imageUrl;
          }
        }
      }
      
      return enrichedParcel;
    }

    const enrichedParcel = { ...parcel };

    // ✅ FIXED GEOCODING: Try to geocode if EITHER coordinate is missing
    if (!parcel.latitude || !parcel.longitude) {
      const address = this.buildAddressFromParcel(parcel);
      const geocodeResult = await this.geocodeAddress(address);
      
      if (geocodeResult) {
        // ✅ FIXED COORDINATE WRITING: Ensure proper numeric values are preserved
        enrichedParcel.latitude = geocodeResult.latitude;
        enrichedParcel.longitude = geocodeResult.longitude;
        enrichedParcel.googleMapsUrl = geocodeResult.googleMapsUrl;
        enrichedParcel.lastGeocodingDate = new Date();
        
        // Get satellite image with new coordinates
        const satelliteResult = await this.getSatelliteImage(geocodeResult.latitude, geocodeResult.longitude);
        if (satelliteResult) {
          enrichedParcel.satelliteImageUrl = satelliteResult.imageUrl;
        }
      }
    }

    return enrichedParcel;
  }
}

// Export singleton instance
export const googleMapsService = new GoogleMapsService();