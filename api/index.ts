import type { IncomingMessage, ServerResponse } from 'node:http';
import { handle } from './_lib/handler.js';

// Única Vercel Function del proyecto. El frontend llama a POST /api { action, params }.
export default function handler(req: IncomingMessage, res: ServerResponse) {
  return handle(req, res);
}
