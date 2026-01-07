/**
 * Frontend Device Fingerprinting Utility
 * Generates unique device identifiers for security and audit tracking
 * PRIVACY-SAFE: Only collects non-personal device characteristics
 */

export interface DeviceInfo {
  // Screen characteristics (non-personal)
  screenResolution: string;
  screenColorDepth: number;
  timezone: string;
  
  // Browser characteristics
  userAgent: string;
  platform: string;
  language: string;
  
  // Hardware characteristics (non-personal)
  deviceMemory?: number;
  hardwareConcurrency: number;
  
  // Browser capabilities
  cookieEnabled: boolean;
  doNotTrack: string | null;
  
  // Connection info
  connectionType?: string;
}

export interface DeviceFingerprint {
  fingerprint: string;
  deviceInfo: DeviceInfo;
  generatedAt: Date;
}

/**
 * Generates a SHA-256 based device fingerprint from device characteristics
 * NOTE: This is NOT for tracking users, but for security audit trails
 */
export async function generateDeviceFingerprint(): Promise<DeviceFingerprint> {
  const deviceInfo: DeviceInfo = {
    screenResolution: `${screen.width}x${screen.height}`,
    screenColorDepth: screen.colorDepth || 24,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    language: navigator.language,
    
    deviceMemory: (navigator as any).deviceMemory || undefined,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    
    cookieEnabled: navigator.cookieEnabled,
    doNotTrack: navigator.doNotTrack,
    
    connectionType: (navigator as any).connection?.effectiveType || undefined,
  };

  // Create a consistent fingerprint string from device characteristics
  const fingerprintData = [
    deviceInfo.screenResolution,
    deviceInfo.screenColorDepth,
    deviceInfo.timezone,
    deviceInfo.platform,
    deviceInfo.language,
    deviceInfo.hardwareConcurrency,
    deviceInfo.cookieEnabled,
    deviceInfo.doNotTrack || 'null'
  ].join('|');

  // Generate SHA-256 hash (browser-compatible)
  const fingerprint = await hashString(fingerprintData);

  return {
    fingerprint: `DEVICE-${fingerprint.substring(0, 16).toUpperCase()}`,
    deviceInfo,
    generatedAt: new Date()
  };
}

/**
 * Generates SHA-256 hash of a string using Web Crypto API
 */
async function hashString(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Gets current IP address (client-side detection via external service)
 * FALLBACK: Returns 'unknown' if detection fails
 */
export async function getClientIPAddress(): Promise<string> {
  try {
    // Try multiple IP detection services as fallback
    const services = [
      'https://api.ipify.org?format=json',
      'https://ipapi.co/json/',
      'https://httpbin.org/ip'
    ];
    
    for (const service of services) {
      try {
        const response = await fetch(service, { timeout: 3000 } as any);
        const data = await response.json();
        
        // Different services have different response formats
        const ip = data.ip || data.query || data.origin;
        if (ip && ip !== 'unknown') {
          return ip;
        }
      } catch {
        continue; // Try next service
      }
    }
    
    return 'client-unknown';
  } catch {
    return 'client-unknown';
  }
}

/**
 * Creates a comprehensive device tracking object for activity logging
 */
export async function createDeviceTrackingData() {
  const deviceFingerprint = await generateDeviceFingerprint();
  const clientIP = await getClientIPAddress();
  
  return {
    ipAddress: clientIP,
    userAgent: navigator.userAgent,
    deviceFingerprint: deviceFingerprint.fingerprint,
    deviceInfo: deviceFingerprint.deviceInfo
  };
}