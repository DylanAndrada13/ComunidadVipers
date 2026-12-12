# Estado del proyecto — Comunidad Vipers

## Actualización 12 de diciembre de 2026

- **Backend migrado de Supabase a Neon Postgres + Vercel Function** (`api/`, `db/schema.sql`). Login propio con bcrypt y cookie firmada; imágenes guardadas en la base.
- **Rediseño completo del frontend** ("Noche de Vipers"): nueva paleta (noche de pino, nieve, verde víbora, rojo arándano, dorado), tipografías Big Shoulders Display + Chakra Petch, hero nuevo en inicio, tarjetas, ranking y detalle de torneo renovados, títulos en minúscula oración.
- **Tema navideño** automático (1/12 al 6/1): guirnalda de luces, nieve con interruptor, cuenta regresiva y saludo en el footer.
- QA: `npm run build` OK; 41 pruebas de la API de punta a punta contra Postgres (PGlite) OK; revisión visual en 1440 px y 375 px.
- Pendiente: crear la base en Neon, cargar variables en Vercel y desplegar (ver `DEPLOY.md`).

> Lo que sigue abajo es el estado anterior (11/11/2026, con Supabase) y queda como referencia histórica.

---


**Fecha de corte:** 11 de noviembre de 2026  
**Etapa alcanzada:** **Etapa 6 de 6 — QA visual y documentación final: completada.**  
**Punto de parada:** estable. El frontend compila, el modo demo es navegable y la integración real con Supabase está preparada pero **pendiente de validación con credenciales**.

---

## 1. Resumen

La plataforma está implementada de punta a punta en el frontend y el backend está definido en un esquema SQL completo para Supabase. Se puede recorrer todo el sitio público en modo demo y el panel administrativo fue verificado visualmente. Para pasar a producción falta conectar un proyecto Supabase real, ejecutar el esquema, crear el primer admin y validar los flujos de Auth/RLS/Storage.

**No se probaron contra una base real** los flujos de login, registro, inscripciones, RLS, Storage ni RPCs, porque no había credenciales disponibles en el entorno de desarrollo. Esa es la validación pendiente principal.

---

## 2. Completado

### 2.1 Análisis y diseño

- Lectura del PDF y análisis de las seis capturas de referencia.
- Identificación y uso del logo oficial (`public/brand/logo-vipers.png`), sin reemplazarlo por texto ni generar otro logo.
- Extracción de recursos visuales: logo, favicon, serpiente del hero y trofeo.
- Sistema de diseño propio: negro, verde oscuro, esmeralda y verde neón; tipografías Archivo (display) y Barlow (texto); paneles oscuros con bordes sutiles y glows contenidos.
- Layout responsive con composición de escritorio y composición móvil (header compacto, menú hamburguesa y navegación inferior).

### 2.2 Frontend público

- **Inicio:** hero, estadísticas, próximos torneos, ranking general y campeones destacados.
- **Ranking:** vistas general, por torneos, por victorias e historial de campeones; paginación y refresco automático cada 60 segundos.
- **Perfil de equipo:** datos, estadísticas, historial competitivo, inscripciones y movimientos de puntos para el dueño/admin.
- **Torneos:** filtros por estado, tarjetas, detalle, reglas, cupos, inscripción y retiro.
- **Comunidad:** textos configurables, WhatsApp, Instagram, TikTok y contacto.
- **Auth:** login, registro de equipo, mensajes de error amigables y pantalla de confirmación de email.
- **Completar equipo:** recuperación para cuentas que quedaron sin equipo.
- **404** con identidad de marca.

### 2.3 Autenticación y equipos

- Contexto de sesión con Supabase Auth, carga de perfil y equipo, y rol admin.
- Registro con metadatos (`captain_name`, `team_name`, `description`).
- Creación automática de equipo vía `ensure_my_team`; fallback `/completar-equipo`.
- Una cuenta = un equipo (`owner_id` único).
- Rutas protegidas para el panel admin.

