export type FontCategory = 'all' | 'sans' | 'serif' | 'display' | 'mono' | 'handwriting';

export interface FontMeta {
  family: string;
  label: string;
  value: string;
  category: Exclude<FontCategory, 'all'>;
  weights: number[];
  system?: boolean;
}

export const FONT_CATEGORY_LABELS: Record<FontCategory, string> = {
  all: 'Todas',
  sans: 'Sans',
  serif: 'Serif',
  display: 'Display',
  mono: 'Mono',
  handwriting: 'Script',
};

export const FONT_WEIGHT_LABELS: Record<number, string> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
};

export const FONT_CATALOG: FontMeta[] = [
  // Sans-serif
  { family: 'Inter', label: 'Inter', value: 'Inter, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'DM Sans', label: 'DM Sans', value: 'DM Sans, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Poppins', label: 'Poppins', value: 'Poppins, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Montserrat', label: 'Montserrat', value: 'Montserrat, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Roboto', label: 'Roboto', value: 'Roboto, sans-serif', category: 'sans', weights: [300, 400, 500, 700, 900] },
  { family: 'Manrope', label: 'Manrope', value: 'Manrope, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Outfit', label: 'Outfit', value: 'Outfit, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800, 900] },
  { family: 'Sora', label: 'Sora', value: 'Sora, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Work Sans', label: 'Work Sans', value: 'Work Sans, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Nunito', label: 'Nunito', value: 'Nunito, sans-serif', category: 'sans', weights: [300, 400, 500, 600, 700, 800, 900] },
  // Display
  { family: 'Space Grotesk', label: 'Space Grotesk', value: 'Space Grotesk, sans-serif', category: 'display', weights: [400, 500, 600, 700] },
  { family: 'Syne', label: 'Syne', value: 'Syne, sans-serif', category: 'display', weights: [400, 500, 600, 700, 800] },
  { family: 'Bebas Neue', label: 'Bebas Neue', value: 'Bebas Neue, sans-serif', category: 'display', weights: [400] },
  { family: 'Anton', label: 'Anton', value: 'Anton, sans-serif', category: 'display', weights: [400] },
  { family: 'Oswald', label: 'Oswald', value: 'Oswald, sans-serif', category: 'display', weights: [300, 400, 500, 600, 700] },
  { family: 'Archivo Black', label: 'Archivo Black', value: 'Archivo Black, sans-serif', category: 'display', weights: [400] },
  { family: 'Unbounded', label: 'Unbounded', value: 'Unbounded, sans-serif', category: 'display', weights: [400, 500, 600, 700, 800, 900] },
  // Serif
  { family: 'Playfair Display', label: 'Playfair Display', value: 'Playfair Display, serif', category: 'serif', weights: [400, 500, 600, 700, 800, 900] },
  { family: 'Merriweather', label: 'Merriweather', value: 'Merriweather, serif', category: 'serif', weights: [300, 400, 700, 900] },
  { family: 'Fraunces', label: 'Fraunces', value: 'Fraunces, serif', category: 'serif', weights: [300, 400, 500, 600, 700, 800] },
  { family: 'Instrument Serif', label: 'Instrument Serif', value: 'Instrument Serif, serif', category: 'serif', weights: [400] },
  { family: 'Lora', label: 'Lora', value: 'Lora, serif', category: 'serif', weights: [400, 500, 600, 700] },
  { family: 'DM Serif Display', label: 'DM Serif Display', value: 'DM Serif Display, serif', category: 'serif', weights: [400] },
  // Monospace
  { family: 'JetBrains Mono', label: 'JetBrains Mono', value: 'JetBrains Mono, monospace', category: 'mono', weights: [400, 500, 600, 700, 800] },
  { family: 'Fira Code', label: 'Fira Code', value: 'Fira Code, monospace', category: 'mono', weights: [300, 400, 500, 600, 700] },
  { family: 'Space Mono', label: 'Space Mono', value: 'Space Mono, monospace', category: 'mono', weights: [400, 700] },
  // Handwriting
  { family: 'Caveat', label: 'Caveat', value: 'Caveat, cursive', category: 'handwriting', weights: [400, 500, 600, 700] },
  { family: 'Pacifico', label: 'Pacifico', value: 'Pacifico, cursive', category: 'handwriting', weights: [400] },
  { family: 'Dancing Script', label: 'Dancing Script', value: 'Dancing Script, cursive', category: 'handwriting', weights: [400, 500, 600, 700] },
  // System fallbacks
  { family: 'Arial', label: 'Arial', value: 'Arial, sans-serif', category: 'sans', weights: [400, 700], system: true },
  { family: 'Georgia', label: 'Georgia', value: 'Georgia, serif', category: 'serif', weights: [400, 700], system: true },
  { family: 'Verdana', label: 'Verdana', value: 'Verdana, sans-serif', category: 'sans', weights: [400, 700], system: true },
  { family: 'Courier New', label: 'Courier New', value: 'Courier New, monospace', category: 'mono', weights: [400, 700], system: true },
];

const loadedFonts = new Set<string>();

export function findFontMeta(fontValue?: string): FontMeta {
  if (!fontValue) return FONT_CATALOG[1];
  const primary = fontValue.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
  return (
    FONT_CATALOG.find(
      (f) => f.family.toLowerCase() === primary || f.value.toLowerCase() === fontValue.toLowerCase()
    ) || FONT_CATALOG[1]
  );
}

export function loadGoogleFont(fontFamilyOrValue: string): void {
  if (typeof document === 'undefined') return;
  const meta = findFontMeta(fontFamilyOrValue);
  if (meta.system || loadedFonts.has(meta.family)) return;
  loadedFonts.add(meta.family);
  const w = meta.weights.join(';');
  const encoded = encodeURIComponent(meta.family).replace(/%20/g, '+');
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.dataset.formaFont = meta.family;
  link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@${w}&display=swap`;
  document.head.appendChild(link);
}

export function filterFonts(
  query: string,
  category: FontCategory
): FontMeta[] {
  const q = query.trim().toLowerCase();
  return FONT_CATALOG.filter((f) => {
    if (category !== 'all' && f.category !== category) return false;
    if (!q) return true;
    return f.label.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
  });
}

export function loadRecentFonts(): string[] {
  try {
    const raw = localStorage.getItem('forma_studio_recent_fonts');
    if (!raw) return ['Plus Jakarta Sans, sans-serif', 'Inter, sans-serif'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function pushRecentFont(fontValue: string): string[] {
  const next = [fontValue, ...loadRecentFonts().filter((f) => f !== fontValue)].slice(0, 6);
  try {
    localStorage.setItem('forma_studio_recent_fonts', JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}
