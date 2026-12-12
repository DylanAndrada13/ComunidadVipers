import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Inbox,
  Loader2,
  Medal,
  X,
} from 'lucide-react';
import { cn, getInitials, getTeamHue } from '../lib/format';

/* -------------------------------------------------------------------------- */
/* Marca                                                                      */
/* -------------------------------------------------------------------------- */

export function BrandLogo({
  size = 'md',
  linked = true,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  linked?: boolean;
  className?: string;
}) {
  const image = (
    <img
      src="/brand/logo-vipers.png"
      alt="Comunidad Vipers"
      className={cn('brand-logo__img', `brand-logo__img--${size}`)}
    />
  );
  if (!linked) return <span className={cn('brand-logo', className)}>{image}</span>;
  return (
    <Link to="/" className={cn('brand-logo', className)} aria-label="Ir al inicio">
      {image}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Botones                                                                    */
/* -------------------------------------------------------------------------- */

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger' | 'gold';
type ButtonSize = 'sm' | 'md' | 'lg';

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra?: string,
) {
  return cn('btn', `btn--${variant}`, `btn--${size}`, extra);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  iconRight,
  block,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, size, cn(block && 'btn--block', className))}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="btn__spinner" size={18} aria-hidden /> : icon}
      <span>{children}</span>
      {iconRight}
    </button>
  );
}

