import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Palette } from 'lucide-react';
import { CLUB_THEMES, ClubThemeId, useClubTheme } from '../utils/clubTheme';

const ORDERED_THEME_IDS: ClubThemeId[] = [
  'obsidian',
  'parchment',
  'emerald',
  'sovereign',
  'strategist',
  'atelier',
];

export function ClubThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { themeId, theme, setThemeId } = useClubTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  if (compact) {
    return (
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] font-bold tracking-wider opacity-70 uppercase">
          Club Aesthetic Theme
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {ORDERED_THEME_IDS.map((id) => {
            const t = CLUB_THEMES[id];
            const active = id === themeId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setThemeId(id)}
                className={`flex flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition-all cursor-pointer ${
                  active
                    ? theme.isLight
                      ? 'border-[#9f1d2c] bg-[#f4e8d1] text-[#1f1810]'
                      : 'border-[#d4af37] bg-white/10 text-white'
                    : theme.isLight
                      ? 'border-[#9a6b16]/25 bg-[#fbf6ea] text-[#4a3d2e]'
                      : 'border-white/10 bg-black/25 text-white/75'
                }`}
              >
                <span className="flex items-center gap-1">
                  {t.swatches.map((hex) => (
                    <span
                      key={hex}
                      style={{ backgroundColor: hex }}
                      className="h-2.5 w-2.5 rounded-full border border-black/25"
                    />
                  ))}
                </span>
                <span className="truncate w-full">
                  {id === 'strategist'
                    ? 'Tactician'
                    : id === 'atelier'
                      ? 'Atelier'
                      : t.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Club Theme: ${theme.name}`}
        aria-label="Switch club aesthetic theme"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${theme.soundBtnOffClass}`}
      >
        <Palette className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden xl:inline max-w-[100px] truncate">
          {theme.name}
        </span>
        <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
          {theme.swatches.slice(1).map((hex) => (
            <span
              key={hex}
              style={{ backgroundColor: hex }}
              className="h-2 w-2 rounded-full border border-black/20"
            />
          ))}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className={`absolute right-0 top-12 z-50 w-72 rounded-2xl p-3.5 text-left backdrop-blur-md ${theme.popoverClass}`}
          >
            <div className="mb-2.5 flex items-center justify-between px-1">
              <span className="font-mono text-[10px] font-bold tracking-wider uppercase opacity-80">
                Club Aesthetic Theme
              </span>
              <span className="font-mono text-[10px] opacity-60">
                {ORDERED_THEME_IDS.length} Palettes
              </span>
            </div>

            <div className="space-y-2">
              {ORDERED_THEME_IDS.map((id) => {
                const option = CLUB_THEMES[id];
                const isSelected = id === themeId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setThemeId(id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? theme.isLight
                          ? 'border-[#9f1d2c] bg-[#f4e8d1]'
                          : 'border-[#d4af37]/75 bg-white/10'
                        : theme.isLight
                          ? 'border-[#9a6b16]/20 bg-[#f7efe0] hover:border-[#9a6b16]/50'
                          : 'border-white/10 bg-black/25 hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 shrink-0">
                          {option.swatches.map((hex) => (
                            <span
                              key={hex}
                              style={{ backgroundColor: hex }}
                              className="h-3.5 w-3.5 rounded-full border border-black/30 shadow-xs"
                            />
                          ))}
                        </span>
                        <span className="truncate font-display text-sm font-bold">
                          {option.name}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] opacity-70">
                        {option.tagline}
                      </p>
                    </div>
                    {isSelected && (
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                          theme.isLight
                            ? 'bg-[#9f1d2c] text-white'
                            : 'bg-[#d4af37] text-[#08080a]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