### 2.4 Panel administrativo

- Shell propio con sidebar en escritorio, topbar y tabbar sticky en mobile, más navegación inferior de 4 ítems.
- **Panel:** métricas, acciones rápidas, torneos recientes, actividad y formulario de puntos.
- **Torneos:** crear, editar, eliminar y eliminación masiva con confirmación `ELIMINAR TODO`.
- **Equipos y ranking:** edición de equipos, escudos y ajuste de puntos con motivo.
- **Resultados:** alta y edición de partidos con marcadores y estados.
- **Campeones:** coronar y destacar campeones.
- **Historial:** auditoría de acciones administrativas.
- **Configuración:** textos y enlaces públicos de la comunidad.
- Autoscroll del tabbar móvil hacia la pestaña activa.

### 2.5 Backend Supabase (`supabase/schema.sql`)

- Tablas: `profiles`, `teams`, `tournaments`, `tournament_registrations`, `matches`, `point_movements`, `champions`, `admin_logs`, `community_settings`.
- Índices para ranking, torneos, inscripciones, partidos, puntos y logs.
- Funciones auxiliares: `is_admin`, `slugify`, `set_updated_at`, `handle_new_user`, slugs automáticos de equipos/torneos.
- Protecciones por trigger:
  - Puntos solo modificables por el RPC administrativo.
  - Rol de perfil y email protegidos.
  - Ganador de partido calculado desde el marcador.
  - Campeón validado contra torneo finalizado e inscripción aprobada.
- RPCs:
  - `ensure_my_team`
  - `register_my_team`
  - `withdraw_my_registration`
  - `admin_adjust_points`
  - `admin_delete_all_tournaments`
- Vistas:
  - `ranking` (posición, puntos, torneos, victorias, derrotas, winrate).
  - `team_competitive_history`.
- RLS en todas las tablas, con lectura pública donde corresponde y escritura restringida.
- Storage con buckets `team-logos`, `tournament-images` y `champion-images`, lectura pública y escritura por dueño/admin.
- Auditoría automática de cambios administrativos y registro explícito de ajustes de puntos y eliminación masiva.
- Instrucciones para el primer admin al final del esquema.

### 2.6 Documentación y despliegue

- `README.md` con stack, inicio rápido, rutas, estructura y seguridad.
- `SUPABASE_SETUP.md` con creación de proyecto, ejecución del esquema, Auth, primer admin, Storage, verificación de RLS, flujo de prueba, despliegue y troubleshooting.
- `.env.example` sin secretos.
- `vercel.json` y `public/_redirects` para fallback SPA.
- `.gitignore` con `.env.local`, `node_modules` y `dist`.

---

## 3. QA realizado

### 3.1 Técnico

- `npm run typecheck`: **OK**.
- `npm run build`: **OK** (TypeScript + Vite).
- Sin referencias a `service_role` en el código.
- Sin restos de parches temporales de QA (`QA-TEMP`).
- Build de producción generado en `dist/`.

### 3.2 Visual y responsive

Verificado con Chrome headless y emulación real de viewport:

- Escritorio: **1440 px**.
- Mobile: **390 px**.
- Páginas revisadas: Inicio, Ranking, Torneos, detalle de torneo, Perfil de equipo, Comunidad, Auth, 404.
- Panel admin revisado en escritorio y mobile (dashboard, torneos, equipos/puntos, historial, configuración, campeones vacío, shell móvil).
- Sin overflow horizontal a nivel de documento en las páginas revisadas. Los desbordes internos de tablas y tabbars son scroll intencional.
- Ajustes finales aplicados:
  - Alineación de acciones del header móvil.
  - Tamaño del título del hero en mobile.
  - Tarjeta única de torneo a ancho completo.
  - Tabs de Ranking/Torneos en mobile sin recorte.
  - Navegación inferior admin de 4 ítems.
  - Favicon optimizado de 491 KB a 31 KB.

### 3.3 Protección del panel

