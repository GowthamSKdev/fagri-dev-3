import type { Express } from "express";
import type { ItalianMunicipality } from "@shared/schema";
import { geoLocationCache, type GeoLocationCache } from "@shared/schema";
import { googleGeocodingService } from "./googleGeocodingService";
import { ImprovedPostalCodeService } from "./improvedPostalCodeService";
import { db } from "./db";
import { eq, sql } from "drizzle-orm";

// Municipality search endpoints with intelligent caching
export function setupMunicipalityRoutes(app: Express) {
  
  // Helper function to check cache
  async function checkCache(postalCode: string): Promise<any[]> {
    try {
      const normalizedInput = postalCode.trim();
      
      // Query cache by postal code
      const cachedResults = await db
        .select()
        .from(geoLocationCache)
        .where(eq(geoLocationCache.postalCode, normalizedInput))
        .limit(10);
      
      if (cachedResults.length > 0) {
        // Update usage count and last_used timestamp
        for (const cached of cachedResults) {
          await db
            .update(geoLocationCache)
            .set({
              usageCount: sql`${geoLocationCache.usageCount} + 1`,
              lastUsed: new Date()
            })
            .where(eq(geoLocationCache.id, cached.id));
        }
        
        console.log(`💾 CACHE HIT: Found ${cachedResults.length} cached results for PLZ ${postalCode}`);
        
        // Transform cached data to municipality format
        return cachedResults.map((cached) => ({
          municipality: cached.municipality,
          province: cached.province,
          region: cached.region,
          postalCode: cached.postalCode || postalCode,
          cadastralCode: cached.cadastralCode || '',
          population: 0,
          latitude: cached.latitude ? parseFloat(cached.latitude.toString()) : undefined,
          longitude: cached.longitude ? parseFloat(cached.longitude.toString()) : undefined,
          source: 'geo_cache'
        }));
      }
      
      return [];
    } catch (error) {
      console.error('⚠️ Cache lookup error:', error);
      return [];
    }
  }
  
  // Helper function to save to cache
  async function saveToCache(results: any[], postalCode: string): Promise<void> {
    try {
      for (const result of results) {
        if (!result.latitude || !result.longitude) continue;
        
        const normalizedInput = postalCode.trim();
        
        // Check if already exists
        const existing = await db
          .select()
          .from(geoLocationCache)
          .where(eq(geoLocationCache.normalizedInput, `${normalizedInput}_${result.municipality}`))
          .limit(1);
        
        if (existing.length === 0) {
          await db.insert(geoLocationCache).values({
            inputText: postalCode,
            normalizedInput: `${normalizedInput}_${result.municipality}`,
            latitude: result.latitude.toString(),
            longitude: result.longitude.toString(),
            municipality: result.municipality,
            province: result.province,
            region: result.region,
            postalCode: postalCode,
            country: 'Italia',
            googlePlaceId: null,
            addressType: null,
            cadastralCode: result.cadastralCode || null,
            istatCode: null,
            confidenceScore: '1.0',
            dataSource: result.source || 'google_geocoding',
            isVerified: true,
          });
          
          console.log(`💾 CACHED: ${result.municipality}, ${result.province} (PLZ ${postalCode})`);
        }
      }
    } catch (error) {
      console.error('⚠️ Cache save error:', error);
    }
  }
  
  // Search by postal code - Primary method with intelligent caching
  app.get("/api/municipalities/by-postal-code/:postalCode", async (req, res) => {
    try {
      const { postalCode } = req.params;
      
      if (!postalCode || postalCode.length !== 5) {
        return res.status(400).json({
          error: "Postal code must be exactly 5 digits",
          example: "00100"
        });
      }

      // 💾 STEP 1: Check cache first
      const cachedResults = await checkCache(postalCode);
      if (cachedResults.length > 0) {
        return res.json({
          postalCode,
          municipalities: cachedResults,
          count: cachedResults.length,
          source: "cache"
        });
      }

      // 🌍 STEP 2: Google Geocoding API - Primary source
      const googleResults = await googleGeocodingService.getMunicipalitiesByPostalCode(postalCode);
      
      if (googleResults.length > 0 && googleResults[0].municipality && googleResults[0].municipality.trim() !== '') {
        console.log(`🌍 GOOGLE SUCCESS: Found ${googleResults.length} municipalities for PLZ ${postalCode}`);
        console.log(`📍 GPS: ${googleResults[0].municipality}, ${googleResults[0].province} (${googleResults[0].latitude}, ${googleResults[0].longitude})`);
        
        // Save to cache for future requests
        await saveToCache(googleResults, postalCode);
        
        return res.json({
          postalCode,
          municipalities: googleResults,
          count: googleResults.length,
          source: "google_geocoding"
        });
      } else if (googleResults.length > 0) {
        console.log(`⚠️ GOOGLE RETURNED EMPTY DATA for PLZ ${postalCode} - falling back to other services`);
      }

      // 🏢 STEP 3: Enterprise API Fallback
      const { EnterprisePostalCodeService } = await import('./enterprisePostalCodeService');
      const enterpriseService = new EnterprisePostalCodeService();
      const realResults = await enterpriseService.getMunicipalitiesByPostalCode(postalCode);
      
      if (realResults.length > 0) {
        console.log(`🏢 ENTERPRISE FALLBACK: Found ${realResults.length} municipalities for PLZ ${postalCode}`);
        
        // Save to cache
        await saveToCache(realResults, postalCode);
        
        return res.json({
          postalCode,
          municipalities: realResults,
          count: realResults.length,
          source: "enterprise_fallback"
        });
      }

      // ✨ STEP 4: Improved Service - Final fallback
      const improvedService = new ImprovedPostalCodeService();
      const improvedResults = await improvedService.getMunicipalitiesByPostalCode(postalCode);
      
      if (improvedResults.length > 0) {
        console.log(`✅ IMPROVED SERVICE: Found ${improvedResults.length} municipalities for PLZ ${postalCode}`);
        
        // Save to cache
        await saveToCache(improvedResults, postalCode);
        
        return res.json({
          postalCode,
          municipalities: improvedResults,
          count: improvedResults.length,
          source: "improved_external_api"
        });
      }
      
      // No results found
      return res.status(404).json({
        error: "No municipalities found for this postal code",
        postalCode
      });
    } catch (error) {
      console.error("Error searching municipalities by postal code:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Search by municipality name - Using Google Geocoding for accuracy
  app.get("/api/municipalities/search", async (req, res) => {
    try {
      const { q: query, limit = 10 } = req.query;
      
      if (!query || typeof query !== 'string') {
        return res.status(400).json({
          error: "Query parameter 'q' is required",
          example: "/api/municipalities/search?q=roma"
        });
      }

      const searchTerm = query.toLowerCase().trim();
      
      if (searchTerm.length < 2) {
        return res.status(400).json({
          error: "Search term must be at least 2 characters",
          provided: searchTerm.length
        });
      }

      // Search in cache first
      const cacheResults = await db
        .select()
        .from(geoLocationCache)
        .where(sql`LOWER(${geoLocationCache.municipality}) LIKE ${`%${searchTerm}%`}`)
        .limit(parseInt(limit.toString()));
      
      if (cacheResults.length > 0) {
        const municipalities = cacheResults.map(cached => ({
          municipality: cached.municipality,
          province: cached.province,
          region: cached.region,
          postalCode: cached.postalCode || '',
          cadastralCode: cached.cadastralCode || '',
          population: 0,
          latitude: parseFloat(cached.latitude),
          longitude: parseFloat(cached.longitude),
          source: 'cache'
        }));
        
        return res.json({
          query: query,
          municipalities,
          count: municipalities.length,
          totalMatches: cacheResults.length
        });
      }

      // If not in cache, use Google Places API for search
      const googleSuggestions = await googleGeocodingService.getLocationSuggestions(
        query,
        'carbon',
        parseInt(limit.toString())
      );
      
      if (googleSuggestions.length > 0) {
        const municipalities = await Promise.all(googleSuggestions.map(async (suggestion) => {
          let postalCode = suggestion.address.postalCode || '';
          
          // If postal code is missing, try to find it using ImprovedPostalCodeService
          if (!postalCode && suggestion.address.municipality && suggestion.address.province) {
            try {
              console.log(`🔍 Looking up CAP for ${suggestion.address.municipality}, ${suggestion.address.province}`);
              const improvedService = new ImprovedPostalCodeService();
              
              // Try common postal code patterns for major cities
              const municipality = suggestion.address.municipality.toLowerCase();
              const guessedCAP = await guessPostalCodeRange(municipality);
              
              if (guessedCAP) {
                const results = await improvedService.getMunicipalitiesByPostalCode(guessedCAP);
                if (results.length > 0) {
                  postalCode = results[0].postalCode;
                  console.log(`✅ Found CAP ${postalCode} for ${suggestion.address.municipality}`);
                }
              }
            } catch (error) {
              console.warn('Failed to lookup postal code:', error);
            }
          }
          
          return {
            municipality: suggestion.address.municipality,
            province: suggestion.address.province,
            region: suggestion.address.region,
            postalCode,
            cadastralCode: '',
            population: 0,
            latitude: suggestion.coordinates.latitude,
            longitude: suggestion.coordinates.longitude,
            source: 'google_places'
          };
        }));
        
        return res.json({
          query: query,
          municipalities,
          count: municipalities.length,
          totalMatches: googleSuggestions.length
        });
      }

      res.json({
        query: query,
        municipalities: [],
        count: 0,
        totalMatches: 0
      });
    } catch (error) {
      console.error("Error searching municipalities:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Helper function to guess postal code range for major cities
  async function guessPostalCodeRange(cityName: string): Promise<string | null> {
    const cityPatterns: Record<string, string> = {
      'salerno': '84100',
      'roma': '00100',
      'rome': '00100',
      'milano': '20100',
      'milan': '20100',
      'napoli': '80100',
      'naples': '80100',
      'torino': '10100',
      'turin': '10100',
      'palermo': '90100',
      'genova': '16100',
      'bologna': '40100',
      'firenze': '50100',
      'florence': '50100',
      'bari': '70100',
      'catania': '95100',
      'venezia': '30100',
      'venice': '30100',
      'verona': '37100',
      'messina': '98100',
      'padova': '35100',
      'trieste': '34100',
      'brescia': '25100',
      'parma': '43100',
      'taranto': '74100',
      'prato': '59100',
      'modena': '41100',
      'reggio calabria': '89100',
      'perugia': '06100',
      'livorno': '57100',
      'cagliari': '09100',
      'foggia': '71100',
      'ravenna': '48100',
      'rimini': '47900',
      'ferrara': '44100',
      'sassari': '07100',
      'latina': '04100',
      'giugliano in campania': '80014',
      'monza': '20900',
      'siracusa': '96100',
      'pescara': '65100',
      'bergamo': '24100',
      'trento': '38100',
      'como': '22100',
      'vicenza': '36100',
      'terni': '05100',
      'novara': '28100',
      'piacenza': '29100',
      'ancona': '60100',
      'andria': '76123',
      'arezzo': '52100',
      'udine': '33100',
      'cesena': '47521'
    };
    
    return cityPatterns[cityName.toLowerCase()] || null;
  }

  // Get all regions - From cache or return standard list
  app.get("/api/municipalities/regions", async (req, res) => {
    try {
      const regions = await db
        .selectDistinct({ region: geoLocationCache.region })
        .from(geoLocationCache);
      
      const regionList = regions.map(r => r.region).sort();
      
      // If cache is empty, return standard Italian regions
      if (regionList.length === 0) {
        const standardRegions = [
          'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna',
          'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche',
          'Molise', 'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana',
          'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto'
        ];
        
        return res.json({
          regions: standardRegions,
          count: standardRegions.length
        });
      }

      res.json({
        regions: regionList,
        count: regionList.length
      });
    } catch (error) {
      console.error("Error fetching regions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get all provinces - From cache or return standard list
  app.get("/api/municipalities/provinces", async (req, res) => {
    try {
      const provinces = await db
        .selectDistinct({ 
          province: geoLocationCache.province,
          region: geoLocationCache.region 
        })
        .from(geoLocationCache);
      
      if (provinces.length === 0) {
        // Return empty if cache is not populated yet
        return res.json({
          provinces: [],
          count: 0,
          note: "Cache not populated. Use postal code search to populate cache."
        });
      }

      const sortedProvinces = provinces.sort((a, b) => 
        a.province.localeCompare(b.province)
      );

      res.json({
        provinces: sortedProvinces,
        count: sortedProvinces.length
      });
    } catch (error) {
      console.error("Error fetching provinces:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Health check endpoint
  app.get("/api/municipalities/health", async (req, res) => {
    try {
      const cacheStats = await db
        .select({
          count: sql<number>`COUNT(*)`,
          provinces: sql<number>`COUNT(DISTINCT ${geoLocationCache.province})`,
          municipalities: sql<number>`COUNT(DISTINCT ${geoLocationCache.municipality})`
        })
        .from(geoLocationCache);
      
      res.json({
        status: "healthy",
        cacheStatistics: {
          totalEntries: Number(cacheStats[0]?.count || 0),
          uniqueProvinces: Number(cacheStats[0]?.provinces || 0),
          uniqueMunicipalities: Number(cacheStats[0]?.municipalities || 0)
        },
        dataSources: [
          "1. geo_location_cache (instant)",
          "2. Google Geocoding API (primary)",
          "3. Enterprise API (fallback)",
          "4. Improved Service (final fallback)"
        ],
        availableEndpoints: [
          "GET /api/municipalities/by-postal-code/:postalCode",
          "GET /api/municipalities/search?q=searchTerm&limit=10",
          "GET /api/municipalities/regions",
          "GET /api/municipalities/provinces",
          "GET /api/municipalities/health"
        ]
      });
    } catch (error) {
      console.error("Error in health check:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
}
