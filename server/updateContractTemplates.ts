import { db } from './db';
import { contractTemplates } from '@shared/schema';
import { contractTemplateData } from './contractTemplates';

async function updateContractTemplates() {
  console.log('Updating contract templates...');
  
  try {
    // Delete all existing templates
    await db.delete(contractTemplates);
    console.log('✅ Deleted old templates');
    
    // Insert all updated templates
    const templates = Object.values(contractTemplateData);
    
    for (const template of templates) {
      await db.insert(contractTemplates).values(template);
      console.log(`✅ Inserted template: ${template.templateName}`);
    }
    
    console.log(`✅ Successfully updated ${templates.length} contract templates with new fields`);
    
  } catch (error) {
    console.error('Error updating contract templates:', error);
    throw error;
  }
}

// Run
updateContractTemplates()
  .then(() => {
    console.log('✅ Contract templates updated successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Failed to update contract templates:', error);
    process.exit(1);
  });