'use client';

import { X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Pop-up: di tengah layar di desktop, lembar dari bawah di HP. Memakai `<dialog>` bawaan peramban:
 * fokus terkunci di dalam dan kembali ke pemicunya saat ditutup. Escape, latar, dan × menutup.
 * Render hanya saat terbuka (`{open ? <Modal …/> : null}`).
 */
export function Modal({
  id,
  title,
  onClose,
  footer,
  children,
}: {
  id?: string;
  title: ReactNode;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Lebar scrollbar diukur sebelum scroll dikunci, untuk kompensasi padding (globals.css).
    const root = document.documentElement;
    root.style.setProperty('--scrollbar-w', `${window.innerWidth - root.clientWidth}px`);
    el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal m-auto max-h-[calc(100dvh-32px)] w-[min(480px,calc(100vw-32px))] max-w-none flex-col overflow-hidden rounded-card border border-line bg-surface p-0 text-text shadow-pop backdrop:bg-black/50 open:flex max-sm:mb-0 max-sm:max-h-[88dvh] max-sm:w-full max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0"
    >
      <div className="card-x flex flex-none items-center justify-between gap-3 border-b border-line py-2">
        <h2 id={titleId} className="m-0 text-lg font-semibold">
          {title}
        </h2>
        <Button variant="ghost" icon onClick={onClose} aria-label="Tutup" className="-mr-3">
          <X className="size-5" aria-hidden="true" />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      <div className="card-x flex flex-none items-center justify-between gap-3 border-t border-line pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        {footer}
      </div>
    </dialog>
  );
}
