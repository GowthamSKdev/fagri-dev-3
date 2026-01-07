/**
 * ASSET ADAPTERS - Migration Between Legacy and Modern Asset Systems
 * 
 * Legacy: simple_company_assets (asset_type, asset_data JSONB) 
 * Modern: company_assets (structured columns with GPS support)
 */

// Utility function to safely parse JSON strings or return the value if already an object
function parseMaybeJson(value: any): any {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (e) {
      console.error('Failed to parse JSON value:', e);
      return {};
    }
  }
  return value || {};
}

// Legacy Asset Structure (simple_company_assets)
export interface LegacyAsset {
  asset_type: 'terreni' | 'fabbricati' | 'veicoli';
  asset_data: {
    // Terreni fields
    comune?: string;
    provincia?: string;
    foglio?: string;
    particella?: string;
    superficieCatastale?: string | number;
    superficieCondotta?: string | number;
    tipoTerreno?: string;
    coltura?: string;
    
    // Fabbricati fields
    superficie?: string | number;
    tipoEdificio?: string;
    annoCostruzione?: string | number;
    piano?: string;
    interno?: string;
    categoria?: string;
    
    // Veicoli fields
    marca?: string;
    modello?: string;
    targa?: string;
    alimentazione?: string;
    annoImmatricolazione?: string | number;
    cilindrata?: string | number;
    
    // Common fields
    indirizzo?: string;
    cap?: string;
    gpsCoordinates?: any;
    [key: string]: any;
  };
}

// Modern Asset Structure (company_assets)
export interface ModernAsset {
  id?: string;
  companyId: string;
  type: 'terreni' | 'fabbricati' | 'mezziDiProduzione';
  name?: string;
  description?: string;
  address?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  coordinates?: string;
  area?: string; // decimal as string
  registryNumber?: string;
  documents?: any;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
  isLocked?: boolean;
  gpsCoordinates?: any;
  gpsMapImageUrl?: string;
  snapshotKey?: string;
  snapshotUrl?: string;
}

/**
 * Convert Modern Asset to Legacy Format
 * For use by certificate generators and legacy consumers
 */
export function mapModernToLegacy(modernAsset: ModernAsset): LegacyAsset {
  const assetType = modernAsset.type === 'mezziDiProduzione' ? 'veicoli' : modernAsset.type;
  
  let assetData: any = {
    // Common mapping
    comune: modernAsset.city,
    provincia: modernAsset.province,
    indirizzo: modernAsset.address,
    cap: modernAsset.postalCode,
    gpsCoordinates: modernAsset.gpsCoordinates,
  };

  // Type-specific mapping
  if (modernAsset.type === 'terreni') {
    assetData = {
      ...assetData,
      superficieCatastale: parseFloat(modernAsset.area || '0'),
      superficieCondotta: parseFloat(modernAsset.area || '0'),
      foglio: modernAsset.registryNumber,
      particella: '', // Not available in modern system
      tipoTerreno: modernAsset.description || 'Non specificato',
      coltura: modernAsset.name || 'Non specificato',
    };
  } else if (modernAsset.type === 'fabbricati') {
    assetData = {
      ...assetData,
      superficie: parseFloat(modernAsset.area || '0'),
      tipoEdificio: modernAsset.name || 'Non specificato',
      categoria: modernAsset.description || 'Non specificato',
      annoCostruzione: '', // Not available in modern system
      piano: '',
      interno: '',
    };
  } else if (modernAsset.type === 'mezziDiProduzione') {
    // Parse name/description for vehicle info
    const nameparts = (modernAsset.name || '').split(' ');
    assetData = {
      ...assetData,
      marca: nameparts[0] || 'Non specificato',
      modello: nameparts.slice(1).join(' ') || 'Non specificato',
      targa: modernAsset.registryNumber || '',
      alimentazione: modernAsset.description || 'Non specificato',
      annoImmatricolazione: '',
      cilindrata: '',
    };
  }

  return {
    asset_type: assetType as 'terreni' | 'fabbricati' | 'veicoli',
    asset_data: assetData
  };
}

