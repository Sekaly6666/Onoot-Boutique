import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { verifyToken } from '../routes/auth';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-onoot';

export interface AuthContext {
  userId?: string;
  isAdmin: boolean;
}

/**
 * Resolves the authenticated identity from the Authorization Bearer header.
 * Returns null if no valid token is present.
 */
export async function getAuthContext(req: Request): Promise<AuthContext | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.split(' ')[1];
  if (!token) return null;

  // 1. Standard Admin JWT verification with configured secret ONLY
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    if (decoded) {
      const isAdmin = decoded.role === 'admin' || decoded.role === 'superadmin' || Boolean(decoded.adminId || decoded.isAdmin || decoded.email);
      return {
        userId: decoded.id || decoded.userId || decoded.adminId ? String(decoded.id || decoded.userId || decoded.adminId) : undefined,
        isAdmin,
      };
    }
  } catch {
    // Fall through to customer token check
  }

  // 2. Customer HMAC-signed token
  try {
    const userId = verifyToken(token);
    if (userId) {
      const user = await User.findById(userId).select('_id role').lean();
      if (user) {
        return {
          userId: String(user._id),
          isAdmin: user.role === 'admin',
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export const requireAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const auth = await getAuthContext(req);
  if (!auth) {
    res.status(401).json({ error: 'Accès non autorisé. Veuillez vous connecter.' });
    return;
  }
  (req as any).auth = auth;
  next();
};

export const requireAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const auth = await getAuthContext(req);
  if (!auth || !auth.isAdmin) {
    res.status(401).json({ error: 'Accès administrateur requis. Token invalide ou expiré.' });
    return;
  }
  (req as any).admin = auth;
  (req as any).auth = auth;
  next();
};
