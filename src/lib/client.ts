/**
 * Cliente de la API propia (Vercel Function en /api + Neon Postgres).
 * Si la API no responde o no tiene base de datos, el sitio usa el modo demo.
 */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

let statusPromise: Promise<boolean> | null = null;

/** true cuando la API está disponible y conectada a la base de datos. */
export function backendReady(): Promise<boolean> {
  if (!statusPromise) {
    statusPromise = fetch('/api', { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) return false;
        const type = response.headers.get('content-type') ?? '';
        if (!type.includes('application/json')) return false;
        const body = (await response.json()) as { configured?: boolean };
        return Boolean(body.configured);
      })
      .catch(() => false);
  }
  return statusPromise;
}

export async function call<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action, params }),
    });
  } catch {
    throw new ApiError('No hay conexión con el servidor. Revisá tu internet y probá de nuevo.', 0);
  }
  let body: { data?: T; error?: string } = {};
  try {
    body = await response.json();
  } catch {
    // respuesta vacía o no JSON
  }
  if (!response.ok) {
    throw new ApiError(body.error ?? `Error del servidor (${response.status}).`, response.status);
  }
  return body.data as T;
}

/** Reduce y comprime una imagen en el navegador antes de subirla (WebP, lado máx. 720 px). */
async function compressImage(file: File, maxSide = 720): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo debe ser una imagen.');
  if (file.size > 8 * 1024 * 1024) throw new Error('La imagen no puede superar los 8 MB.');
  if (file.type === 'image/gif' && file.size < 700 * 1024) {
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.readAsDataURL(file);
    });
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Tu navegador no permite procesar imágenes.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const webp = canvas.toDataURL('image/webp', 0.86);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}

export async function uploadImage(file: File, maxSide?: number): Promise<string> {
  const dataUrl = await compressImage(file, maxSide);
  const result = await call<{ url: string }>('uploadImage', { dataUrl });
  return result.url;
}
