import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

function inspectExcelFile(filePath: string) {
  const fileName = path.basename(filePath);
  console.log(`\n${'='.repeat(100)}`);
  console.log(`📂 FILE: ${fileName}`);
  console.log('='.repeat(100));
  
  try {
    const workbook = XLSX.readFile(filePath);
    
    console.log(`   Sheets: ${workbook.SheetNames.join(', ')}`);
    
    // Inspect first sheet
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    if (data.length === 0) {
      console.log(`   ⚠️  Empty sheet`);
      return;
    }
    
    const headers = data[0] as string[];
    console.log(`\n   📋 HEADERS (${headers.length} columns):`);
    headers.forEach((h, i) => {
      console.log(`      [${i}] ${h}`);
    });
    
    // Show first 3 data rows
    console.log(`\n   📊 SAMPLE DATA (first 3 rows):`);
    for (let i = 1; i <= Math.min(3, data.length - 1); i++) {
      console.log(`\n   Row ${i}:`);
      const row = data[i];
      headers.forEach((h, idx) => {
        if (row[idx]) {
          console.log(`      ${h}: ${String(row[idx]).slice(0, 60)}`);
        }
      });
    }
    
  } catch (error: any) {
    console.error(`   ❌ Error: ${error.message}`);
  }
}

async function main() {
  console.log('\n🔍 EXCEL FILE HEADER INSPECTION\n');
  
  const attachedDir = path.join(process.cwd(), 'attached_assets');
  const excelFiles = fs.readdirSync(attachedDir)
    .filter(f => f.endsWith('.xlsx') || f.endsWith('.xls'))
    .map(f => path.join(attachedDir, f));
  
  // Inspect a few key files
  const filesToInspect = [
    'Kopie von All_2_Circolare_AGEA',
    'carbon-farming-import',
    'parcelle_Carbon_Farming',
    'BROGLIACCIO',
  ];
  
  for (const file of excelFiles) {
    const shouldInspect = filesToInspect.some(keyword => 
      path.basename(file).includes(keyword)
    );
    
    if (shouldInspect) {
      inspectExcelFile(file);
    }
  }
}

main().catch(console.error);
