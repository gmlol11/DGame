import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import './navigation.css';

interface GameDialogProps {
  title: string;
  subtitle?: string;
  compact?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function GameDialog({ title, subtitle, compact, onClose, children }: GameDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    headingRef.current?.focus({ preventScroll: true });
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog ref={dialogRef} className="nav-backdrop" aria-labelledby={titleId}
      aria-describedby={subtitle ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={compact ? 'nav-dialog nav-dialog-compact' : 'nav-dialog'}>
        <header className="nav-dialog-heading">
          <h2 id={titleId} ref={headingRef} tabIndex={-1}>{title}</h2>
          <button type="button" className="nav-close" onClick={onClose} aria-label="Закрыть" title="Закрыть">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
              <path d="M2 2h2v2h2v2h2v2H6V6H4V4H2Zm10 0h2v2h-2v2h-2v2H8V6h2V4h2ZM6 8h2v2H6v2H4v2H2v-2h2v-2h2Zm2 0h2v2h2v2h2v2h-2v-2h-2v-2H8Z" />
            </svg>
          </button>
        </header>
        <div className="nav-dialog-content">
          {subtitle && <p className="nav-subtitle" id={descriptionId}>{subtitle}</p>}
          {children}
        </div>
      </div>
    </dialog>
  );
}
