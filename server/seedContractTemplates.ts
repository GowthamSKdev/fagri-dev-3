import { db } from './db';
import { contractTemplates } from '@shared/schema';
import { contractTemplateData } from './contractTemplates';
import { eq, and } from 'drizzle-orm';

export async function seedContractTemplates() {
  console.log('🌱 Seeding/Updating contract templates...');
  
  try {
    const templates = Object.values(contractTemplateData);
    let insertedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    
    for (const template of templates) {
      // SKIP templates without projectType (required field)
      const projectType = (template as any).projectType;
      if (!projectType) {
        console.log(`⏭️  Skipped template: ${template.templateName} (no projectType defined)`);
        skippedCount++;
        continue;
      }
      
      // Check if template already exists (match by contract_type AND project_type)
      const [existingTemplate] = await db
        .select()
        .from(contractTemplates)
        .where(
          and(
            eq(contractTemplates.contractType, template.contractType),
            eq(contractTemplates.projectType, projectType)
          )
        )
        .limit(1);
      
      if (existingTemplate) {
        // Compare versions - update if new version is different
        if (existingTemplate.templateVersion !== template.templateVersion) {
          await db
            .update(contractTemplates)
            .set({
              contentTemplate: template.contentTemplate,
              templateName: template.templateName,
              templateVersion: template.templateVersion,
              requiredFields: template.requiredFields,
              isActive: template.isActive,
              phase: (template as any).phase || null,
              projectType: projectType,
              updatedAt: new Date()
            })
            .where(
              and(
                eq(contractTemplates.contractType, template.contractType),
                eq(contractTemplates.projectType, projectType)
              )
            );
          
          console.log(`🔄 Updated template: ${template.templateName} (${existingTemplate.templateVersion} → ${template.templateVersion})`);
          updatedCount++;
        } else {
          console.log(`⏭️  Skipped template: ${template.templateName} (version ${template.templateVersion} already up-to-date)`);
          skippedCount++;
        }
      } else {
        // Insert new template - cast to any to handle optional fields
        await db.insert(contractTemplates).values(template as any);
        console.log(`✅ Inserted new template: ${template.templateName} (version ${template.templateVersion})`);
        insertedCount++;
      }
    }
    
    console.log(`✅ CONTRACT TEMPLATES: Seeding completed successfully`);
    console.log(`   📊 Summary: ${insertedCount} inserted, ${updatedCount} updated, ${skippedCount} skipped`);
    
  } catch (error) {
    console.error('❌ Error seeding contract templates:', error);
    throw error;
  }
}

// NOTE: Direct execution removed to prevent production exit
// This function is called from server/routes.ts during initialization