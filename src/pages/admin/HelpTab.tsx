import { useMemo, useState, type ReactNode } from 'react';
import { ArrowUpRight, Lightbulb, Search } from 'lucide-react';
import { Button, EmptyState, Input, Panel } from '../../components/ui';
import { AdminSection } from './shared';

export type HelpTarget =
  | 'panel'
  | 'torneos'
  | 'equipos'
  | 'resultados'
  | 'campeones'
  | 'historial'
  | 'configuracion';

interface Guide {
  id: string;
  question: string;
  steps: ReactNode[];
  tip?: ReactNode;
  go?: { tab: HelpTarget; label: string };
  /** Palabras extra para el buscador. */
  keywords?: string;
}

interface Topic {
  title: string;
  guides: Guide[];
}

const TOPICS: Topic[] = [
  {
    title: 'Torneos',
    guides: [
      {
        id: 'crear-torneo',
        question: '¿Cómo agrego un torneo?',
        steps: [
          <>Entrá a <b>Torneos</b> y tocá <b>Agregar Torneo</b>.</>,
          <>Completá el nombre, el juego y el formato, por ejemplo “4v4 - Eliminación Directa”.</>,
          <>Dejá el estado en <b>Próximo</b>, poné el cupo de equipos y marcá <b>Inscripciones abiertas</b>.</>,
          <>Elegí la fecha y hora de inicio. Se toma la hora de tu dispositivo; la fecha de fin es opcional.</>,
          <>Si querés, sumá descripción, reglamento e imagen de portada.</>,
          <>Tocá <b>Crear torneo</b>.</>,
        ],
        tip: 'Se publica al instante en Torneos. Si es el próximo en empezar, también aparece en el inicio con cuenta regresiva.',
        go: { tab: 'torneos', label: 'Ir a Torneos' },
        keywords: 'nuevo crear publicar competencia',
      },
      {
        id: 'editar-torneo',
        question: '¿Cómo edito un torneo o cierro las inscripciones?',
        steps: [
          <>En <b>Torneos</b>, tocá el lápiz del torneo.</>,
          <>Para cerrar las inscripciones, destildá <b>Inscripciones abiertas</b>. Para aceptar más equipos, subí el <b>Cupo de equipos</b>.</>,
          <>Tocá <b>Guardar cambios</b>.</>,
        ],
        tip: 'Las inscripciones también se cierran solas cuando llega la hora de inicio o se completa el cupo.',
        go: { tab: 'torneos', label: 'Ir a Torneos' },
        keywords: 'modificar cupo fecha imagen reglamento',
      },
      {
        id: 'inscriptos',
        question: '¿Cómo veo qué equipos se inscribieron?',
        steps: [
          <>En <b>Torneos</b>, la columna <b>Equipos</b> muestra los inscriptos sobre el cupo total.</>,
          <>Tocá el ojo del torneo para abrir su página pública: ahí está la lista completa de equipos.</>,
        ],
        tip: 'Los equipos se inscriben solos desde la página del torneo con su cuenta. No hace falta aprobarlos.',
        go: { tab: 'torneos', label: 'Ir a Torneos' },
        keywords: 'inscripciones lista participantes anotados',
      },
      {
        id: 'estados',
        question: '¿Cómo marco que un torneo empezó o terminó?',
        steps: [
          <>Cuando empieza, editá el torneo y cambiá el estado a <b>En curso</b>.</>,
          <>Cuando se juega la final, cambialo a <b>Finalizado</b>. Recién ahí vas a poder coronar al campeón.</>,
        ],
        tip: 'El estado no cambia solo con la fecha. Si te olvidás, el torneo sigue figurando como próximo con el cartel “Ya empezó”.',
        go: { tab: 'torneos', label: 'Ir a Torneos' },
        keywords: 'estado en curso finalizado terminar empezar',
      },
      {
        id: 'eliminar-torneo',
        question: '¿Cómo elimino un torneo?',
        steps: [
          <>En <b>Torneos</b>, tocá el tacho del torneo y confirmá.</>,
          <>Se borran también sus inscripciones, partidos y campeón. No se puede deshacer.</>,
          <><b>Limpiar todos los torneos</b> borra todos a la vez y te pide escribir ELIMINAR TODO.</>,
        ],
        tip: 'Los puntos que ya sumaste a los equipos no se descuentan al borrar un torneo.',
        go: { tab: 'torneos', label: 'Ir a Torneos' },
        keywords: 'borrar quitar limpiar',
      },
    ],
  },
  {
    title: 'Resultados y puntos',
    guides: [
      {
        id: 'partidos',
        question: '¿Cómo cargo los partidos de un torneo?',
        steps: [
          <>Entrá a <b>Resultados</b> y elegí el torneo en el selector de arriba.</>,
          <>Tocá <b>Agregar partido</b>.</>,
          <>Poné la ronda (por ejemplo “Cuartos de final”), el orden y la fecha.</>,
          <>Elegí el Equipo A y el Equipo B. Solo aparecen los equipos inscriptos; si todavía no sabés el rival, dejá <b>A definir</b>.</>,
          <>Dejá el estado en <b>Programado</b> y guardá.</>,
        ],
        go: { tab: 'resultados', label: 'Ir a Resultados' },
        keywords: 'enfrentamientos fixture llaves cruce',
      },
      {
        id: 'resultado',
        question: '¿Cómo cargo el resultado de un partido?',
        steps: [
          <>En <b>Resultados</b>, elegí el torneo y tocá el lápiz del partido.</>,
          <>Cargá el <b>Marcador A</b> y el <b>Marcador B</b>.</>,
          <>Cambiá el estado a <b>Finalizado</b> y guardá.</>,
        ],
        tip: 'El ganador se calcula solo y no se permiten empates. Las victorias, derrotas y el porcentaje del ranking se actualizan solos, pero ganar partidos no suma puntos: eso se hace aparte.',
        go: { tab: 'resultados', label: 'Ir a Resultados' },
        keywords: 'marcador score ganador victoria',
      },
      {
        id: 'puntajes-final',
        question: 'Cuando termina un torneo, ¿cómo pongo los puntajes?',
        steps: [
          <>Cargá todos los resultados en <b>Resultados</b>.</>,
          <>En <b>Torneos</b>, cambiá el estado del torneo a <b>Finalizado</b>.</>,
          <>En <b>Campeones</b>, tocá <b>Agregar Campeón</b>, elegí el torneo y el equipo ganador, y en <b>Puntos para el campeón</b> poné los puntos del primer puesto.</>,
          <>Para el resto de los puestos, andá a <b>Equipos</b> → <b>Gestión del Ranking</b>: elegí el equipo, <b>Sumar puntos</b>, la cantidad y un motivo como “2º puesto Copa Navideña”.</>,
          <>Tocá <b>Aplicar cambios</b> por cada equipo. El ranking se reordena al instante.</>,
        ],
        tip: 'Usá siempre la misma tabla para que el ranking sea justo. Una opción: 1º 100 puntos, 2º 60, 3º 40 y 10 por participar.',
        go: { tab: 'campeones', label: 'Ir a Campeones' },
        keywords: 'puntos premio ranking sumar repartir posiciones final',
      },
      {
        id: 'corregir-puntos',
        question: '¿Cómo corrijo puntos mal cargados?',
        steps: [
          <>Andá a <b>Equipos</b> → <b>Gestión del Ranking</b>.</>,
          <>Elegí el equipo, <b>Restar puntos</b>, la cantidad a quitar y un motivo como “Corrección: puntos duplicados”.</>,
          <>Tocá <b>Aplicar cambios</b>.</>,
        ],
        tip: 'Un equipo nunca puede quedar con puntos negativos. Cada ajuste queda guardado en el Historial con tu usuario.',
        go: { tab: 'equipos', label: 'Ir a Equipos' },
        keywords: 'restar quitar error descontar sancion',
      },
      {
        id: 'campeon',
        question: '¿Cómo corono o cambio a un campeón?',
        steps: [
          <>El torneo tiene que estar en estado <b>Finalizado</b>.</>,
          <>En <b>Campeones</b>, tocá <b>Agregar Campeón</b>, elegí el torneo, el equipo y el título.</>,
          <>Dejá marcado <b>Mostrar como campeón destacado</b> para que salga en el inicio y guardá.</>,
          <>Si te equivocaste de equipo, tocá el lápiz y elegí el correcto.</>,
        ],
        tip: 'Si ya le habías sumado puntos al equipo equivocado, restáselos en Equipos y sumáselos al correcto.',
        go: { tab: 'campeones', label: 'Ir a Campeones' },
        keywords: 'ganador coronar titulo destacado',
      },
    ],
  },
  {
    title: 'Equipos',
    guides: [
      {
        id: 'editar-equipo',
        question: '¿Cómo cambio el nombre o el escudo de un equipo?',
        steps: [
          <>En <b>Equipos</b>, tocá el lápiz del equipo.</>,
          <>Cambiá el nombre, la descripción o subí un escudo nuevo.</>,
          <>Guardá. Los puntos no se tocan desde acá.</>,
        ],
        tip: 'Cada capitán también puede editar su equipo desde su propio perfil.',
        go: { tab: 'equipos', label: 'Ir a Equipos' },
        keywords: 'logo nombre descripcion escudo',
      },
      {
        id: 'eliminar-equipo',
        question: '¿Cómo elimino un equipo?',
        steps: [
          <>En <b>Equipos</b>, tocá el tacho del equipo y confirmá.</>,
          <>Se borran sus inscripciones y su historial de puntos. Los partidos que jugó quedan como historial.</>,
        ],
        tip: 'La cuenta del capitán sigue existiendo y puede crear un equipo nuevo.',
        go: { tab: 'equipos', label: 'Ir a Equipos' },
        keywords: 'borrar quitar expulsar',
      },
      {
        id: 'no-puede-entrar',
        question: 'Un capitán no puede ingresar a su cuenta, ¿qué hago?',
        steps: [
          <>Si ve “Demasiados intentos fallidos”, tiene que esperar 15 minutos: es una protección contra robos de cuenta.</>,
          <>Confirmá que use el mismo correo con el que se registró.</>,
        ],
        tip: 'Por ahora la web no tiene recuperación de contraseña por correo.',
        keywords: 'contraseña login bloqueado olvido',
      },
    ],
  },
  {
    title: 'Comunidad y administración',
    guides: [
      {
        id: 'configuracion',
        question: '¿Cómo cambio los textos y las redes de la página Comunidad?',
        steps: [
          <>Entrá a <b>Configuración</b>.</>,
          <>Editá el nombre, el eslogan, los textos y los enlaces de WhatsApp, Instagram y TikTok. Los enlaces tienen que empezar con https://.</>,
          <>Tocá <b>Guardar configuración</b>.</>,
        ],
        go: { tab: 'configuracion', label: 'Ir a Configuración' },
        keywords: 'redes whatsapp instagram tiktok textos contacto',
      },
      {
        id: 'historial',
        question: '¿Cómo veo quién hizo cada cambio?',
        steps: [
          <>Entrá a <b>Historial</b>.</>,
          <>Buscá por descripción, equipo o administrador.</>,
          <>Abrí un registro para ver los valores anteriores y los nuevos.</>,
        ],
        go: { tab: 'historial', label: 'Ir a Historial' },
        keywords: 'auditoria registro cambios log',
      },
      {
        id: 'admins',
        question: '¿Cómo agrego o quito a otro administrador?',
        steps: [
          <>En Vercel, abrí el proyecto → <b>Settings</b> → <b>Environment Variables</b>.</>,
          <>Editá <b>ADMIN_EMAILS</b> y agregá el correo, separado por coma.</>,
          <>En <b>Deployments</b>, hacé <b>Redeploy</b> del último despliegue.</>,
          <>La persona cierra sesión y vuelve a ingresar, o se registra si todavía no tiene cuenta.</>,
        ],
        tip: (
          <>
            Para quitar a alguien, sacalo de la lista y en el SQL Editor de Neon ejecutá{' '}
            <code>update users set role = 'team' where email = 'correo@ejemplo.com';</code>
          </>
        ),
        keywords: 'staff permisos rol vercel admin_emails',
      },
      {
        id: 'instalar-app',
        question: '¿Cómo se instala la web como app en el celular?',
        steps: [
          <>En Android, abrí la web en Chrome y tocá <b>Instalar la app</b> al final de la página, o el menú ⋮ → <b>Instalar aplicación</b>.</>,
          <>En iPhone, abrila en Safari, tocá <b>Compartir</b> y después <b>Agregar a inicio</b>.</>,
        ],
        tip: 'La app siempre muestra datos en vivo. Sin internet aparece un aviso en lugar de puntajes viejos.',
        keywords: 'pwa instalar celular android iphone inicio',
      },
      {
        id: 'navidad',
        question: '¿Cómo apago o fuerzo el tema navideño?',
        steps: [
          <>No hace falta hacer nada: se activa solo del 1 de diciembre al 6 de enero.</>,
          <>Para forzarlo, cambiá <code>SEASONAL_THEME</code> en <code>src/lib/constants.ts</code> a <code>'on'</code> u <code>'off'</code> y subí el cambio.</>,
        ],
        tip: 'Cada visitante puede apagar la nieve con el botón del copo de nieve, arriba a la derecha.',
        keywords: 'navidad nieve tema guirnalda',
      },
    ],
  },
];

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (typeof node === 'object' && 'props' in node) {
    return textOf((node.props as { children?: ReactNode }).children);
  }
  return '';
}

