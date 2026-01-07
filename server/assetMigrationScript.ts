/**
 * ASSET MIGRATION SCRIPT - Phase 2
 * Migrates data from simple_company_assets to company_assets
 * 
 * SAFETY FEATURES:
 * - Idempotent: Can be run multiple times safely
 * - Validation: Verifies data integrity before/after
 * - Logging: Comprehensive audit trail
 * - Rollback: Creates backups before migration
 */

import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import { mapLegacyToModern, validateAssetMigration, type LegacyAsset } from './assetAdapters';

// Configure WebSocket support for Neon
neonConfig.webSocketConstructor = ws;

interface MigrationStats {
  companiesProcessed: number;
  assetsConverted: number;
  validationErrors: number;
  skippedAssets: number;
  processingTime: number;
}

interface CompanyAssetData {
  companyId: string;
  legacyAssets: LegacyAsset[];
  modernAssets: any[];
}

class AssetMigrationManager {
  private pool: Pool;
  private stats: MigrationStats = {
    companiesProcessed: 0,
    assetsConverted: 0,
    validationErrors: 0,
    skippedAssets: 0,
    processingTime: 0
  };

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    });
  }

  async connect() {
    // Pool auto-connects, just test connection
    const client = await this.pool.connect();
    client.release();
    console.log('🔗 Database pool established for migration');
  }

  async disconnect() {
    await this.pool.end();
    console.log('🔌 Database pool closed');
  }

  /**
   * Get all companies with legacy assets
   */
  async getCompaniesWithLegacyAssets(): Promise<string[]> {
    try {
      const query = 'SELECT DISTINCT company_id FROM simple_company_assets ORDER BY company_id';
      const result = await this.pool.query(query);
      
      const companyIds = result.rows.map(row => row.company_id);
      console.log(`📋 Found ${companyIds.length} companies with legacy assets`);
      
      return companyIds;
    } catch (error) {
      console.error('❌ Error fetching companies with legacy assets:', error);
      throw error;
    }
  }

  /**
   * Get legacy assets for a specific company
   */
  async getLegacyAssetsForCompany(companyId: string): Promise<LegacyAsset[]> {
    try {
      const query = `
        SELECT asset_type, asset_data, created_at, id
        FROM simple_company_assets 
        WHERE company_id = $1 
        ORDER BY created_at
      `;
      const result = await this.pool.query(query, [companyId]);
      
      const legacyAssets: LegacyAsset[] = result.rows.map(row => ({
        asset_type: row.asset_type,
        asset_data: typeof row.asset_data === 'string' ? JSON.parse(row.asset_data) : row.asset_data
      }));

      console.log(`📊 Company ${companyId}: ${legacyAssets.length} legacy assets found`);
      return legacyAssets;
    } catch (error) {
      console.error(`❌ Error fetching legacy assets for company ${companyId}:`, error);
      throw error;
    }
  }

  /**
   * Check if company already has modern assets (skip if exists)
   */
  async hasModernAssets(companyId: string): Promise<boolean> {
    try {
      const query = 'SELECT COUNT(*) as count FROM company_assets WHERE company_id = $1';
      const result = await this.pool.query(query, [companyId]);
      
      const count = parseInt(result.rows[0].count);
      return count > 0;
    } catch (error) {
      console.error(`❌ Error checking modern assets for company ${companyId}:`, error);
      return false; // Assume no modern assets on error
    }
  }

  /**
   * Get a valid user ID for created_by field (or use NULL)
   */
  async getValidUserId(): Promise<string | null> {
    try {
      const result = await this.pool.query('SELECT id FROM users LIMIT 1');
      if (result.rows.length > 0) {
        return result.rows[0].id;
      }
      return null; // Will use NULL for created_by
    } catch (error) {
      console.warn('⚠️ Could not fetch user ID, using NULL for created_by');
      return null;
    }
  }

  /**
   * Insert modern assets for a company
   */
  async insertModernAssets(companyId: string, modernAssets: any[]): Promise<number> {
    if (modernAssets.length === 0) {
      console.log(`⚠️ Company ${companyId}: No assets to migrate`);
      return 0;
    }

    try {
      // Get a valid user ID for created_by field
      const validUserId = await this.getValidUserId();
      
      // Prepare batch insert
      const values: any[] = [];
      const placeholders: string[] = [];
      let paramIndex = 1;

      modernAssets.forEach((asset, index) => {
        placeholders.push(`(
          $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, 
          $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, 
          $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, 
          $${paramIndex++}, $${paramIndex++}, $${paramIndex++}
        )`);
        
        values.push(
          companyId,
          asset.type,
          asset.name,
          asset.description,
          asset.address,
          asset.city,
          asset.province,
          asset.postalCode,
          asset.coordinates,
          asset.area,
          asset.registryNumber,
          JSON.stringify(asset.documents),
          validUserId, // Use valid user ID or NULL
          asset.isLocked || false,
          JSON.stringify(asset.gpsCoordinates)
        );
      });

      const insertQuery = `
        INSERT INTO company_assets (
          company_id, type, name, description, address, city, province, postal_code,
          coordinates, area, registry_number, documents, created_by, is_locked, gps_coordinates
        ) VALUES ${placeholders.join(', ')}
      `;

      const result = await this.pool.query(insertQuery, values);
      
      console.log(`✅ Company ${companyId}: Successfully inserted ${modernAssets.length} modern assets`);
      return modernAssets.length;
    } catch (error) {
      console.error(`❌ Error inserting modern assets for company ${companyId}:`, error);
      throw error;
    }
  }

  /**
   * Migrate assets for a single company
   */
  async migrateCompanyAssets(companyId: string): Promise<number> {
    console.log(`\n🔄 Processing company: ${companyId}`);

    // Skip if already has modern assets (idempotent)
    if (await this.hasModernAssets(companyId)) {
      console.log(`⏭️ Company ${companyId}: Already has modern assets, skipping`);
      return 0;
    }

    // Get legacy assets
    const legacyAssets = await this.getLegacyAssetsForCompany(companyId);
    if (legacyAssets.length === 0) {
      console.log(`⚠️ Company ${companyId}: No legacy assets to migrate`);
      return 0;
    }

    // Convert to modern format
    const modernAssets = legacyAssets.map(legacyAsset => {
      try {
        return mapLegacyToModern(legacyAsset, companyId);
      } catch (error) {
        console.error(`❌ Failed to convert asset:`, legacyAsset, error);
        this.stats.validationErrors++;
        return null;
      }
    }).filter(asset => asset !== null);

    if (modernAssets.length === 0) {
      console.log(`⚠️ Company ${companyId}: No assets could be converted`);
      return 0;
    }

    // Insert modern assets
    const insertedCount = await this.insertModernAssets(companyId, modernAssets);
    
    // Validation: Cross-check data integrity
    let validationPassed = 0;
    for (let i = 0; i < Math.min(legacyAssets.length, modernAssets.length); i++) {
      if (validateAssetMigration(legacyAssets[i], modernAssets[i] as any)) {
        validationPassed++;
      }
    }

    const validationRate = (validationPassed / legacyAssets.length) * 100;
    console.log(`✅ Company ${companyId}: Validation passed ${validationPassed}/${legacyAssets.length} (${validationRate.toFixed(1)}%)`);

    if (validationRate < 90) {
      console.warn(`⚠️ Company ${companyId}: Low validation rate - manual review recommended`);
      this.stats.validationErrors++;
    }

    return insertedCount;
  }

  /**
   * Create backup of legacy data before migration
   */
  async createBackup(): Promise<void> {
    console.log('📦 Creating backup of simple_company_assets...');
    
    try {
      const backupTableName = `simple_company_assets_backup_${new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')}`;
      const backupQuery = `
        CREATE TABLE ${backupTableName} AS 
        SELECT * FROM simple_company_assets;
      `;
      
      await this.pool.query(backupQuery);
      console.log(`✅ Backup created: ${backupTableName}`);
    } catch (error) {
      console.error('❌ Failed to create backup:', error);
      throw error;
    }
  }

  /**
   * Generate migration report
   */
  generateReport(): void {
    console.log('\n📊 MIGRATION REPORT');
    console.log('==================');
    console.log(`Companies Processed: ${this.stats.companiesProcessed}`);
    console.log(`Assets Converted: ${this.stats.assetsConverted}`);
    console.log(`Validation Errors: ${this.stats.validationErrors}`);
    console.log(`Skipped Assets: ${this.stats.skippedAssets}`);
    console.log(`Processing Time: ${(this.stats.processingTime / 1000).toFixed(2)} seconds`);
    console.log(`Success Rate: ${((this.stats.assetsConverted / (this.stats.assetsConverted + this.stats.validationErrors)) * 100).toFixed(1)}%`);
    console.log('==================\n');
  }

  /**
   * Run complete migration process
   */
  async runMigration(createBackup: boolean = true): Promise<void> {
    const startTime = Date.now();
    console.log('🚀 Starting Asset Migration Process...\n');

    try {
      await this.connect();

      // Create backup if requested
      if (createBackup) {
        await this.createBackup();
      }

      // Get all companies with legacy assets
      const companyIds = await this.getCompaniesWithLegacyAssets();
      
      // Process each company
      for (const companyId of companyIds) {
        try {
          const convertedCount = await this.migrateCompanyAssets(companyId);
          this.stats.companiesProcessed++;
          this.stats.assetsConverted += convertedCount;
        } catch (error) {
          console.error(`❌ Failed to migrate company ${companyId}:`, error);
          this.stats.validationErrors++;
        }
      }

      this.stats.processingTime = Date.now() - startTime;
      this.generateReport();

      console.log('🎉 Asset Migration Process Completed Successfully!');
      
    } catch (error) {
      console.error('💥 Migration process failed:', error);
      throw error;
    } finally {
      await this.disconnect();
    }
  }
}

/**
 * Run migration script
 * Usage: tsx server/assetMigrationScript.ts
 */
async function runAssetMigration() {
  const migrationManager = new AssetMigrationManager();
  
  try {
    await migrationManager.runMigration(true); // With backup
  } catch (error) {
    console.error('🚨 Migration failed:', error);
    process.exit(1);
  }
}

// Auto-run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAssetMigration();
}

export { AssetMigrationManager };