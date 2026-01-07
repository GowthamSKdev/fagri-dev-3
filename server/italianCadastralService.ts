/**
 * Italian Cadastral Service Integration
 * Tests real Italian government cadastral APIs
 */

export interface CadastralCoordinates {
  latitude: number;
  longitude: number;
  source: 'cadastral' | 'manual' | 'google_fallback';
  accuracy: 'precise' | 'approximate' | 'municipality';
  formattedAddress?: string;
}

export interface CadastralParcel {
  comune: string;
  provincia: string;
  foglio: string;
  particella: string;
}

/**
 * Italian Cadastral Service
 */
export class ItalianCadastralService {
  
  /**
   * Test Italian government cadastral services availability
   */
  async testCadastralServices(): Promise<{
    agenziaEntrate: boolean;
    geoportaleNazionale: boolean;
    inspireCadastral: boolean;
    errors: string[];
  }> {
    const results = {
      agenziaEntrate: false,
      geoportaleNazionale: false,
      inspireCadastral: false,
      errors: [] as string[]
    };

    // Test 1: Agenzia delle Entrate WFS Service
    try {
      const response = await fetch(
        'https://wfs.cartografia.agenziaentrate.gov.it/inspire/wfs?service=WFS&request=GetCapabilities&version=2.0.0',
        { 
          method: 'GET',
          headers: { 'User-Agent': 'FAGRI-DIGITAL-CADASTRAL-TEST' },
          signal: AbortSignal.timeout(10000) // 10s timeout
        }
      );
      results.agenziaEntrate = response.ok && (response.headers.get('content-type')?.includes('xml') ?? false);
      if (!response.ok) {
        results.errors.push(`Agenzia Entrate: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      results.errors.push(`Agenzia Entrate: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Test 2: Geoportale Nazionale (Ministry of Environment)
    try {
      const response = await fetch(
        'https://www.pcn.minambiente.it/mattm/servizio-wfs/?service=WFS&request=GetCapabilities',
        { 
          method: 'GET',
          headers: { 'User-Agent': 'FAGRI-DIGITAL-CADASTRAL-TEST' },
          signal: AbortSignal.timeout(10000)
        }
      );
      results.geoportaleNazionale = response.ok && (response.headers.get('content-type')?.includes('xml') ?? false);
      if (!response.ok) {
        results.errors.push(`Geoportale Nazionale: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      results.errors.push(`Geoportale Nazionale: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Test 3: INSPIRE Cadastral Parcels (EU Standard)
    try {
      const response = await fetch(
        'https://inspire.catastoeuropeo.eu/wfs?service=WFS&request=GetCapabilities',
        { 
          method: 'GET',
          headers: { 'User-Agent': 'FAGRI-DIGITAL-CADASTRAL-TEST' },
          signal: AbortSignal.timeout(10000)
        }
      );
      results.inspireCadastral = response.ok;
      if (!response.ok) {
        results.errors.push(`INSPIRE Cadastral: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      results.errors.push(`INSPIRE Cadastral: ${error instanceof Error ? error.message : String(error)}`);
    }

    return results;
  }

  /**
   * Attempt to get precise coordinates from Italian cadastral services
   */
  async getCadastralCoordinates(parcel: CadastralParcel): Promise<CadastralCoordinates | null> {
    console.log('🔍 Attempting cadastral lookup for:', parcel);

    // Try Agenzia delle Entrate first
    try {
      const coordinates = await this.queryAgenziaEntrate(parcel);
      if (coordinates) {
        return {
          ...coordinates,
          source: 'cadastral',
          accuracy: 'precise'
        };
      }
    } catch (error) {
      console.warn('Agenzia delle Entrate failed:', error instanceof Error ? error.message : String(error));
    }

    // Try alternative services
    try {
      const coordinates = await this.queryAlternativeServices(parcel);
      if (coordinates) {
        return {
          ...coordinates,
          source: 'cadastral',
          accuracy: 'precise'
        };
      }
    } catch (error) {
      console.warn('Alternative services failed:', error instanceof Error ? error.message : String(error));
    }

    console.log('❌ All cadastral services failed');
    return null;
  }

  /**
   * Query Agenzia delle Entrate WFS service
   */
  private async queryAgenziaEntrate(parcel: CadastralParcel): Promise<{latitude: number, longitude: number} | null> {
    const wfsUrl = 'https://wfs.cartografia.agenziaentrate.gov.it/inspire/wfs';
    
    // Build WFS GetFeature request
    const wfsRequest = `${wfsUrl}?` + new URLSearchParams({
      service: 'WFS',
      version: '2.0.0',
      request: 'GetFeature',
      typeName: 'CP:CadastralParcel',
      outputFormat: 'application/json',
      // Try to filter by cadastral reference
      CQL_FILTER: `nationalCadastralReference LIKE '%${parcel.comune}%${parcel.foglio}%${parcel.particella}%'`
    });

    const response = await fetch(wfsRequest, {
      headers: { 'User-Agent': 'FAGRI-DIGITAL-CADASTRAL' },
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(`WFS Request failed: ${response.status}`);
    }

    const geoJson = await response.json();
    
    if (geoJson.features && geoJson.features.length > 0) {
      const feature = geoJson.features[0];
      const coordinates = feature.geometry.coordinates;
      
      // Calculate center of polygon
      if (feature.geometry.type === 'Polygon') {
        return this.calculatePolygonCenter(coordinates[0]);
      } else if (feature.geometry.type === 'Point') {
        return {
          latitude: coordinates[1],
          longitude: coordinates[0]
        };
      }
    }

    return null;
  }

  /**
   * Try alternative cadastral services
   */
  private async queryAlternativeServices(parcel: CadastralParcel): Promise<{latitude: number, longitude: number} | null> {
    // Try regional services based on province
    const regionalServices: Record<string, string> = {
      'ALTO ADIGE': 'https://gis2.provinz.bz.it/geoserver/wfs',
      'BOLZANO': 'https://gis2.provinz.bz.it/geoserver/wfs',
      'TRENTO': 'https://siat.provincia.tn.it/geoserver/wfs',
      // Add more regional services as discovered
    };

    const provinciaUpper = parcel.provincia.toUpperCase();
    const regionalUrl = regionalServices[provinciaUpper];

    if (regionalUrl) {
      try {
        // Similar WFS query for regional service
        const wfsRequest = `${regionalUrl}?` + new URLSearchParams({
          service: 'WFS',
          version: '2.0.0',
          request: 'GetFeature',
          outputFormat: 'application/json'
        });

        const response = await fetch(wfsRequest, {
          headers: { 'User-Agent': 'FAGRI-DIGITAL-CADASTRAL' },
          signal: AbortSignal.timeout(15000)
        });

        if (response.ok) {
          const geoJson = await response.json();
          // Process regional response...
          console.log('🌍 Regional service response:', geoJson);
        }
      } catch (error) {
        console.warn(`Regional service ${provinciaUpper} failed:`, error instanceof Error ? error.message : String(error));
      }
    }

    return null;
  }

  /**
   * Calculate center point of polygon coordinates
   */
  private calculatePolygonCenter(coordinates: number[][]): {latitude: number, longitude: number} {
    let sumLat = 0;
    let sumLng = 0;
    const pointCount = coordinates.length;

    for (const [lng, lat] of coordinates) {
      sumLat += lat;
      sumLng += lng;
    }

    return {
      latitude: sumLat / pointCount,
      longitude: sumLng / pointCount
    };
  }
}