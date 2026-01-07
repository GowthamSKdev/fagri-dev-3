/**
 * EUFD Catalog API Tests (M1 Step 4 - Validation)
 * 
 * Automated regression tests for /api/catalog/eufd endpoint
 */

import { describe, it, before } from 'node:test';
import assert from 'node:assert';

const API_BASE = process.env.API_BASE || 'http://localhost:5000';

async function fetchJSON(url: string) {
  const response = await fetch(url);
  const data = await response.json();
  return { status: response.status, data };
}

describe('EUFD Catalog API - /api/catalog/eufd', () => {
  
  it('should return metadata with default parameters', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.ok(data.metadata, 'Response should have metadata');
    assert.strictEqual(data.metadata.version, 'EUFD-FINAL-NOV-2025', 'Version should match');
    assert.strictEqual(data.metadata.total, 97, 'Should return 97 total crops');
    assert.strictEqual(data.metadata.page, 1, 'Default page should be 1');
    assert.strictEqual(data.metadata.pageSize, 50, 'Default pageSize should be 50');
    assert.ok(Array.isArray(data.crops), 'Crops should be an array');
  });

  it('should support pagination', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?page=2&pageSize=10`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.strictEqual(data.metadata.page, 2, 'Page should be 2');
    assert.strictEqual(data.metadata.pageSize, 10, 'PageSize should be 10');
    assert.ok(data.crops.length <= 10, 'Should return max 10 crops');
  });

  it('should filter by category', async () => {
    const category = 'COLTURE_AGRARIE_ERBACEE';
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?category=${category}`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.ok(data.crops.length > 0, 'Should return crops');
    
    // Verify all crops match the category
    data.crops.forEach((entry: any) => {
      assert.strictEqual(
        entry.crop.category, 
        category, 
        `Crop ${entry.crop.cropKey} should have category ${category}`
      );
    });
  });

  it('should include crop synonyms', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?pageSize=5`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    
    // Find a crop with synonyms (e.g., "abete" has 4 synonyms)
    const cropWithSynonyms = data.crops.find((c: any) => c.synonyms.length > 0);
    assert.ok(cropWithSynonyms, 'Should find at least one crop with synonyms');
    
    const synonym = cropWithSynonyms.synonyms[0];
    assert.ok(synonym.id, 'Synonym should have id');
    assert.ok(synonym.variantText, 'Synonym should have variantText');
    assert.ok(synonym.normalizedText, 'Synonym should have normalizedText');
    assert.ok(synonym.confidenceLevel, 'Synonym should have confidenceLevel');
    assert.ok(synonym.provenance, 'Synonym should have provenance');
  });

  it('should include CO2 factors', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?pageSize=5`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    
    // Every crop should have at least one CO2 factor
    data.crops.forEach((entry: any) => {
      assert.ok(entry.co2Factors.length > 0, `Crop ${entry.crop.cropKey} should have CO2 factors`);
      
      const factor = entry.co2Factors[0];
      assert.ok(factor.id, 'Factor should have id');
      assert.ok(factor.version, 'Factor should have version');
      assert.ok(factor.baseRateTons, 'Factor should have baseRateTons');
      assert.ok(factor.unit, 'Factor should have unit');
      assert.ok(factor.validFrom, 'Factor should have validFrom');
    });
  });

  it('should support includeHistory parameter', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?pageSize=5&includeHistory=true`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.ok(data.crops.length > 0, 'Should return crops');
    
    // With includeHistory=true, should still have CO2 factors
    data.crops.forEach((entry: any) => {
      assert.ok(entry.co2Factors.length >= 1, 'Should have at least one CO2 factor');
    });
  });

  it('should validate query parameters', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?page=0&pageSize=200`);
    
    assert.strictEqual(status, 400, 'Should return 400 for invalid parameters');
    assert.ok(data.error, 'Should return error message');
  });

  it('should return crops with correct structure', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd?pageSize=1`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.ok(data.crops.length > 0, 'Should return at least one crop');
    
    const entry = data.crops[0];
    
    // Verify crop structure
    assert.ok(entry.crop, 'Entry should have crop object');
    assert.ok(entry.crop.id, 'Crop should have id');
    assert.ok(entry.crop.cropKey, 'Crop should have cropKey');
    assert.ok(entry.crop.italianName, 'Crop should have italianName');
    assert.ok(entry.crop.category, 'Crop should have category');
    assert.ok(entry.crop.baseRateTons, 'Crop should have baseRateTons');
    assert.ok(entry.crop.unit, 'Crop should have unit');
    assert.ok(entry.crop.effectiveDate, 'Crop should have effectiveDate');
    
    // Verify arrays exist
    assert.ok(Array.isArray(entry.synonyms), 'Synonyms should be array');
    assert.ok(Array.isArray(entry.co2Factors), 'CO2 factors should be array');
    assert.ok(Array.isArray(entry.classificationRules), 'Classification rules should be array');
  });

  it('should handle category filter with pagination', async () => {
    const category = 'COLTURE_AGROFORESTALI';
    const { status, data } = await fetchJSON(
      `${API_BASE}/api/catalog/eufd?category=${category}&page=1&pageSize=5`
    );
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.ok(data.crops.length <= 5, 'Should respect pageSize');
    
    data.crops.forEach((entry: any) => {
      assert.strictEqual(entry.crop.category, category, 'Should match category filter');
    });
  });

  it('should verify total count matches database', async () => {
    const { status, data } = await fetchJSON(`${API_BASE}/api/catalog/eufd`);
    
    assert.strictEqual(status, 200, 'Status should be 200');
    assert.strictEqual(data.metadata.total, 97, 'Total should be exactly 97 crops (from EUFD catalog)');
  });
});

console.log('✅ EUFD Catalog API Test Suite loaded');
