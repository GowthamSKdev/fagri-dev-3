import { Request, Response, NextFunction } from 'express';
import { storage } from './storage';
import { generateDigitalFingerprintId } from './digitalFingerprint';
import { randomUUID } from 'crypto';
import { queueActivityEvent } from './activityQueue';

export interface ActivityContext {
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  metadata?: Record<string, any>;
}

// SCALABLE ASYNC ACTIVITY LOGGER - QUEUE-BASED FOR 1M+ USERS
export async function logActivity(
  userId: string,
  digitalFingerprint: string,
  context: ActivityContext,
  req: Request
): Promise<void> {
  // Queue the event - NEVER blocks user operations
  setImmediate(async () => {
    try {
      await queueActivityEvent({
        userId,
        digitalFingerprint: digitalFingerprint || userId,
        action: context.action,
        entityType: context.entityType,
        entityId: context.entityId,
        description: context.description,
        metadata: context.metadata || {},
        ipAddress: req.ip || req.socket.remoteAddress || '',
        userAgent: req.get('User-Agent') || ''
      });
    } catch (error) {
      console.error('Activity queue failed:', error);
      // Silent fail - NEVER impact user experience
      
      // Fallback to direct storage if queue is unavailable
      try {
        await storage.logEmployeeActivity({
          id: randomUUID(),
          employeeId: digitalFingerprint || userId,
          companyId: context.entityType === 'company' ? context.entityId : null,
          activityType: context.action,
          activityDescription: context.description,
          metadata: context.metadata || {},
          createdAt: new Date()
        });
      } catch (fallbackError) {
        console.error('Fallback activity logging also failed:', fallbackError);
      }
    }
  });
}

// MIDDLEWARE FOR AUTOMATIC ACTIVITY LOGGING
export function createActivityLoggerMiddleware(getContext: (req: Request, res: Response) => ActivityContext | null) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Store original res.json to capture response
    const originalJson = res.json;
    
    res.json = function(body: any) {
      // Only log if request was successful
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const context = getContext(req, res);
        const session = (req as any).session?.user;
        
        if (context && session?.email) {
          // ASYNC - NEVER blocks the response
          logActivity(
            session.email,
            session.digitalFingerprint || session.digitalFingerprintId || 'UNKNOWN',
            context,
            req
          );
        }
      }
      
      return originalJson.call(this, body);
    };
    
    next();
  };
}

// HELPER TO GET USER ID FROM SESSION - SAFE VERSION
export async function getUserIdForSession(sessionUser: any): Promise<string> {
  if (!sessionUser?.email) {
    return 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback to team@fagri.digital
  }
  
  try {
    const user = await storage.getUserByEmail(sessionUser.email);
    return user?.id || 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback if user not found
  } catch (error) {
    console.error('Error getting user ID for session:', error);
    return 'eb316f0d-8fdf-405a-859c-d87dacde6a3a'; // fallback on error
  }
}