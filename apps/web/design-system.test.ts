import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Penjaga design system (D-83): gagal bila komponen memakai nilai di luar skala `app/globals.css`.
 * Butuh nilai baru? Ubah tokennya, bukan komponennya.
 */
const ROOT = import.meta.dirname;

function tsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return tsx(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

const FILES = ['app', 'components']
  .flatMap((d) => tsx(join(ROOT, d)))
  .map((p) => ({ name: relative(ROOT, p).replaceAll('\\', '/'), src: readFileSync(p, 'utf8') }));

/** Token kelas: diawali kutip/spasi, varian (`sm:`, `hover:`) dan tanda minus dibuang. */
const START = String.raw`(?<=["'\`\s])(?:[a-z][\w-]*(?:\[[^\]\s]*\])?:)*-?`;
const END = String.raw`(?=["'\`\s])`;

function offenders(pattern: string, allow: (cls: string, file: string) => boolean = () => false) {
  const re = new RegExp(START + pattern + END, 'g');
  return FILES.flatMap(({ name, src }) =>
    [...src.matchAll(re)].filter((m) => !allow(m[0], name)).map((m) => `${name}: ${m[0]}`),
  );
}

const STEPS = new Set(['0', 'px', 'auto', '0.5', '1', '2', '3', '4', '6', '8', '12', '16']);

describe('design system', () => {
  it('jarak hanya 2·4·8·12·16·24·32·48·64 px', () => {
    const bad = offenders(
      String.raw`(?:[pm][trblxy]?|gap(?:-[xy])?|space-[xy])-(?:\[[^\]]+\]|[\d.]+|px|auto)`,
      // Area aman HP (poni, bilah gestur) bukan pilihan desain.
      (cls) => cls.includes('safe-area-inset') || STEPS.has(cls.slice(cls.lastIndexOf('-') + 1)),
    );
    expect(bad).toEqual([]);
  });

  it('sudut hanya card, control, inner, mark, full', () => {
    const bad = offenders(String.raw`rounded(?:-[\w[\].-]+)?`, (cls) =>
      /rounded-(?:[trbl]{1,2}-)?(?:card|control|inner|mark|full|none)$/.test(cls),
    );
    expect(bad).toEqual([]);
  });

  it('teks hanya dari skala: tanpa ukuran, tinggi baris, atau spasi huruf lepas', () => {
    expect(offenders(String.raw`text-(?:\[[\d.][^\]]*\]|2xs)`)).toEqual([]);
    expect(
      offenders(String.raw`(?:leading|tracking)-\S+?`, (c) => /leading-none$/.test(c)),
    ).toEqual([]);
    expect(offenders('uppercase')).toEqual([]);
  });

  it('tebal huruf hanya normal dan semibold', () => {
    expect(offenders('font-(?:thin|light|medium|bold|extrabold|black)')).toEqual([]);
  });

  it('bayangan hanya shadow-pop, garis hanya solid, tanpa gradien', () => {
    expect(offenders(String.raw`shadow(?:-\S+?)?`, (c) => /shadow-(?:pop|none)$/.test(c))).toEqual(
      [],
    );
    // Pudar di tepi tabel = isyarat bisa digeser, bukan hiasan.
    expect(
      offenders(
        String.raw`bg-(?:linear|gradient|radial)-\S+?`,
        (_c, f) => f === 'components/home-matrix.tsx',
      ),
    ).toEqual([]);
    // Contoh garis putus-putus pada legenda grafik Spread.
    expect(offenders('border-dashed', (_c, f) => f === 'components/spread-board.tsx')).toEqual([]);
  });

  it('ikon hanya dari Lucide', () => {
    // Logo, merek GitHub, dan contoh garis legenda grafik bukan ikon.
    const allowed = [
      'components/brand-mark.tsx',
      'components/site-footer.tsx',
      'components/explorer-parts.tsx',
      'components/charts/chart-legend.tsx',
    ];
    const bad = FILES.filter((f) => f.src.includes('<svg') && !allowed.includes(f.name));
    expect(bad.map((f) => f.name)).toEqual([]);
  });
});
