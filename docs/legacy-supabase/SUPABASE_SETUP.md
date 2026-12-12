# Configuración de Supabase — Comunidad Vipers

Esta guía deja la plataforma operativa con datos reales: base de datos, Auth, Storage, RLS, RPCs y el primer usuario administrador.

> El proyecto está pensado para ejecutarse en un **proyecto Supabase nuevo**. `supabase/schema.sql` no es un script de migraciones incremental: se corre una vez sobre una base limpia.

## 1. Requisitos

- Cuenta en [supabase.com](https://supabase.com).
- Node.js 20+ y npm para ejecutar el frontend.
- Acceso al SQL Editor del proyecto.

## 2. Crear el proyecto

1. Entrá al dashboard de Supabase y creá un **New project**.
2. Elegí organización, nombre, contraseña de base de datos y región.
3. Esperá a que el proyecto termine de aprovisionarse.

## 3. Ejecutar el esquema

1. Abrí **SQL Editor → New query**.
2. Copiá el contenido completo de [`supabase/schema.sql`](./supabase/schema.sql).
3. Ejecutá con **Run**.

El script crea:

- Tablas: `profiles`, `teams`, `tournaments`, `tournament_registrations`, `matches`, `point_movements`, `champions`, `admin_logs`, `community_settings`.
- Índices, triggers de slugs, actualización, validación y auditoría.
- Funciones RPC: `ensure_my_team`, `register_my_team`, `withdraw_my_registration`, `admin_adjust_points`, `admin_delete_all_tournaments`.
- Vistas públicas: `ranking`, `team_competitive_history`.
- Políticas RLS para todas las tablas.
- Buckets de Storage: `team-logos`, `tournament-images`, `champion-images`.

### Verificar que se aplicó

En el SQL Editor:

```sql
-- Tablas públicas
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;

-- Funciones RPC
select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'ensure_my_team',
    'register_my_team',
    'withdraw_my_registration',
    'admin_adjust_points',
    'admin_delete_all_tournaments'
  )
order by routine_name;

-- RLS activo
select relname, relrowsecurity
from pg_class
where relnamespace = 'public'::regnamespace
  and relkind = 'r'
order by relname;

-- Buckets
select id, name, public
from storage.buckets
where id in ('team-logos', 'tournament-images', 'champion-images')
order by id;
```

## 4. Variables de entorno

1. En Supabase: **Settings → API Keys** (o el botón **Connect** del proyecto).
2. Copiá **Project URL** y la clave **Publishable** (`sb_publishable_...`). En proyectos antiguos también podés usar la clave heredada **anon public**.
3. En la raíz del proyecto, creá `.env.local` a partir de `.env.example`:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

4. Reiniciá `npm run dev` (Vite solo lee las variables al iniciar).

Con estas variables presentes, la app sale del modo demo y usa Supabase. Si falta una o es inválida, vuelve al modo demo y el panel admin queda bloqueado. El código también acepta `VITE_SUPABASE_ANON_KEY` para proyectos que todavía usen la clave heredada.

> **Nunca** pongas la clave `Secret` ni `service_role` en `.env.local`, en el código ni en variables que empiecen con `VITE_`. Esas claves omiten RLS y quedarían expuestas en el navegador.

## 5. Configurar Auth

En **Authentication → URL Configuration**:

- **Site URL** local: `http://localhost:5173`
- **Redirect URLs** locales:
  - `http://localhost:5173/**`
  - `http://127.0.0.1:5173/**`
- En producción, reemplazá o agregá tu dominio real, por ejemplo:
  - Site URL: `https://comunidadvipers.com`
  - Redirect URL: `https://comunidadvipers.com/**`

En **Authentication → Providers → Email**:

- Mantené **Email** habilitado.
- **Confirm email**: recomendado activado en producción. Si lo desactivás para pruebas locales, los usuarios podrán iniciar sesión sin confirmar.
- Configurá una longitud mínima de contraseña de **8 caracteres** (la UI valida 8).
- Opcional: personalizá las plantillas de correo con la marca Vipers.

### Flujo de registro

1. El usuario completa el formulario en `/ingresar` con nombre de capitán, equipo, email y contraseña.
2. Supabase Auth crea el usuario y el trigger `handle_new_user` crea su fila en `profiles`.
3. Si el correo ya está confirmado y hay sesión, la app llama a `ensure_my_team` y crea el equipo con los metadatos del registro.
4. Si la confirmación por email está activa, el equipo se crea automáticamente en el primer inicio de sesión posterior a la confirmación.
5. Si una cuenta quedó sin equipo, `/completar-equipo` permite completar el registro.

**Una cuenta = un equipo.** El campo `teams.owner_id` es único.

## 6. Crear el primer administrador

El rol se guarda en `profiles.role` y queda protegido por un trigger. Para el primer administrador, el SQL Editor debe desactivar temporalmente ese trigger dentro de una transacción, cambiar el rol y volver a activarlo. No desactives RLS ni dejes el trigger desactivado.

### Opción A — Registrar el admin desde la app

1. Entrá a `/ingresar` y registrá una cuenta (crea también un equipo).
2. Confirmá el email si corresponde.
3. En SQL Editor, comprobá que el perfil existe:

```sql
select id, email, role
from public.profiles
where lower(email) = lower('admin@tudominio.com');
```

4. Si aparece una fila, ejecutá este bloque completo en SQL Editor, reemplazando el correo:

```sql
begin;

alter table public.profiles disable trigger trg_profiles_protect;

update public.profiles
set role = 'admin'
where lower(email) = lower('admin@tudominio.com');

alter table public.profiles enable trigger trg_profiles_protect;

commit;

select id, email, role
from public.profiles
where lower(email) = lower('admin@tudominio.com');
```

El bloque cambia el rol dentro de una transacción y reactiva el trigger antes de confirmar. Si falla antes del `COMMIT`, ejecutá `ROLLBACK;` y revisá el mensaje; la desactivación no debe quedar aplicada.

5. Cerrá sesión y volvé a entrar (o recargá la página) para que el frontend lea el rol actualizado.
6. Ingresá a `/admin`.

### Opción B — Crear el usuario desde el dashboard

1. En **Authentication → Users → Add user**, creá el usuario con email y contraseña.
2. Marcá **Auto Confirm User** si no querés pasar por el correo.
3. El trigger crea el perfil automáticamente.
4. Ejecutá el bloque transaccional del punto anterior para asignar `role = 'admin'`.

El admin no necesita equipo para usar el panel.

### Usuarios creados antes del esquema

El trigger solo se ejecuta para usuarios nuevos. Si el proyecto ya tenía usuarios de Auth, backfilleá sus perfiles:

```sql
insert into public.profiles (id, email, captain_name)
select
  id,
  coalesce(email, ''),
  coalesce(raw_user_meta_data ->> 'captain_name', '')
from auth.users
on conflict (id) do nothing;
```

Después promovelo con el bloque transaccional de la sección “Crear el primer administrador”.

## 7. Verificar Storage

En **Storage** deberían existir tres buckets públicos de lectura:

| Bucket | Uso | Escritura |
| --- | --- | --- |
| `team-logos` | Escudos de equipos | Dueño en carpeta `<uid>/...` o admin |
| `tournament-images` | Imágenes de torneos | Solo admin |
| `champion-images` | Imágenes de campeones | Solo admin |

Límites configurados por el esquema:

- `team-logos`: 2 MB; PNG, JPEG, WebP, SVG.
- `tournament-images`: 5 MB; PNG, JPEG, WebP.
- `champion-images`: 5 MB; PNG, JPEG, WebP.

Si los buckets no aparecen, revisá que el bloque de Storage del esquema se haya ejecutado sin errores. También podés crearlos manualmente con los mismos nombres y el flag **Public bucket** activado, y volver a ejecutar las políticas del final del archivo.

### Error 403 al subir un logo

La política de `team-logos` exige que el archivo esté dentro de una carpeta con el UUID del usuario:

```text
<user-id>/logo-<timestamp>.png
```

La app ya arma esa ruta. Si subís archivos manualmente, respetá la carpeta.

## 8. Verificación de RLS y permisos

RLS está activo en todas las tablas. Resumen esperado:

| Tabla / vista | Lectura | Escritura |
| --- | --- | --- |
| `profiles` | Propio perfil o admin | Propio perfil; rol protegido por trigger |
| `teams` | Pública | Dueño (sin puntos) o admin |
| `tournaments` | Pública | Solo admin |
| `tournament_registrations` | Pública | RPC del equipo o admin |
| `matches` | Pública | Solo admin |
| `point_movements` | Admin o dueño del equipo | Solo RPC de admin |
| `champions` | Pública | Solo admin |
| `admin_logs` | Solo admin | Solo triggers/RPCs |
| `community_settings` | Pública | Solo admin |
| `ranking` / `team_competitive_history` | Pública | Solo lectura |

### Pruebas manuales recomendadas

1. **Visitante (sin sesión):** abrí `/`, `/ranking`, `/torneos`, `/comunidad`. Deben cargar sin errores y sin pedir login.
2. **Cuenta de equipo:** iniciá sesión, editá el nombre/descripción/escudo de tu equipo. Debe funcionar. Intentá cambiar `points` desde la consola o una petición directa: el trigger debe rechazarlo.
3. **Inscripción:** con un torneo próximo, abierto y con cupo, inscribí el equipo desde `/torneos/:slug`. Debe aparecer en el detalle. Probá retirarte antes de que empiece.
4. **Admin:** entrá a `/admin`. Verificá dashboard, creación de torneo, ajuste de puntos, resultado, campeón y configuración.
5. **Auditoría:** después de cada acción admin, revisá **Historial**. Debe haber una entrada con fecha y administrador.
6. **Ranking:** ajustá puntos y verificá que el equipo se reordene sin tocar nada más.
7. **Eliminación masiva:** probá el botón de eliminar todos los torneos; exige escribir `ELIMINAR TODO`.

### Consultas útiles

```sql
-- Políticas por tabla
select schemaname, tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- Últimos movimientos de puntos
select pm.created_at, t.name, pm.delta, pm.reason, p.email
from public.point_movements pm
join public.teams t on t.id = pm.team_id
left join public.profiles p on p.id = pm.admin_id
order by pm.created_at desc
limit 20;

-- Últimos logs administrativos
select created_at, action, entity_type, description, admin_id
from public.admin_logs
order by created_at desc
limit 20;
```

## 9. Flujo de prueba de punta a punta

1. Creá un torneo en `/admin?tab=torneos`:
   - Estado **Próximo**.
   - Fecha de inicio futura.
   - Inscripciones abiertas.
   - Cupo mayor a 1.
2. Registrá un equipo desde `/torneos/:slug`.
3. En **Resultados**, cargá un partido con dos equipos inscriptos y marcador final.
4. Marcá el torneo como **Finalizado**.
5. En **Campeones**, coroná al equipo ganador (debe estar inscripto y aprobado).
6. En **Equipos y ranking**, sumá o restá puntos con un motivo.
7. Verificá el ranking público y el **Historial** del panel.

> Los campeones solo se pueden crear para torneos finalizados y equipos con inscripción aprobada. Los partidos finalizados no admiten empate y requieren marcador.

## 10. Despliegue

### Build

```bash
npm run build
```

El resultado queda en `dist/`.

### Variables en el hosting

Configurá en el panel del hosting:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

No subas `.env.local` al repositorio.

### Fallback de rutas (SPA)

La app usa React Router. El servidor debe devolver `index.html` para rutas internas:

- **Vercel:** `vercel.json` ya incluye el rewrite.
- **Netlify:** `public/_redirects` ya incluye el fallback.
- **Otro hosting:** configurá una regla equivalente (`/* → /index.html`, status 200).

### Auth en producción

Actualizá en Supabase:

- **Site URL** con el dominio final.
- **Redirect URLs** con `https://tudominio.com/**`.

Si no lo hacés, los correos de confirmación pueden redirigir a `localhost`.

## 11. Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La app muestra `DEMO` | Faltan o son inválidas las variables de entorno | Revisá `.env.local`, reiniciá Vite. |
| `Supabase no está configurado` en `/admin` | No hay credenciales | Completá el paso 4. |
| `new row violates row-level security policy` | Usuario sin permisos o políticas no aplicadas | Verificá el rol y ejecutá el esquema completo. |
| `permission denied for function` | Faltan los `grant execute` | Volvé a ejecutar la sección de permisos del esquema. |
| `relation "public.ranking" does not exist` | Esquema incompleto | Ejecutá `schema.sql` completo en un proyecto limpio. |
| El perfil no se crea al registrarse | Falta el trigger de Auth | Revisá `handle_new_user` y el trigger `on_auth_user_created`. |
| `Ya existe un equipo con ese nombre` | Nombre duplicado | Elegí otro nombre. |
| `Primero tenés que registrar tu equipo` | Cuenta sin equipo | Usá `/completar-equipo`. |
| `Las inscripciones están cerradas` | Torneo no próximo, cerrado o ya comenzó | Revisá estado, fecha y `registration_open`. |
| `El torneo ya alcanzó el cupo máximo` | Cupo completo | Aumentá `max_teams` o liberá lugares. |
| `Solo se puede coronar un campeón...` | Torneo no finalizado | Marcá el torneo como finalizado. |
| `El campeón debe ser un equipo inscripto` | Equipo sin inscripción aprobada | Inscribí/aprobá al equipo primero. |
| Error 403 al subir logo | Ruta fuera de la carpeta del usuario | Subí a `<uid>/archivo.png`. |
| El correo redirige a localhost | Site URL/Redirect URLs desactualizadas | Configuralas con el dominio real. |
| `Acceso restringido` en `/admin` | El perfil no tiene rol admin | Ejecutá el `update` y volvé a iniciar sesión. |

## 12. Checklist de seguridad antes de publicar

- [ ] `service_role` no aparece en el repositorio, el frontend ni variables `VITE_*`.
- [ ] `schema.sql` se ejecutó completo y RLS está activo en todas las tablas.
- [ ] El primer admin fue promovido y probado.
- [ ] Confirm email y Site URL/Redirect URLs están configurados para producción.
- [ ] Los buckets son públicos solo para lectura y las políticas de escritura están activas.
- [ ] Se probó que un usuario de equipo no puede editar puntos ni datos de otros equipos.
- [ ] Se probó el flujo de inscripción, resultados, campeón y ajuste de puntos.
- [ ] Se verificó el historial de auditoría.
- [ ] El hosting tiene las variables de entorno y el fallback SPA configurado.
