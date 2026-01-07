// Session type extensions for TypeScript safety
declare module 'express-session' {
  interface SessionData {
    user?: {
      id?: string;
      email: string;
      role: 'admin' | 'team' | 'certification' | 'project' | 'company_owner';
      digitalFingerprint?: string;
      digitalFingerprintId?: string;
      companyId?: string;
      firstName?: string;
      lastName?: string;
      profileImageUrl?: string;
    };
  }
}

// Express Request extension for better type safety
declare global {
  namespace Express {
    interface Request {
      session: import('express-session').Session & Partial<import('express-session').SessionData>;
    }
  }
}

export {};