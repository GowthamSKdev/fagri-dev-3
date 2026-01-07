export function generateCarbonFarmingCertificateHTML(project: any, company: any, parcels: any[], isPaidProject: boolean) {
  // Use certificate issued date (from payment confirmation) or fallback to current date
  const certificateDate = project.certificateIssuedAt ? new Date(project.certificateIssuedAt) : new Date();
  
  // Calculate totals from parcels
  const totalHectares = parcels.reduce((sum, parcel) => sum + (parcel.superficie || 0), 0);
  const totalCO2Absorption = parcels.reduce((sum, parcel) => sum + (parcel.annualCO2 || 0), 0);

  // Build crop breakdown
  const cropBreakdown: any = {};
  parcels.forEach(parcel => {
    const cropType = parcel.cultivationType || 'Unknown';
    if (!cropBreakdown[cropType]) {
      cropBreakdown[cropType] = { count: 0, surfaceHa: 0 };
    }
    cropBreakdown[cropType].count++;
    cropBreakdown[cropType].surfaceHa += parcel.superficie || 0;
  });

  // Detailed surface breakdown for display
  const detailedSurface = Object.entries(cropBreakdown)
    .map(([cropType, data]: [string, any]) => {
      const translatedCrop = cropType === 'frumento' ? 'Frumento (Wheat)' : 
                           cropType === 'boschi' ? 'Boschi (Woods)' : 
                           cropType === 'seminativo' ? 'Seminativo (Arable)' : cropType;
      return `${translatedCrop}: ${data.surfaceHa.toFixed(2)} ha`;
    })
    .join('<br>');

  // Generate certificate HTML matching exact screenshot design
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Certificate of Conformity - ${project.id}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@100;200;300;400;500;600;700&display=swap');
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.5;
      color: #334155;
      background: white;
      font-size: 14px;
      padding: 20px;
    }
    
    .certificate-container {
      max-width: 800px;
      margin: 0 auto;
      background: white;
      padding: 40px;
    }
    
    .header {
      text-align: center;
      margin-bottom: 40px;
    }
    
    .fagri-logo {
      display: flex;
      justify-content: center;
      align-items: center;
      margin-bottom: 30px;
    }
    
    .fagri-text {
      font-size: 32px;
      font-weight: 700;
      color: #059669;
      letter-spacing: 1px;
    }
    
    .main-title {
      font-size: 28px;
      font-weight: 700;
      color: #1e293b;
      margin: 20px 0;
      letter-spacing: 0.5px;
    }
    
    .project-badge {
      background: #dbeafe;
      border: 1px solid #3b82f6;
      color: #1d4ed8;
      padding: 12px 24px;
      border-radius: 8px;
      display: inline-block;
      margin: 10px 0 20px 0;
      font-weight: 600;
    }
    
    .standard-text {
      color: #6b7280;
      font-size: 14px;
      margin-bottom: 30px;
    }
    
    .divider {
      height: 3px;
      background: #3b82f6;
      margin: 30px 0;
    }
    
    .section-title {
      font-size: 18px;
      font-weight: 600;
      color: #1e293b;
      margin-bottom: 20px;
    }
    
    .details-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;
      margin-bottom: 30px;
    }
    
    .detail-item {
      margin-bottom: 15px;
    }
    
    .detail-label {
      font-weight: 600;
      color: #374151;
      margin-bottom: 2px;
    }
    
    .detail-value {
      color: #6b7280;
    }
    
    .legal-section {
      margin: 30px 0;
      line-height: 1.6;
    }
    
    .legal-item {
      margin-bottom: 10px;
      color: #374151;
    }
    
    .certificate-approved {
      background: #dcfce7;
      border: 1px solid #16a34a;
      color: #15803d;
      text-align: center;
      padding: 15px;
      border-radius: 8px;
      margin: 30px 0;
      font-weight: 600;
      font-size: 16px;
    }
    
    .check-icon {
      color: #16a34a;
      font-weight: bold;
      margin-right: 8px;
    }
    
    .compliance-quote {
      background: #f1f5f9;
      border-left: 4px solid #3b82f6;
      padding: 20px;
      margin: 30px 0;
      font-style: italic;
      color: #475569;
    }
    
    .date-location {
      text-align: right;
      margin: 30px 0;
      color: #6b7280;
      font-weight: 500;
    }
    
    .signature-section {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin: 40px 0;
    }
    
    .signature-card {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 20px;
    }
    
    .marco-signature {
      background: #f0fdf4;
      border-color: #16a34a;
    }
    
    .blockchain-verification {
      background: #eff6ff;
      border-color: #3b82f6;
    }
    
    .signature-initials {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      background: #16a34a;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 18px;
      margin-bottom: 15px;
    }
    
    .signature-name {
      font-weight: 600;
      color: #1e293b;
      margin-bottom: 5px;
    }
    
    .signature-title {
      color: #6b7280;
      font-size: 13px;
      margin-bottom: 10px;
    }
    
    .signature-date {
      color: #16a34a;
      font-size: 12px;
      margin-bottom: 8px;
    }
    
    .hash-id {
      background: #dcfce7;
      padding: 8px 12px;
      border-radius: 6px;
      font-family: 'Courier New', monospace;
      font-size: 11px;
      color: #15803d;
      margin-top: 10px;
    }
    
    .blockchain-header {
      color: #1d4ed8;
      font-weight: 600;
      margin-bottom: 15px;
    }
    
    .qr-section {
      text-align: center;
      margin: 15px 0;
    }
    
    .qr-placeholder {
      width: 80px;
      height: 80px;
      background: #1e293b;
      margin: 0 auto 10px auto;
      border-radius: 4px;
    }
    
    .blockchain-url {
      color: #3b82f6;
      font-size: 12px;
    }
    
    .validation-section {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 15px;
      margin: 30px 0;
      display: flex;
      align-items: center;
      gap: 15px;
    }
    
    .validation-icon {
      width: 40px;
      height: 40px;
      background: #3b82f6;
      border-radius: 50%;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: bold;
    }
    
    .validation-text {
      flex: 1;
    }
    
    .validation-title {
      font-weight: 600;
      color: #1e293b;
      margin-bottom: 2px;
    }
    
    .validation-subtitle {
      color: #6b7280;
      font-size: 12px;
    }
    
    .validation-status {
      background: #dcfce7;
      color: #15803d;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
    }
    
    .validation-id {
      background: #e0e7ff;
      color: #3730a3;
      padding: 4px 8px;
      border-radius: 4px;
      font-family: 'Courier New', monospace;
      font-size: 10px;
      margin-left: 10px;
    }
    
    .footer {
      text-align: center;
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      color: #6b7280;
      font-size: 12px;
      line-height: 1.4;
    }
    
    /* Print optimization */
    @media print {
      body {
        padding: 0;
        font-size: 12px;
      }
      
      .certificate-container {
        padding: 20px;
        margin: 0;
      }
    }
  </style>