export function ButtonLink({
  to,
  href,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  block,
  className,
  children,
  external,
}: {
  to?: string;
  href?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  const classes = buttonClass(variant, size, cn(block && 'btn--block', className));
  if (href) {
    return (
      <a
        href={href}
        className={classes}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer noopener' : undefined}
      >
        {icon}
        <span>{children}</span>
        {iconRight}
      </a>
    );
  }
  return (
    <Link to={to ?? '/'} className={classes}>
      {icon}
      <span>{children}</span>
      {iconRight}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Contenedores                                                               */
/* -------------------------------------------------------------------------- */

export function Panel({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div' | 'aside';
}) {
  return <Tag className={cn('panel', className)}>{children}</Tag>;
}

export function SlashMark({ className }: { className?: string }) {
  return (
    <span className={cn('slash-mark', className)} aria-hidden>
      <span />
      <span />
    </span>
  );
}

export function SectionHeader({
  title,
  icon,
  action,
  className,
}: {
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('section-head', className)}>
      <div className="section-head__title">
        {icon ? <span className="section-head__icon">{icon}</span> : <SlashMark />}
        <h2>{title}</h2>
      </div>
      {action && <div className="section-head__action">{action}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Etiquetas y estadísticas                                                   */
/* -------------------------------------------------------------------------- */

type BadgeVariant =
  | 'upcoming'
  | 'ongoing'
  | 'finished'
  | 'live'
  | 'scheduled'
  | 'neutral'
  | 'danger'
  | 'gold';

export function Badge({
  children,
  variant = 'neutral',
  dot = true,
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('badge', `badge--${variant}`, className)}>
      {dot && <span className="badge__dot" aria-hidden />}
      {children}
    </span>
  );
}

export function StatCard({
  icon,
  value,
  label,
  hint,
  tone = 'green',
  className,
}: {
  icon: ReactNode;
  value: ReactNode;
  label: string;
  hint?: ReactNode;
  tone?: 'green' | 'gold' | 'blue' | 'silver';
  className?: string;
}) {
  return (
    <div className={cn('stat-card', `stat-card--${tone}`, className)}>
      <span className="stat-card__icon">{icon}</span>
      <div className="stat-card__body">
        <strong className="stat-card__value">{value}</strong>
        <span className="stat-card__label">{label}</span>
        {hint && <span className="stat-card__hint">{hint}</span>}
      </div>
    </div>
  );
}

export function TeamLogo({
  team,
  size = 'md',
  className,
}: {
  team: { name: string; logo_url?: string | null };
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const hue = getTeamHue(team.name);
  return (
    <span
      className={cn('team-logo', `team-logo--${size}`, className)}
      style={{ '--team-hue': hue } as React.CSSProperties}
    >
      {team.logo_url ? (
        <img src={team.logo_url} alt={`Logo de ${team.name}`} loading="lazy" />
      ) : (
        <span className="team-logo__fallback" aria-hidden>
          {getInitials(team.name)}
        </span>
      )}
    </span>
  );
}

export function PositionMedal({ position }: { position: number }) {
  if (position <= 3) {
    return (
      <span className={cn('position-medal', `position-medal--${position}`)}>
        <Medal size={22} aria-hidden />
        <span>{position}</span>
      </span>
    );
  }
  return <span className="position-number">{position}</span>;
}

/* -------------------------------------------------------------------------- */
/* Tabs                                                                       */
/* -------------------------------------------------------------------------- */

export interface TabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  count?: number;
}

export function Tabs({
  items,
  value,
  onChange,
  ariaLabel = 'Secciones',
  className,
}: {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn('tabs', className)} role="tablist" aria-label={ariaLabel}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          className={cn('tabs__item', value === item.id && 'is-active')}
          onClick={() => onChange(item.id)}
        >
          {item.icon}
          <span>{item.label}</span>
          {typeof item.count === 'number' && <em className="tabs__count">{item.count}</em>}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Formularios                                                                */
/* -------------------------------------------------------------------------- */

function FieldShell({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('field', error && 'field--error', className)}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error ? (
        <span className="field__message field__message--error">{error}</span>
      ) : hint ? (
        <span className="field__message">{hint}</span>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function Input({
  label,
  icon,
  trailing,
  hint,
  error,
  containerClassName,
  id,
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <FieldShell
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      className={containerClassName}
    >
      <div
        className={cn(
          'field__control',
          icon ? 'field__control--icon' : null,
          trailing ? 'field__control--trailing' : null,
        )}
      >
        {icon && <span className="field__icon">{icon}</span>}
        <input id={inputId} className={cn('input', className)} {...props} />
        {trailing && <span className="field__trailing">{trailing}</span>}
      </div>
    </FieldShell>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export function Textarea({
  label,
  hint,
  error,
  containerClassName,
  id,
  className,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <FieldShell
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      className={containerClassName}
    >
      <div className="field__control">
        <textarea id={inputId} className={cn('input textarea', className)} {...props} />
      </div>
    </FieldShell>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  containerClassName?: string;
  options: { value: string; label: string }[];
}

export function Select({
  label,
  hint,
  error,
  containerClassName,
  id,
  className,
  options,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <FieldShell
      id={inputId}
      label={label}
      hint={hint}
      error={error}
      className={containerClassName}
    >
      <div className="field__control">
        <select id={inputId} className={cn('input select', className)} {...props}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </FieldShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Mensajes y estados                                                         */
/* -------------------------------------------------------------------------- */

export function Alert({
  children,
  variant = 'info',
  title,
  className,
}: {
  children?: ReactNode;
  variant?: 'info' | 'success' | 'error' | 'warning';
  title?: string;
  className?: string;
}) {
  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'error' || variant === 'warning'
        ? AlertTriangle
        : Info;
  return (
    <div className={cn('alert', `alert--${variant}`, className)} role="status">
      <Icon size={18} aria-hidden />
      <div>
        {title && <strong>{title}</strong>}
        {children && <div className="alert__body">{children}</div>}
      </div>
    </div>
  );
}

export function Loading({ label = 'Cargando...' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <Loader2 size={26} className="spin" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function PageLoading({ label }: { label?: string }) {
  return (
    <div className="page-loading">
      <Loading label={label} />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('empty-state', className)}>
      <span className="empty-state__icon">{icon ?? <Inbox size={26} aria-hidden />}</span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Paginación                                                                 */
/* -------------------------------------------------------------------------- */

export function Pagination({
  page,
  totalPages,
  onChange,
  className,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (item) =>
      item === 1 ||
      item === totalPages ||
      Math.abs(item - page) <= 1,
  );

  return (
    <nav className={cn('pagination', className)} aria-label="Paginación">
      <button
        type="button"
        className="pagination__arrow"
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page === 1}
        aria-label="Página anterior"
      >
        <ChevronLeft size={18} />
      </button>
      {pages.map((item, index) => {
        const previous = pages[index - 1];
        return (
          <span key={item} className="pagination__item">
            {previous && item - previous > 1 && <span className="pagination__dots">…</span>}
            <button
              type="button"
              className={cn('pagination__page', item === page && 'is-active')}
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
            >
              {item}
            </button>
          </span>
        );
      })}
      <button
        type="button"
        className="pagination__arrow"
        onClick={() => onChange(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        aria-label="Página siguiente"
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                      */
/* -------------------------------------------------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className={cn('modal', `modal--${size}`)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal__head">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */
/* Héroe de página                                                            */
/* -------------------------------------------------------------------------- */

export function PageHero({
  eyebrow,
  title,
  accent,
  description,
  actions,
  children,
  image = '/brand/hero-snake.png',
  className,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
  image?: string | null;
  className?: string;
}) {
  return (
    <section className={cn('page-hero', className)}>
      {image && (
        <div className="page-hero__art" aria-hidden>
          <img src={image} alt="" />
        </div>
      )}
      <div className="page-hero__content">
        <span className="eyebrow">
          <span className="eyebrow__mark">#</span>
          {eyebrow}
        </span>
        <h1 className="hero-title">
          <span className="hero-title__line">{title}</span>
          {accent && <span className="hero-title__line accent">{accent}</span>}
        </h1>
        {description && <p className="page-hero__description">{description}</p>}
        {actions && <div className="hero-actions">{actions}</div>}
      </div>
      {children && <div className="page-hero__extra">{children}</div>}
    </section>
  );
}
