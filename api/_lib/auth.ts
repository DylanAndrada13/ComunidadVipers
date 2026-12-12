import type { IncomingMessage, ServerResponse } from 'node:http';
import { SignJWT, jwtVerify } from 'jose';
import { HttpError, one } from './db.js';

export const COOKIE_NAME = 'vipers_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 días

export interface SessionUser {
  id: string;
  email: string;
  captain_name: string;
  role: 'admin' | 'team';
  created_at: string;
  updated_at: string;
}

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET?.trim();
  if (!value || value.length < 32) {
    throw new HttpError(500, 'Falta AUTH_SECRET (mínimo 32 caracteres) en las variables de entorno.');
  }
  return new TextEncoder().encode(value);
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function readCookie(req: IncomingMessage, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function isSecure(req: IncomingMessage): boolean {
  const proto = req.headers['x-forwarded-proto'];
  return proto === 'https' || process.env.VERCEL === '1';
}

export async function setSessionCookie(req: IncomingMessage, res: ServerResponse, userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${isSecure(req) ? '; Secure' : ''}`,
  );
}

export function clearSessionCookie(req: IncomingMessage, res: ServerResponse) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure(req) ? '; Secure' : ''}`,
  );
}

export async function getSessionUser(req: IncomingMessage): Promise<SessionUser | null> {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return await one<SessionUser>(
      'select id, email, captain_name, role, created_at, updated_at from users where id = $1',
      [payload.sub],
    );
  } catch (error) {
    if (error instanceof HttpError) throw error;
    return null;
  }
}
