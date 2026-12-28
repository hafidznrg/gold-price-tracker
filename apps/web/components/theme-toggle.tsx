'use client';

import { Moon, Sun } from 'lucide-react';
import { useThemeAttribute } from '@/components/charts/use-theme-attribute';
import { Button } from '@/components/ui/button';
import { SwitchTrack } from '@/components/ui/controls';
import { applyTheme } from '@/lib/theme';

/**
 * Sakelar "Mode gelap" (role=switch; gelap = tema Navy). Ikon dan kenop ditukar lewat varian CSS
 * `light:`/`dark:` agar langsung benar sebelum hidrasi; `aria-checked` dari atribut `data-theme`.
 * Default tombol ikon di header (ikon = mode tujuan: bulan saat terang, matahari saat gelap);
 * `withLabel` = baris berteks dengan sakelar untuk menu "Lainnya" di HP (D-53).
 */
export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const dark = useThemeAttribute() === 'dark';
  const toggle = () => applyTheme(dark ? 'light' : 'dark');

  if (withLabel) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={dark}
        onClick={toggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-inner px-3 text-left text-sm text-text hover:bg-surface2"
      >
        <Moon className="size-5" aria-hidden="true" />
        <span className="flex-1">Mode gelap</span>
        <SwitchTrack className="dark:bg-gold dark:[&>span]:translate-x-5" />
      </button>
    );
  }

  return (
    <Button
      variant="ghost"
      icon
      role="switch"
      aria-checked={dark}
      aria-label="Mode gelap"
      title={dark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
      onClick={toggle}
      className="-mr-3"
    >
      <Moon className="size-5 dark:hidden" aria-hidden="true" />
      <Sun className="size-5 light:hidden" aria-hidden="true" />
    </Button>
  );
}
