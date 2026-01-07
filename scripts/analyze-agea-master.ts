import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

const MASTER_FILE = 'attached_assets/Kopie von All_2_Circolare_AGEA_9537_2025_del_06_febbraio_2025_1760211669691.xlsx';

function analyzeSheet(workbook: XLSX.WorkBook, sheetName: string) {
  console.log(`\n${'='.repeat(100)}`);
  console.log(`📊 SHEET: ${sheetName}`);
  console.log('='.repeat(100));
  
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    console.log(`  ⚠️  Sheet not found`);
    return null;
  }
  
  const data: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  
  if (data.length === 0) {
    console.log(`  ⚠️  Empty sheet`);
    return null;
  }
  
  // Find actual header row (skip empty rows)
  let headerRow = 0;
  for (let i = 0; i < Math.min(10, data.length); i++) {
    if (data[i] && data[i].some(cell => cell)) {
      headerRow = i;
      break;
    }
  }
  
  const headers = data[headerRow] as string[];
  console.log(`\n   📋 HEADERS (Row ${headerRow}, ${headers.length} columns):`);
  headers.forEach((h, i) => {
    if (h) console.log(`      [${i}] ${h}`);
  });
  
  // Count data rows
  const dataRows = data.slice(headerRow + 1).filter(row => 
    row && row.some(cell => cell)
  );
  console.log(`\n   📊 DATA ROWS: ${dataRows.length}`);
  
  // Show first 5 data rows
  console.log(`\n   🔍 SAMPLE DATA (first 5 rows):`);
  for (let i = 0; i < Math.min(5, dataRows.length); i++) {
    const row = dataRows[i];
    console.log(`\n   Row ${i + 1}:`);
    headers.forEach((h, idx) => {
      if (h && row[idx]) {
        const value = String(row[idx]).slice(0, 80);
        console.log(`      ${h}: ${value}`);
      }
    });
  }
  
  return {
    sheetName,
    headers,
    dataRows,
  };
}

async function main() {
  console.log('\n🚀 AGEA MASTER FILE ANALYSIS\n');
  
  const filePath = path.join(process.cwd(), MASTER_FILE);
  
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    return;
  }
  
  console.log(`📂 Loading: ${path.basename(filePath)}\n`);
  
  const workbook = XLSX.readFile(filePath);
  console.log(`✅ Loaded ${workbook.SheetNames.length} sheets:`);
  workbook.SheetNames.forEach((name, i) => {
    console.log(`   ${i + 1}. ${name}`);
  });
  
  // Analyze key sheets
  const sheetsToAnalyze = [
    '1-CatalogoAGEA Occupazioni',
    '2-CatalogoAGEA Varietà',
    '3-RaccordoCodifica3-5',
    '4-Matrice DU',
    '5-Interventi',
  ];
  
  const results: any = {};
  
  for (const sheetName of sheetsToAnalyze) {
    const analysis = analyzeSheet(workbook, sheetName);
    if (analysis) {
      results[sheetName] = analysis;
    }
  }
  
  // Extract Occupation codes
  console.log(`\n\n${'='.repeat(100)}`);
  console.log('🎯 EXTRACTING OCCUPATION CODES');
  console.log('='.repeat(100));
  
  const occupazioniSheet = results['1-CatalogoAGEA Occupazioni'];
  if (occupazioniSheet) {
    const codes: any[] = [];
    const headers = occupazioniSheet.headers;
    const codeIdx = headers.findIndex((h: string) => h && h.toLowerCase().includes('codice'));
    const descIdx = headers.findIndex((h: string) => h && h.toLowerCase().includes('descrizione'));
    
    console.log(`\n   Code column: ${codeIdx}, Description column: ${descIdx}`);
    console.log(`\n   📋 ALL OCCUPATION CODES:\n`);
    
    for (const row of occupazioniSheet.dataRows) {
      const code = row[codeIdx];
      const desc = row[descIdx];
      if (code) {
        codes.push({ code: String(code), description: String(desc || '') });
        console.log(`   ${String(code).padEnd(5)} - ${String(desc || '').slice(0, 70)}`);
      }
    }
    
    console.log(`\n   ✅ Total Occupation Codes: ${codes.length}`);
    
    // Save to JSON
    fs.writeFileSync('/tmp/occupation_codes_complete.json', JSON.stringify(codes, null, 2));
  }
  
  // Extract Varietà codes  
  console.log(`\n\n${'='.repeat(100)}`);
  console.log('🎯 EXTRACTING VARIETÀ CODES');
  console.log('='.repeat(100));
  
  const varietaSheet = results['2-CatalogoAGEA Varietà'];
  if (varietaSheet) {
    const codes: any[] = [];
    const headers = varietaSheet.headers;
    const codeIdx = headers.findIndex((h: string) => h && h.toLowerCase().includes('codice'));
    const descIdx = headers.findIndex((h: string) => h && h.toLowerCase().includes('descrizione'));
    
    console.log(`\n   Code column: ${codeIdx}, Description column: ${descIdx}`);
    console.log(`\n   📋 ALL VARIETÀ CODES (first 100):\n`);
    
    for (const row of varietaSheet.dataRows) {
      const code = row[codeIdx];
      const desc = row[descIdx];
      if (code) {
        codes.push({ code: String(code), description: String(desc || '') });
        if (codes.length <= 100) {
          console.log(`   ${String(code).padEnd(5)} - ${String(desc || '').slice(0, 70)}`);
        }
      }
    }
    
    console.log(`\n   ✅ Total Varietà Codes: ${codes.length}`);
    
    // Save to JSON
    fs.writeFileSync('/tmp/varieta_codes_complete.json', JSON.stringify(codes, null, 2));
  }
  
  console.log(`\n\n✅ ANALYSIS COMPLETE!`);
  console.log(`   Exported to: /tmp/occupation_codes_complete.json`);
  console.log(`   Exported to: /tmp/varieta_codes_complete.json`);
}

main().catch(console.error);
