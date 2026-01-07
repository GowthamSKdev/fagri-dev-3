// TEMPORARY FIX: Disable Redis-based queue to fix connection issues
// import { Queue, Worker, Job } from 'bullmq';
// import { Redis } from 'ioredis';
import { storage } from './storage';
import { randomUUID } from 'crypto';

// Activity event interface for the queue
export interface ActivityEvent {
  id: string;
  userId: string;
  digitalFingerprint: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  metadata: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  deviceFingerprint?: string;
  deviceInfo?: Record<string, any>;
  createdAt: Date;
}

// DIRECT STORAGE: Add activity event directly to database (no Redis required)
export async function queueActivityEvent(event: Omit<ActivityEvent, 'id' | 'createdAt'>): Promise<void> {
  try {
    // Import db and employeeActivities from schema
    const { db } = await import('./db');
    const { employeeActivities } = await import('@shared/schema');
    
    const fullEvent: ActivityEvent = {
      ...event,
      id: randomUUID(),
      createdAt: new Date()
    };

    // Store in employee_activities table (used by UI)
    await db.insert(employeeActivities).values({
      id: fullEvent.id,
      employeeId: fullEvent.digitalFingerprint || fullEvent.userId,
      companyId: fullEvent.entityType === 'company' ? fullEvent.entityId : null,
      activityType: fullEvent.action,
      activityDescription: fullEvent.description,
      metadata: fullEvent.metadata,
      ipAddress: fullEvent.ipAddress || null,
      userAgent: fullEvent.userAgent || null,
      deviceFingerprint: fullEvent.deviceFingerprint || null,
      deviceInfo: fullEvent.deviceInfo || null,
      createdAt: fullEvent.createdAt,
      activityLanguage: 'it'
    });
    
    console.log(`✅ ACTIVITY TRACKED: ${fullEvent.action} - ${fullEvent.description}`);
  } catch (error) {
    console.error('Failed to log activity event:', error);
    // Silent fail - NEVER impact user experience
  }
}

// DISABLED: Queue monitoring and health checks (Redis-dependent)
export async function getQueueHealth() {
  return {
    status: 'direct_storage',
    message: 'Using direct database storage instead of Redis queue',
    lastUpdate: new Date()
  };
}

// Export empty functions for compatibility
export const activityQueue = null;
export const activityWorker = null;