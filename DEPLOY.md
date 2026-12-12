# Publicar Comunidad Vipers en Vercel + Neon (gratis)

Stack de producción:

- **Vercel (plan Hobby, gratis):** sirve el frontend (Vite + React) y la API (`api/index.ts`, una sola Vercel Function).
- **Neon (plan Free):** base de datos PostgreSQL. 0,5 GB de almacenamiento, suficiente para la comunidad.
- Login propio (correo + contraseña con bcrypt y cookie de sesión firmada). No hace falta Supabase ni otro servicio de autenticación.
- Las imágenes (escudos y portadas) se comprimen en el navegador y se guardan en la misma base.

Tiempo estimado: 15 minutos.

---

## 1. Subir el código a GitHub

Vercel despliega desde un repositorio. En una terminal, dentro de la carpeta del proyecto:

```powershell
git init
git add .
git commit -m "Comunidad Vipers: rediseño navideño + API con Neon"
```

Después creá un repositorio vacío en https://github.com/new (por ejemplo `comunidad-vipers`, puede ser privado) y seguí las dos líneas que te muestra GitHub:

```powershell
git branch -M main
git remote add origin https://github.com/TU-USUARIO/comunidad-vipers.git
git push -u origin main
```

> `.env.local` está en `.gitignore`: tus claves no se suben.

## 2. Crear el proyecto en Vercel

1. Entrá a https://vercel.com y creá una cuenta con GitHub (plan **Hobby**).
2. **Add New → Project** y elegí el repositorio `comunidad-vipers`.
3. Vercel detecta **Vite** solo. Dejá todo como está:
   - Build command: `npm run build`
   - Output directory: `dist`
4. Todavía **no** toques Deploy; primero conectamos la base (paso 3). Si ya lo desplegaste, no pasa nada: funciona en modo demo hasta que conectes la base.

## 3. Crear la base de datos Neon desde Vercel

Vercel ya no tiene un botón **Create Database** propio (Vercel Postgres se discontinuó). Las bases se instalan desde el **Marketplace**:

1. En el panel de Vercel, menú lateral **Integrations → Browse Marketplace** (o directo: https://vercel.com/marketplace/neon).
2. Elegí **Neon** y tocá **Install**.
3. Elegí la región más cercana (por ejemplo `São Paulo` o `Washington D.C.`), el plan **Free** y tocá **Continue**.
4. Poné un nombre (por ejemplo `vipers-db`) y tocá **Create**. Te lleva a **Storage**, donde ya aparece la base.
5. En esa base, entrá a **Projects → Connect Project**, elegí `comunidad-vipers` y marcá **Production**, **Preview** y **Development**.

Vercel crea sola la variable `DATABASE_URL` (y otras `PG*` que no hacen falta tocar).

> Por terminal es lo mismo: `npx vercel integration add neon`.
>
> Alternativa sin la integración: creá la base en https://console.neon.tech, copiá la *connection string* (botón **Connect**) y cargala a mano como `DATABASE_URL` en el paso 4.

## 4. Variables de entorno en Vercel

**Settings → Environment Variables**, agregá en los tres entornos:

| Variable | Valor |
| --- | --- |
| `DATABASE_URL` | Ya la creó Neon en el paso 3. |
| `AUTH_SECRET` | Un texto aleatorio de 32+ caracteres. Generalo con el comando de abajo. |
| `ADMIN_EMAILS` | Tu correo (o varios separados por coma). Esas cuentas son administradoras. |

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## 5. Crear las tablas

Opción A, desde tu PC (recomendada):

1. En Vercel: **Storage → tu base Neon → Getting Started** (o **Settings → Environment Variables** del proyecto) y copiá el valor de `DATABASE_URL`.
2. Pegalo en el archivo `.env.local` del proyecto (la línea `DATABASE_URL=` ya existe; `AUTH_SECRET` ya viene generado).
3. Corré:

```powershell
npm run db:setup
```

Si además querés el torneo navideño de ejemplo:

```powershell
npm run db:seed
```

Opción B, sin terminal: abrí la consola de Neon (**SQL Editor**), pegá el contenido de `db/schema.sql`, ejecutalo, y si querés hacé lo mismo con `db/seed.sql`.

## 6. Desplegar

En Vercel: **Deployments → Redeploy** (o hacé `git push` de cualquier cambio). Cuando termine, abrí la URL `https://tu-proyecto.vercel.app`:

- El badge **DEMO** del header tiene que desaparecer.
- Andá a **Ingresar → Registrar equipo** y registrate con el correo que pusiste en `ADMIN_EMAILS`. Esa cuenta entra directo como administradora y ve el **Panel de control** en `/admin`.

## 7. Probar en local con la base real

Con `DATABASE_URL` en `.env.local`:

```powershell
npm run dev
```

Abrí http://localhost:5173. La API corre dentro del mismo servidor de Vite; no hace falta instalar la CLI de Vercel.

---

## Tema navideño

Se activa solo del **1 de diciembre al 6 de enero** (guirnalda de luces, nieve con botón para apagarla, cuenta regresiva y saludo en el footer). Para forzarlo o apagarlo, cambiá `SEASONAL_THEME` en `src/lib/constants.ts` a `'on'` u `'off'`.

## Problemas comunes

| Síntoma | Causa y solución |
| --- | --- |
| Sigue apareciendo **DEMO** en producción | Falta `DATABASE_URL` en Vercel o no hiciste Redeploy después de cargarla. |
| "Falta AUTH_SECRET" al ingresar | Cargá `AUTH_SECRET` (32+ caracteres) en Vercel y redeployá. |
| `relation "users" does not exist` | No corriste `npm run db:setup` (o el SQL en Neon) sobre esa base. |
| No veo el panel admin | Tu correo no está en `ADMIN_EMAILS` o lo escribiste distinto. Cerrá sesión y volvé a entrar después de corregirlo. |
| Error al subir imagen | Formatos aceptados: PNG, JPG, WEBP, GIF de hasta 8 MB (se comprimen antes de subir). |

## Límites del plan gratuito (diciembre 2026, verificá en cada sitio)

- **Neon Free:** 0,5 GB por proyecto y cómputo que se suspende tras unos minutos sin uso (la primera consulta después tarda ~1 s).
- **Vercel Hobby:** uso personal/no comercial, 100 GB de transferencia y límite de ejecuciones de funciones generoso para una comunidad.