/**
 * Convert Legacy Asset to Modern Format
 * For data backfill migration
 */
export function mapLegacyToModern(legacyAsset: LegacyAsset, companyId: string): Omit<ModernAsset, 'id' | 'createdAt' | 'updatedAt'> {
  const data = parseMaybeJson(legacyAsset.asset_data);
  const modernType = legacyAsset.asset_type === 'veicoli' ? 'mezziDiProduzione' : legacyAsset.asset_type;
  
  let name = '';
  let description = '';
  let area = '0';
  let registryNumber = '';

  // Type-specific mapping
  if (legacyAsset.asset_type === 'terreni') {
    name = data.coltura || 'Terreno';
    description = data.tipoTerreno || '';
    area = String(data.superficieCatastale || data.superficieCondotta || 0);
    registryNumber = data.foglio || '';
  } else if (legacyAsset.asset_type === 'fabbricati') {
    name = data.tipoEdificio || 'Fabbricato';
    description = data.categoria || '';
    area = String(data.superficie || 0);
    registryNumber = '';
  } else if (legacyAsset.asset_type === 'veicoli') {
    name = `${data.marca || ''} ${data.modello || ''}`.trim() || 'Veicolo';
    description = data.alimentazione || '';
    area = '0';
    registryNumber = data.targa || '';
  }

  return {
    companyId,
    type: modernType,
    name,
    description,
    address: data.indirizzo || '',
    city: data.comune || '',
    province: data.provincia || '',
    postalCode: data.cap || '',
    coordinates: '', // Will be populated from GPS if available
    area,
    registryNumber,
    documents: null,
    createdBy: 'MIGRATION_ADAPTER',
    isLocked: false,
    gpsCoordinates: data.gpsCoordinates || null,
    gpsMapImageUrl: undefined,
    snapshotKey: undefined,
    snapshotUrl: undefined,
  };
}

/**
 * Transform Modern Assets to Legacy Format for Certificate Generators
 * Maintains compatibility with existing certificate generation code
 */
export function transformModernAssetsForCertificates(modernAssets: ModernAsset[]): any[] {
  return modernAssets.map(asset => ({
    assetType: asset.type === 'mezziDiProduzione' ? 'veicoli' : asset.type,
    assetData: mapModernToLegacy(asset).asset_data
  }));
}

/**
 * Transform Modern Assets to Snake Case for Clean Blockchain Report
 * Maintains compatibility with clean-blockchain-report.ts
 */
export function transformModernAssetsForBlockchainReport(modernAssets: ModernAsset[]): any[] {
  return modernAssets.map(asset => {
    const legacy = mapModernToLegacy(asset);
    return {
      asset_type: legacy.asset_type,
      asset_data: legacy.asset_data
    };
  });
}

/**
 * Validate Asset Data Integrity After Migration
 */
export function validateAssetMigration(legacyAsset: LegacyAsset, modernAsset: ModernAsset): boolean {
  const backConverted = mapModernToLegacy(modernAsset);
  
  // Check critical fields
  const criticalFieldsMatch = 
    legacyAsset.asset_type === backConverted.asset_type &&
    legacyAsset.asset_data.comune === backConverted.asset_data.comune &&
    legacyAsset.asset_data.provincia === backConverted.asset_data.provincia;
    
  if (!criticalFieldsMatch) {
    console.warn(`⚠️ Asset migration validation failed:`, {
      original: legacyAsset,
      converted: backConverted
    });
  }
  
  return criticalFieldsMatch;
}

export default {
  mapModernToLegacy,
  mapLegacyToModern,
  transformModernAssetsForCertificates,
  transformModernAssetsForBlockchainReport,
  validateAssetMigration
};