- En modo demo, `/admin` muestra el aviso de Supabase no configurado y no renderiza el panel.
- Con Supabase configurado, `ProtectedRoute` exige sesión y rol admin; además, RLS y RPCs validan permisos en el servidor.

---

## 4. Modo demo

Se activa automáticamente cuando faltan `VITE_SUPABASE_URL` o `VITE_SUPABASE_PUBLISHABLE_KEY` (también se admite la variable heredada `VITE_SUPABASE_ANON_KEY`).

**Funciona:**

- Navegación pública completa.
- Datos de ejemplo de equipos, ranking, torneos, campeones y comunidad.
- Badge `DEMO` en el header y aviso en el footer.
- Diseño y responsive idénticos al modo real.

**No funciona (por diseño):**

- Login y registro (Auth requiere Supabase).
- Panel `/admin`.
- Persistencia de cambios.
- Inscripciones reales, Storage y auditoría.

---

## 5. Pendiente

### 5.1 Bloqueante para producción

1. Crear el proyecto Supabase.
2. Ejecutar `supabase/schema.sql` completo.
3. Configurar `.env.local` con URL y anon key.
4. Configurar Auth (Site URL, Redirect URLs, confirmación de email).
5. Crear/promover el primer administrador.
6. Verificar los tres buckets de Storage y sus políticas.

### 5.2 Validación funcional real

- Registro con confirmación de email y creación automática de perfil/equipo.
- Login, logout y persistencia de sesión.
- Edición de equipo y subida de escudo.
- Inscripción y retiro de torneos.
- RLS: visitante, equipo y admin.
- Ajuste de puntos y bloqueo de edición directa.
- Ranking y winrate con datos reales.
- Resultados, campeones y validaciones por trigger.
- Eliminación masiva y auditoría.
- Configuración de comunidad.
- Responsive con datos reales (nombres largos, tablas grandes).

### 5.3 Mejoras opcionales (fuera del alcance actual)

- Tests automatizados (unitarios/E2E).
- Generación automática de brackets y llaves.
- Flujo de aprobación manual de inscripciones (hoy se autoaprueban).
- Notificaciones por email o Discord/WhatsApp.
- SEO avanzado, Open Graph e imágenes sociales.
- Panel de gestión de usuarios/roles (hoy el primer admin se promueve por SQL).
- Suscripciones en tiempo real con Supabase Realtime (hoy ranking refresca cada 60 s).
- Analíticas y métricas históricas.
- Internacionalización.

---

## 6. Limitaciones conocidas

- **Una cuenta = un equipo.** No hay múltiples equipos por usuario.
- **Inscripciones autoaprobadas.** El esquema soporta estados `pending/rejected`, pero la UI no tiene un flujo de aprobación; se usa `approved` al registrarse.
- **Resultados manuales.** No hay generación automática de llaves; el admin carga los enfrentamientos.
- **Sin tests automatizados.** La validación fue manual/visual.
- **Modo demo sin persistencia.** Los datos viven en memoria y se reinician al recargar.
- **Panel admin no disponible en demo.** Requiere Supabase real y rol admin.
- **Auth depende de la configuración del proyecto Supabase.** Si la confirmación por email está activa, el usuario debe confirmar antes de ingresar.
- **El rol admin se asigna por SQL.** No hay UI para promover usuarios.
- **Los cambios de rol no se auditan desde la UI** porque no se realizan desde ella; se hacen por SQL Editor.

---

## 7. Próximo paso recomendado

1. Seguir `SUPABASE_SETUP.md` de principio a fin.
2. Crear un torneo de prueba, inscribir un equipo y completar el circuito resultados → campeón → puntos → historial.
3. Revisar el ranking público y el perfil del equipo.
4. Revisar en mobile con datos reales.
5. Recién entonces desplegar al dominio final y actualizar Site URL/Redirect URLs.

Con esos pasos, la plataforma queda lista para operar. El código y la documentación están en un punto de parada seguro.
