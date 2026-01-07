import { db } from './db';
import { contractTemplates } from '@shared/schema';
import { contractTemplateData } from './contractTemplates';
import { eq } from 'drizzle-orm';

async function updateTemplateContent() {
  console.log('Updating contract template content...');
  
  try {
    // Update each template's content and required fields
    const templates = Object.values(contractTemplateData);
    
    for (const template of templates) {
      // Update existing template
      const result = await db
        .update(contractTemplates)
        .set({
          contentTemplate: template.contentTemplate,
          requiredFields: template.requiredFields,
          templateVersion: '2.1',  // Increment version
          updatedAt: new Date()
        })
        .where(eq(contractTemplates.contractType, template.contractType));
      
      console.log(`✅ Updated template: ${template.templateName}`);
    }
    
    console.log(`✅ Successfully updated ${templates.length} contract template contents`);
    
  } catch (error) {
    console.error('Error updating contract templates:', error);
    throw error;
  }
}

// Run
updateTemplateContent()
  .then(() => {
    console.log('✅ Contract template content updated successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Failed to update contract template content:', error);
    process.exit(1);
  });