interface GoogleGeocodingResponse {
  results: Array<{
    address_components: Array<{
      long_name: string;
      short_name: string;
      types: string[];
    }>;
    formatted_address: string;
    geometry: {
      location: {
        lat: number;
        lng: number;
      };
    };
    place_id: string;
  }>;
  status: string;
}

interface MunicipalityData {
  municipality: string;
  province: string;
  region: string;
  postalCode: string;
  population: number;
  latitude?: number;
  longitude?: number;
  source: string;
}

// Enhanced interface for project location data - Export for use in other modules
export interface EnhancedLocationData {
  coordinates: {
    latitude: number;
    longitude: number;
  };
  address: {
    municipality: string;
    province: string;
    region: string;
    postalCode?: string;
    country: string;
    formattedAddress: string;
  };
  metadata: {
    googlePlaceId: string;
    cadastralCode?: string;
    confidenceScore: number;
    addressType: string;
    inputText: string;
  };
}

export class GoogleGeocodingService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://maps.googleapis.com/maps/api/geocode/json';
  private readonly placesAutocompleteUrl = 'https://maps.googleapis.com/maps/api/place/autocomplete/json';
  private readonly placeDetailsUrl = 'https://maps.googleapis.com/maps/api/place/details/json';

  constructor() {
    this.apiKey = process.env.GOOGLE_API_KEY_002 || '';
    if (!this.apiKey) {
      console.warn('⚠️ GOOGLE_MAPS_API_KEY not configured');
    }
  }

  async getLocationSuggestions(input: string, projectType: 'renewable' | 'carbon', maxResults: number = 5): Promise<EnhancedLocationData[]> {
    if (!this.apiKey) {
      console.warn('🚫 Google Maps API key not configured');
      return [];
    }

    try {
      console.log(`🔍 GOOGLE PLACES AUTOCOMPLETE: "${input}" (max ${maxResults})`);
      
      const url = new URL(this.placesAutocompleteUrl);
      url.searchParams.set('input', input);
      url.searchParams.set('key', this.apiKey);
      url.searchParams.set('components', 'country:it');
      url.searchParams.set('types', 'geocode');
      url.searchParams.set('language', 'it');
      
      const response = await fetch(url.toString());
      const data = await response.json();
      
      if (data.status !== 'OK' || !data.predictions) {
        console.warn('🚫 Google Places API error:', data.status);
        return [];
      }

      // Get details for each prediction
      const suggestions: EnhancedLocationData[] = [];
      
      for (const prediction of data.predictions.slice(0, maxResults)) {
        try {
          const details = await this.getPlaceDetails(prediction.place_id);
          if (details) {
            suggestions.push(details);
          }
        } catch (error) {
          console.warn('⚠️ Error getting place details:', error);
        }
      }

      console.log(`✅ GOOGLE PLACES: Found ${suggestions.length} suggestions for "${input}"`);
      return suggestions;
      
    } catch (error) {
      console.error('❌ Google Places Autocomplete error:', error);
      return [];
    }
  }

  private async getPlaceDetails(placeId: string): Promise<EnhancedLocationData | null> {
    try {
      const url = new URL(this.placeDetailsUrl);
      url.searchParams.set('place_id', placeId);
      url.searchParams.set('key', this.apiKey);
      url.searchParams.set('fields', 'address_components,formatted_address,geometry,place_id');
      url.searchParams.set('language', 'it');
      
      const response = await fetch(url.toString());
      const data = await response.json();
      
      if (data.status !== 'OK' || !data.result) {
        return null;
      }

      const result = data.result;
      
      // Parse address components
      let municipality = '';
      let province = '';
      let region = '';
      let postalCode = '';
      let country = '';
      
      
      for (const component of result.address_components) {
        const types = component.types;
        
        if (types.includes('locality') || types.includes('administrative_area_level_3')) {
          municipality = component.long_name;
        } 
        // FALLBACK: Try to get province from any level_2 OR from formatted address parsing
        if (types.includes('administrative_area_level_2')) {
          province = component.short_name;
        }
        if (types.includes('administrative_area_level_1')) {
          region = component.long_name;
        }
        if (types.includes('postal_code')) {
          postalCode = component.long_name;
        }
        if (types.includes('country')) {
          country = component.long_name;
        }
      }
      
      // FALLBACK: If no province found, try to extract from formatted address
      if (!province && result.formatted_address) {
        // Italian provinces are typically written as two-letter codes
        const provinceMatch = result.formatted_address.match(/\b([A-Z]{2})\b(?=,?\s*Italia)/);
        if (provinceMatch) {
          province = provinceMatch[1];
          console.log(`✨ Extracted province from formatted address: ${province}`);
        }
      }
      
      console.log(`📍 PARSED LOCATION - Municipality: ${municipality}, Province: ${province}, Region: ${region}`);

      return {
        coordinates: {
          latitude: result.geometry.location.lat,
          longitude: result.geometry.location.lng
        },
        address: {
          municipality,
          province,
          region,
          postalCode,
          country,
          formattedAddress: result.formatted_address
        },
        metadata: {
          googlePlaceId: result.place_id,
          confidenceScore: 0.9,
          addressType: 'google_places',
          inputText: result.formatted_address
        }
      };
      
    } catch (error) {
      console.error('❌ Error getting place details:', error);
      return null;
    }
  }

  async getProjectLocation(inputText: string, projectType: 'renewable' | 'carbon'): Promise<EnhancedLocationData> {
    const suggestions = await this.getLocationSuggestions(inputText, projectType, 1);
    
    if (suggestions.length === 0) {
      throw new Error(`Location not found: ${inputText}`);
    }
    
    return suggestions[0];
  }

  /**
   * Geocode Italian cadastral data to GPS coordinates
   */
  async geocodeCadastralData(comune: string, foglio?: string, particella?: string): Promise<{latitude: number, longitude: number} | null> {
    try {
      // Build query for Italian cadastral data
      let query = `${comune}, Italy`;
      if (foglio) query = `${comune}, Foglio ${foglio}, Italy`;
      if (foglio && particella) query = `${comune}, Foglio ${foglio}, Particella ${particella}, Italy`;
      
      console.log(`🗺️ Geocoding cadastral data: "${query}"`);
      
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${this.apiKey}&region=IT&language=it`
      );

      if (!response.ok) {
        throw new Error(`Geocoding API error: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.status === 'OK' && data.results && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        console.log(`✅ Geocoded "${query}" → ${location.lat}, ${location.lng}`);
        return {
          latitude: location.lat,
          longitude: location.lng
        };
      } else {
        console.warn(`⚠️ No geocoding results for: "${query}"`);
        return null;
      }
    } catch (error) {
      console.error('❌ Geocoding error:', error);
      return null;
    }
  }

  async getMunicipalitiesByPostalCode(postalCode: string): Promise<MunicipalityData[]> {
    if (!this.apiKey) {
      return [];
    }

    try {
      const url = new URL(this.baseUrl);
      url.searchParams.set('address', `${postalCode}, Italy`);
      url.searchParams.set('key', this.apiKey);
      url.searchParams.set('components', 'country:IT');
      
      const response = await fetch(url.toString());
      const data: GoogleGeocodingResponse = await response.json();
      
      if (data.status !== 'OK' || !data.results.length) {
        return [];
      }

      return data.results.map(result => {
        let municipality = '';
        let province = '';
        let region = '';
        
        for (const component of result.address_components) {
          if (component.types.includes('locality')) {
            municipality = component.long_name;
          } else if (component.types.includes('administrative_area_level_2')) {
            province = component.short_name;
          } else if (component.types.includes('administrative_area_level_1')) {
            region = component.long_name;
          }
        }
        
        return {
          municipality,
          province,
          region,
          postalCode,
          population: 0,
          latitude: result.geometry.location.lat,
          longitude: result.geometry.location.lng,
          source: 'google_geocoding'
        };
      });
      
    } catch (error) {
      console.error('Google Geocoding API error:', error);
      return [];
    }
  }
}

export const googleGeocodingService = new GoogleGeocodingService();