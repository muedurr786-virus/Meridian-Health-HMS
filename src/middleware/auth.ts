import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, or } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export type UserRole = 'admin' | 'staff' | 'nurse' | 'doctor' | 'teacher' | 'patient';
export type DbUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUser;
}

const INITIAL_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'hridoynecit@gmail.com')
  .trim()
  .toLowerCase();

export async function generateHospitalId(role: UserRole): Promise<string> {
  const prefixMap: Record<UserRole, string> = {
    admin: 'AD',
    doctor: 'DR',
    nurse: 'NR',
    staff: 'ST',
    teacher: 'TC',
    patient: 'PT',
  };
  const suffix = String(Math.floor(1000 + Math.random() * 8999));
  return `HMS-${prefixMap[role]}-${suffix}`;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    req.firebaseUser = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
};

export async function resolveOrLinkDbUser(decoded: DecodedIdToken): Promise<DbUser | null> {
  const uid = decoded.uid;
  const email = (decoded.email ?? '').trim().toLowerCase();
  const displayName = (decoded.name ?? email.split('@')[0] ?? 'Hospital User').trim();

  try {
    const existing = await db
      .select()
      .from(users)
      .where(email ? or(eq(users.uid, uid), eq(users.email, email)) : eq(users.uid, uid))
      .limit(1);

    if (existing[0]) {
      const record = existing[0];
      if (!record.uid) {
        const updated = await db
          .update(users)
          .set({ uid, updatedAt: new Date() })
          .where(eq(users.id, record.id))
          .returning();
        return updated[0] ?? record;
      }
      return record;
    }

    if (email && email === INITIAL_ADMIN_EMAIL) {
      const hospitalId = await generateHospitalId('admin');
      const created = await db
        .insert(users)
        .values({
          uid,
          hospitalId,
          email,
          fullName: displayName || 'Hospital Administrator',
          role: 'admin',
          department: 'Hospital Administration',
          shift: 'Day Shift',
          isActive: true,
        })
        .onConflictDoUpdate({
          target: users.email,
          set: { uid, updatedAt: new Date() },
        })
        .returning();
      return created[0] ?? null;
    }

    return null;
  } catch (error) {
    console.error('Database user lookup/link failed:', error);
    throw new Error('Unable to load account profile. Please try again.', { cause: error });
  }
}

export const requireDbUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.firebaseUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  try {
    const dbUser = await resolveOrLinkDbUser(req.firebaseUser);
    if (!dbUser) {
      res.status(403).json({
        error: 'No hospital profile is linked to this account yet.',
        code: 'PROFILE_NOT_FOUND',
      });
      return;
    }
    if (!dbUser.isActive) {
      res.status(403).json({
        error: 'This hospital ID has been deactivated. Please contact an administrator.',
      });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error loading DB user:', error);
    res.status(500).json({ error: 'Unable to verify account status right now.' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.dbUser.role as UserRole)) {
      res.status(403).json({
        error: 'You do not have permission to perform this action.',
      });
      return;
    }
    next();
  };
};
