'use client';

import { type RefObject, useEffect, useRef } from 'react';

/** Menutup panel melayang saat klik di luar `ref` atau Escape. Satu perilaku untuk semua panel. */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onDismiss: (reason: 'outside' | 'escape') => void,
) {
  const cb = useRef(onDismiss);
  useEffect(() => {
    cb.current = onDismiss;
  });
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) cb.current('outside');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cb.current('escape');
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open]);
}