export function HelpTab({ go }: { go: (tab: HelpTarget) => void }) {
  const [query, setQuery] = useState('');

  const topics = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle) return TOPICS;
    return TOPICS.map((topic) => ({
      ...topic,
      guides: topic.guides.filter((guide) =>
        normalize(
          [guide.question, guide.keywords ?? '', textOf(guide.steps), textOf(guide.tip)].join(' '),
        ).includes(needle),
      ),
    })).filter((topic) => topic.guides.length > 0);
  }, [query]);

  const searching = query.trim().length > 0;

  return (
    <div className="admin-tab help-tab">
      <AdminSection
        title="Ayuda"
        description="Guías paso a paso para cada parte del panel. Tocá una pregunta para ver cómo se hace."
      >
        <Panel className="help-search">
          <Input
            label="Buscar en la ayuda"
            icon={<Search size={16} />}
            placeholder="Ej. puntos, campeón, inscripciones"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </Panel>

        {topics.length === 0 ? (
          <Panel>
            <EmptyState
              icon={<Search size={24} />}
              title="No encontramos esa pregunta"
              description="Probá con otra palabra, por ejemplo “torneo”, “puntos” o “equipo”."
            />
          </Panel>
        ) : (
          topics.map((topic) => (
            <section className="help-topic" key={topic.title}>
              <h3 className="help-topic__title">{topic.title}</h3>
              <div className="help-list">
                {topic.guides.map((guide) => (
                  <details
                    className="help-item"
                    key={guide.id}
                    open={searching || undefined}
                  >
                    <summary>{guide.question}</summary>
                    <div className="help-item__body">
                      <ol className="help-steps">
                        {guide.steps.map((step, index) => (
                          <li key={index}>{step}</li>
                        ))}
                      </ol>
                      {guide.tip && (
                        <p className="help-tip">
                          <Lightbulb size={16} aria-hidden />
                          <span>{guide.tip}</span>
                        </p>
                      )}
                      {guide.go && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<ArrowUpRight size={15} />}
                          onClick={() => go(guide.go!.tab)}
                        >
                          {guide.go.label}
                        </Button>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))
        )}
      </AdminSection>
    </div>
  );
}