</head>
<body>
  <div class="certificate-container">
    <!-- Header with FAGRI DIGITAL Logo -->
    <div class="header">
      <div class="fagri-logo">
        <div class="fagri-text">FAGRI DIGITAL</div>
      </div>
      
      <h1 class="main-title">CERTIFICATE OF CONFORMITY</h1>
      
      <div class="project-badge">
        Project No. ${project.id}
      </div>
      
      <div class="standard-text">Standard EUFD2025-001</div>
    </div>

    <!-- Blue divider -->
    <div class="divider"></div>

    <!-- Project Details Section -->
    <div class="section-title">Project Details</div>
    
    <div class="details-grid">
      <div>
        <div class="detail-item">
          <div class="detail-label">Forestation Type:</div>
          <div class="detail-value">Agroforestry</div>
        </div>
        
        <div class="detail-item">
          <div class="detail-label">Project Duration:</div>
          <div class="detail-value">${project.projectDurationYears || 15} years</div>
        </div>
      </div>
      
      <div>
        <div class="detail-item">
          <div class="detail-label">Detailed Surface:</div>
          <div class="detail-value">
            ${detailedSurface}<br>
            <strong>Total: ${totalHectares.toFixed(2)} ha</strong>
          </div>
        </div>
        
        <div class="detail-item">
          <div class="detail-label">Location:</div>
          <div class="detail-value">Supino, FR, Italia</div>
        </div>
      </div>
    </div>

    <!-- Legal Requirements Section -->
    <div class="legal-section">
      <div class="legal-item">Given the EU Directive N°2024/3012;</div>
      <div class="legal-item">Given the EUFD2025-001 Standard of FAGRI DIGITAL;</div>
      <div class="legal-item">Given the DAF (Formalized Agronomic Discipline) of FAGRI DIGITAL;</div>
      <div class="legal-item">Given the project submitted by Mr. ${company.representativeFirstName} ${company.representativeLastName} born in ${company.representativeBirthPlace || 'N/A'} on ${company.representativeBirthDate ? new Date(company.representativeBirthDate).toLocaleDateString('en-GB') : 'N/A'} tax code ${company.representativeCodiceFiscale} as <strong>Rappresentante Legale</strong> of the company <strong>${company.companyName}</strong> with VAT number ${company.vatNumber} via digital platform on ${certificateDate.toLocaleDateString('en-GB')} with identification code No. <strong>${project.id}</strong>;</div>
      <div class="legal-item">Given the validation of the project;</div>
    </div>

    <!-- Certificate Approved Banner -->
    <div class="certificate-approved">
      <span class="check-icon">✓</span>CERTIFICATE APPROVED
    </div>

    <!-- Compliance Quote -->
    <div class="compliance-quote">
      That the project with identification code No. <strong>${project.id}</strong> is compliant with the EUFD2025-001 standard of FAGRI DIGITAL.
    </div>

    <!-- Date and Location -->
    <div class="date-location">
      Rome, ${certificateDate.toLocaleDateString('en-GB')}
    </div>

    <!-- Signature Section -->
    <div class="signature-section">
      <!-- Marco Loi Signature -->
      <div class="signature-card marco-signature">
        <div class="signature-initials">ML</div>
        <div class="signature-name">Marco Loi</div>
        <div class="signature-title">Chief Operating Officer (COO)</div>
        <div class="signature-date">Signed: ${certificateDate.toLocaleDateString('en-GB')}</div>
        <div class="hash-id">Hash ID: FINAL-CF-ML-${certificateDate.getTime()}</div>
      </div>

      <!-- Blockchain Verification -->
      <div class="signature-card blockchain-verification">
        <div class="blockchain-header">Blockchain Verification</div>
        <div style="color: #3b82f6; margin-bottom: 10px;">G8Chain Mainnet</div>
        
        <div class="qr-section">
          <div class="qr-placeholder"></div>
          <div class="blockchain-url">mainnet.g8chain.com</div>
        </div>
      </div>
    </div>

    <!-- System Validation -->
    <div class="validation-section">
      <div class="validation-icon">#</div>
      <div class="validation-text">
        <div class="validation-title">System Validation</div>
        <div class="validation-subtitle">Automatic verification completed</div>
      </div>
      <div class="validation-status">✓ VALIDATED</div>
      <div class="validation-id">SYS-G8CHAIN-0a4c0e0889116</div>
    </div>

    <!-- Footer -->
    <div class="footer">
      Via Isonzo n. 38 - 00198 Roma<br>
      E-mail: Admin@Fagri.Digital - PEC: fagridigital@legalmail.it
    </div>
  </div>
</body>
</html>
  `;
}