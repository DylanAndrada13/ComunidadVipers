# Comunidad Vipers — Plataforma de esports

Sitio web público y panel administrativo para **Comunidad Vipers**: torneos, equipos, ranking, campeones y comunidad en un solo lugar. Incluye un **tema navideño** que se activa solo en diciembre.

> **Publicarlo:** seguí [`DEPLOY.md`](./DEPLOY.md) (Vercel + Neon Postgres, ambos gratis).
> Sin base de datos conectada, el sitio funciona en **modo demo** con datos de ejemplo.

## Qué incluye

- **Inicio** con hero, próximo torneo con cuenta regresiva, ranking y último campeón.
- **Ranking** general, por torneos y por victorias, con perfiles de equipo.
- **Torneos** con filtros, detalle, reglas, inscripción y retiro.
- **Comunidad** con textos, redes y enlace de WhatsApp configurables.
- **Cuentas propias** (correo + contraseña, un equipo por cuenta).
- **Panel administrativo:** torneos, equipos y puntos, resultados, campeones, auditoría y configuración.
- **Puntos auditables:** cada ajuste queda en un libro mayor y el ranking se recalcula solo.
- **Tema navideño:** guirnalda de luces, nieve (con botón para apagarla), cuenta regresiva y saludo de fiestas. Respeta "reducir movimiento" del sistema.

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19 + TypeScript + Vite 8 + React Router 7 |
| API | Una Vercel Function en `api/index.ts` (Node) |
| Base de datos | PostgreSQL en Neon (`@neondatabase/serverless`) |
| Auth | bcrypt + cookie de sesión firmada (JWT con `jose`) |
| Estilos | CSS propio por capas; tipografías Big Shoulders Display + Chakra Petch |
| Iconos | lucide-react |

## Inicio rápido

```powershell
npm install
npm run dev
```

Abrí http://localhost:5173. Sin `DATABASE_URL` vas a ver el modo demo.

Para usar la base real, completá `.env.local` (ver `.env.example`) y creá las tablas:

```powershell
npm run db:setup
```

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Frontend + API local en http://localhost:5173 |
| `npm run build` | Chequeo de tipos y build de producción en `dist/` |
| `npm run preview` | Sirve el build (sin API) |
| `npm run db:setup` | Crea o actualiza las tablas (`db/schema.sql`) |
| `npm run db:seed` | Además carga el torneo navideño de ejemplo (`db/seed.sql`) |

## Variables de entorno

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | Conexión a Neon (la crea la integración de Vercel). |
| `AUTH_SECRET` | Firma de sesiones, 32+ caracteres aleatorios. |
| `ADMIN_EMAILS` | Correos con rol administrador, separados por coma. |

## Rutas

| Ruta | Página |
| --- | --- |
| `/` | Inicio |
| `/ranking` | Ranking general y filtros |
| `/ranking/:slug` | Perfil competitivo de un equipo |
| `/torneos` | Listado y filtros de torneos |
| `/torneos/:slug` | Detalle, reglas e inscripción |
| `/comunidad` | Comunidad, redes y contacto |
| `/ingresar` | Login y registro de equipo |
| `/completar-equipo` | Recuperación para cuentas sin equipo |
| `/admin` | Panel administrativo (solo admin) |
| `*` | Página 404 |

## Panel administrativo

El panel tiene su propio layout y se protege con `ProtectedRoute` + rol `admin`. Las secciones son:

- **Panel:** métricas, acciones rápidas, torneos recientes, actividad y ajuste de puntos.
- **Torneos:** crear, editar, eliminar y eliminación masiva con confirmación `ELIMINAR TODO`.
- **Equipos y ranking:** editar equipos, escudos y ajustar puntos.
- **Resultados:** cargar enfrentamientos y marcadores por torneo.
- **Campeones:** coronar y destacar campeones de torneos finalizados.
- **Historial:** auditoría de acciones administrativas.
- **Configuración:** textos, enlaces y datos públicos de la comunidad.

La protección no depende solo de la UI: la API (`api/_lib/handler.ts`) valida sesión y rol en cada operación, y los triggers de la base validan resultados, campeones y puntos.

## Estructura del proyecto

```
api/
  index.ts            Vercel Function: POST /api { action, params }, GET /api?img=<id>
  _lib/handler.ts     Acciones, validaciones y permisos
  _lib/auth.ts        Sesiones (cookie httpOnly) y admins
  _lib/db.ts          Conexión a Neon
db/
  schema.sql          Tablas, triggers y vista de ranking
  seed.sql            Datos iniciales opcionales
scripts/db-setup.mjs  Aplica schema/seed contra DATABASE_URL
src/
  components/         Layout, UI base, tarjetas y capa navideña (Seasonal.tsx)
  context/            Sesión de usuario
  lib/                Cliente de la API, datos demo, formato y constantes
  pages/              Páginas públicas y panel admin
  styles/             tokens, base, layout, components, pages, admin, christmas
docs/legacy-supabase/ Esquema y guía anteriores (ya no se usan)
```

## Seguridad

- Contraseñas con bcrypt; la sesión es una cookie `httpOnly`, `SameSite=Lax` y `Secure` en producción.
- Todas las consultas son parametrizadas.
- Cada acción de la API valida sesión, dueño del equipo o rol admin antes de tocar datos.
- `.env.local` no se sube al repositorio.
