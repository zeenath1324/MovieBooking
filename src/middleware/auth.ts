import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  role: string;
  createdAt: Date;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUser;
}

const DEFAULT_ADMIN_EMAILS = ['zeenathnisha2411@gmail.com'];

export function isAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const configured = (process.env['ADMIN_EMAILS'] ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_ADMIN_EMAILS.includes(normalized) || configured.includes(normalized);
}

export async function upsertUserFromToken(token: DecodedIdToken): Promise<DbUser> {
  const email = (token.email ?? '').trim().toLowerCase();
  const fullName = typeof token.name === 'string' ? token.name : email.split('@')[0] ?? 'Guest';
  const avatarUrl = typeof token.picture === 'string' ? token.picture : '';
  const shouldBeAdmin = email ? isAdminEmail(email) : false;

  const existingRows = await db
    .select()
    .from(users)
    .where(eq(users.uid, token.uid))
    .limit(1);

  if (existingRows.length > 0) {
    const existing = existingRows[0];
    const nextRole = shouldBeAdmin ? 'admin' : existing.role;
    const nextEmail = email || existing.email;
    const nextAvatar = existing.avatarUrl || avatarUrl;
    const nextName = existing.fullName || fullName;

    if (
      nextRole !== existing.role ||
      nextEmail !== existing.email ||
      nextAvatar !== existing.avatarUrl ||
      nextName !== existing.fullName
    ) {
      const updated = await db
        .update(users)
        .set({ role: nextRole, email: nextEmail, avatarUrl: nextAvatar, fullName: nextName })
        .where(eq(users.id, existing.id))
        .returning();
      return updated[0];
    }
    return existing;
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: token.uid,
      email: email || `${token.uid}@cineverse.local`,
      fullName,
      avatarUrl,
      role: shouldBeAdmin ? 'admin' : 'user',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: email || `${token.uid}@cineverse.local`,
        ...(shouldBeAdmin ? { role: 'admin' } : {}),
      },
    })
    .returning();

  return inserted[0];
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await upsertUserFromToken(decoded);
  } catch (error) {
    console.warn('Optional token verification failed:', error);
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to perform this action.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await upsertUserFromToken(decoded);
    next();
  } catch (error) {
    console.error('Error verifying ID token:', error);
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
};
