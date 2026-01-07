import { ObjectStorageService } from './objectStorage';
import { randomUUID } from 'crypto';

export interface SnapshotCoordinates {
  latitude: number;
  longitude: number;
}

export interface SnapshotResult {
  snapshotKey: string;
  snapshotUrl: string;
  cached: boolean;
  generatedAt?: string;
}

export interface SnapshotOptions {
  zoom?: number;        // Default: 16 (good for parcels)
  size?: string;        // Default: "640x640" (square format)
  maptype?: string;     // Default: "satellite"
  format?: string;      // Default: "png"
  scale?: number;       // Default: 2 (high resolution)
}

/**
 * Google Static Maps Service for generating and caching satellite screenshots
 * Integrates with Object Storage for permanent caching
 */
export class GoogleStaticMapsService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://maps.googleapis.com/maps/api/staticmap';
  private readonly objectStorage: ObjectStorageService;
  private readonly defaultOptions: Required<SnapshotOptions> = {
    zoom: 16,
    size: "640x640", 
    maptype: "satellite",
    format: "png",
    scale: 2
  };

  constructor() {
    this.apiKey = process.env.GOOGLE_API_KEY_002 || '';
    this.objectStorage = new ObjectStorageService();
    
    if (!this.apiKey) {
      console.warn('⚠️ GOOGLE_API_KEY_002 not configured for Static Maps');
    }
  }

  /**
   * Generate or retrieve cached satellite snapshot for coordinates
   * @param coordinates - Latitude and longitude
   * @param entityType - Type of entity ('asset' | 'parcel')
   * @param entityId - Unique identifier for the entity
   * @param options - Optional customization for the map
   * @returns Promise<SnapshotResult>
   */
  async generateSnapshot(
    coordinates: SnapshotCoordinates,
    entityType: 'asset' | 'parcel',
    entityId: string,
    options: SnapshotOptions = {}
  ): Promise<SnapshotResult> {
    if (!this.apiKey) {
      throw new Error('Google Static Maps API key not configured');
    }

    // Merge options with defaults
    const finalOptions = { ...this.defaultOptions, ...options };
    
    // Generate stable snapshot key for caching
    const snapshotKey = this.generateSnapshotKey(coordinates, entityType, entityId, finalOptions);
    
    try {
      // Check if snapshot already exists in Object Storage
      const existingSnapshotUrl = await this.checkExistingSnapshot(snapshotKey);
      if (existingSnapshotUrl) {
        console.log(`✅ STATIC MAPS: Using cached snapshot for ${entityType}:${entityId}`);
        return {
          snapshotKey,
          snapshotUrl: existingSnapshotUrl,
          cached: true
        };
      }

      // Generate new snapshot
      console.log(`📸 STATIC MAPS: Generating new snapshot for ${entityType}:${entityId} at ${coordinates.latitude},${coordinates.longitude}`);
      
      const staticMapUrl = this.buildStaticMapUrl(coordinates, finalOptions);
      const imageBuffer = await this.fetchMapImage(staticMapUrl);
      
      // Upload to Object Storage
      const snapshotUrl = await this.uploadSnapshot(imageBuffer, snapshotKey);
      
      console.log(`✅ STATIC MAPS: Generated and cached snapshot for ${entityType}:${entityId}`);
      
      return {
        snapshotKey,
        snapshotUrl,
        cached: false,
        generatedAt: new Date().toISOString()
      };
      
    } catch (error) {
      console.error(`❌ STATIC MAPS: Error generating snapshot for ${entityType}:${entityId}:`, error);
      throw new Error(`Failed to generate snapshot: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate a stable, unique key for snapshot caching
   */
  private generateSnapshotKey(
    coordinates: SnapshotCoordinates,
    entityType: string,
    entityId: string,
    options: Required<SnapshotOptions>
  ): string {
    // Round coordinates to 6 decimal places for consistency (±0.11m precision)
    const lat = Math.round(coordinates.latitude * 1000000) / 1000000;
    const lng = Math.round(coordinates.longitude * 1000000) / 1000000;
    
    // Create hash-like key from parameters
    const optionsHash = `${options.zoom}-${options.size}-${options.maptype}-${options.scale}`;
    return `snapshots/${entityType}/${entityId}/${lat}_${lng}_${optionsHash}.${options.format}`;
  }

  /**
   * Build the Google Static Maps API URL
   */
  private buildStaticMapUrl(coordinates: SnapshotCoordinates, options: Required<SnapshotOptions>): string {
    const params = new URLSearchParams({
      center: `${coordinates.latitude},${coordinates.longitude}`,
      zoom: options.zoom.toString(),
      size: options.size,
      maptype: options.maptype,
      format: options.format,
      scale: options.scale.toString(),
      key: this.apiKey
    });

    return `${this.baseUrl}?${params.toString()}`;
  }

  /**
   * Fetch map image from Google Static Maps API
   */
  private async fetchMapImage(url: string): Promise<Buffer> {
    try {
      const response = await fetch(url);
      
      if (!response.ok) {
        // Handle specific Google Maps API errors
        if (response.status === 403) {
          throw new Error('Google Maps API quota exceeded or invalid API key');
        } else if (response.status === 400) {
          const errorText = await response.text();
          throw new Error(`Invalid request parameters: ${errorText}`);
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      }

      const contentType = response.headers.get('content-type');
      if (!contentType?.startsWith('image/')) {
        // Response might be an error message instead of an image
        const errorText = await response.text();
        throw new Error(`Expected image, got: ${contentType}. Response: ${errorText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
      
    } catch (error) {
      console.error('❌ STATIC MAPS: Error fetching map image:', error);
      throw error;
    }
  }

  /**
   * Check if snapshot already exists in Object Storage
   */
  private async checkExistingSnapshot(snapshotKey: string): Promise<string | null> {
    try {
      // Try to construct the expected object path
      const privateDir = this.objectStorage.getPrivateObjectDir();
      const objectPath = `${privateDir}/${snapshotKey}`;
      
      // Check if file exists by attempting to get its metadata
      const file = await this.objectStorage.getObjectEntityFile(`/objects/${snapshotKey}`);
      
      // If we get here, file exists - return the access URL
      return `/api/objects/${snapshotKey}`;
      
    } catch (error) {
      // File doesn't exist or error accessing it
      return null;
    }
  }

  /**
   * Upload snapshot to Object Storage
   */
  private async uploadSnapshot(imageBuffer: Buffer, snapshotKey: string): Promise<string> {
    try {
      const privateDir = this.objectStorage.getPrivateObjectDir();
      const objectPath = `${privateDir}/${snapshotKey}`;
      
      // Parse object path to get bucket and object name
      const pathParts = objectPath.split('/');
      if (pathParts.length < 3) {
        throw new Error('Invalid object path structure');
      }
      
      const bucketName = pathParts[1];
      const objectName = pathParts.slice(2).join('/');
      
      // Import and use the object storage client directly
      const { objectStorageClient } = await import('./objectStorage');
      const bucket = objectStorageClient.bucket(bucketName);
      const file = bucket.file(objectName);
      
      // Upload the file with appropriate metadata
      await file.save(imageBuffer, {
        metadata: {
          contentType: 'image/png',
          originalName: snapshotKey.split('/').pop() || 'snapshot.png',
          uploadedAt: new Date().toISOString(),
          entityType: snapshotKey.split('/')[1], // asset or parcel
          generatedBy: 'GoogleStaticMapsService'
        }
      });
      
      // Return the public access URL
      return `/api/objects/${snapshotKey}`;
      
    } catch (error) {
      console.error('❌ STATIC MAPS: Error uploading snapshot:', error);
      throw new Error(`Failed to upload snapshot: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get snapshot URL for existing snapshot key
   */
  getSnapshotUrl(snapshotKey: string): string {
    return `/api/objects/${snapshotKey}`;
  }

  /**
   * Validate coordinates
   */
  private validateCoordinates(coordinates: SnapshotCoordinates): void {
    if (!coordinates.latitude || !coordinates.longitude) {
      throw new Error('Latitude and longitude are required');
    }
    
    if (coordinates.latitude < -90 || coordinates.latitude > 90) {
      throw new Error('Latitude must be between -90 and 90');
    }
    
    if (coordinates.longitude < -180 || coordinates.longitude > 180) {
      throw new Error('Longitude must be between -180 and 180');
    }
  }
}

// Export singleton instance
export const googleStaticMapsService = new GoogleStaticMapsService();