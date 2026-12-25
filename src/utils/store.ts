import type {
  CanvasObject,
  EffectItem,
  EffectType,
  PlatformPrefs,
  ProjectItem,
  WorkspaceState,
} from '../types/editor';
import { uid } from './geometry';
import { FONT_CATALOG } from './fonts';

export const WORKSPACE_STORE_KEY = 'forma_studio_workspace_v1';
export const PREFS_STORE_KEY = 'forma_studio_prefs_v1';

export const EFFECT_LABELS: Record<EffectType, string> = {
  'drop-shadow': 'Sombra projetada',
  'inner-shadow': 'Sombra interna',
  glow: 'Brilho Neon (Glow)',
  'outline-glow': 'Contorno Neon',
  'long-shadow': 'Sombra longa (Flat)',
  'layer-blur': 'Desfoque de camada',
  'background-blur': 'Desfoque de fundo',
  'progressive-blur': 'Desfoque progressivo',
  noise: 'Ruído digital',
  grain: 'Grão cinematográfico',
  texture: 'Textura / Padrão',
  halftone: 'Meio-tom (Pop Art)',
  benday: 'Pontos Ben-Day',
  duotone: 'Duotone (Bichromia)',
  glitch: 'Glitch / RGB Split',
  'rgb-split': 'Aberração cromática',
  vignette: 'Vinheta suave',
  'color-overlay': 'Sobreposição de cor',
  bevel: 'Chanfro e relevo 3D',
  emboss: 'Alto-relevo esculpido',
  chrome: 'Cromo metálico',
  'prism-border': 'Borda prismática',
  spotlight: 'Holofote radial',
  'neon-grid': 'Grade cibernética',
  'sepia-film': 'Filme sépia / Retrô',
  reflection: 'Reflexo / Brilho diagonal',
  glass: 'Vidro líquido',
  shader: 'Shader animado',
};

export const FONT_OPTIONS: Array<{ label: string; value: string }> = FONT_CATALOG.map((f) => ({
  label: f.label,
  value: f.value,
}));

export const DEFAULT_PREFS: PlatformPrefs = {
  theme: 'dark',
  uiBorderStyle: 'rounded',
  uiLayoutStyle: 'floating',
  accent: '#0D99FF',
  canvasBg: '',
  uiScale: 100,
  startView: 'home',
  gridStyle: 'dots',
  showRulers: true,
  snapEnabled: true,
  snapThreshold: 6,
  autoSave: true,
  showSmartDistances: true,
  highQualityGlassWhileDragging: false,
  dragQuality: 'ultra-fast',
  viewportCulling: true,
  defaultFont: 'Plus Jakarta Sans, sans-serif',
  homeDisplayName: 'Forma Studio',
  homeViewMode: 'grid',
  homeSortBy: 'updated',
  homeShowTemplates: true,
  wheelMode: 'pan',
  invertWheel: false,
  middleButtonMode: 'pan',
  mouseSideButtons: 'undo-redo',
  doubleClickCanvas: 'text',
  keyboardGlobalShortcuts: true,
  reducedMotion: false,
};

export function createDefaultEffect(type: EffectType): EffectItem {
  const id = uid('fx');
  switch (type) {
    case 'drop-shadow':
      return { id, type, enabled: true, x: 0, y: 12, blur: 28, spread: 0, color: '#000000', opacity: 40 };
    case 'inner-shadow':
      return { id, type, enabled: true, x: 0, y: 2, blur: 8, spread: 0, color: '#FFFFFF', opacity: 25 };
    case 'glow':
      return { id, type, enabled: true, color: '#0D99FF', blur: 28, spread: 6, opacity: 80 };
    case 'outline-glow':
      return { id, type, enabled: true, color: '#00F5D4', blur: 14, spread: 2, opacity: 90 };
    case 'long-shadow':
      return { id, type, enabled: true, angle: 135, length: 18, color: '#000000', opacity: 32 };
    case 'layer-blur':
      return { id, type, enabled: true, amount: 8 };
    case 'background-blur':
      return {
        id,
        type,
        enabled: true,
        amount: 18,
        sat: 130,
        bright: 105,
        contrast: 100,
        hue: 0,
        progressive: false,
        angle: 180,
        tint: '#FFFFFF',
        tintAmount: 0,
      };
    case 'progressive-blur':
      return { id, type, enabled: true, angle: 180, amount: 18 };
    case 'noise':
      return { id, type, enabled: true, intensity: 14, scale: 1 };
    case 'grain':
      return { id, type, enabled: true, intensity: 28, scale: 1.4 };
    case 'texture':
      return { id, type, enabled: true, pattern: 'dots', opacity: 25, scale: 12 };
    case 'halftone':
      return { id, type, enabled: true, color: '#000000', dotSize: 10, opacity: 40 };
    case 'benday':
      return { id, type, enabled: true, color: '#0D99FF', dotSize: 8, angle: 45, opacity: 38 };
    case 'duotone':
      return { id, type, enabled: true, color: '#1E1B4B', color2: '#EC4899', intensity: 85 };
    case 'glitch':
      return { id, type, enabled: true, offsetX: 5, offsetY: 1, opacity: 80, scanlines: true };
    case 'rgb-split':
      return { id, type, enabled: true, offsetX: 4, offsetY: 0, opacity: 75 };
    case 'vignette':
      return { id, type, enabled: true, color: '#000000', intensity: 48, spread: 35 };
    case 'color-overlay':
      return { id, type, enabled: true, color: '#7C3AED', opacity: 35, blendMode: 'overlay' };
    case 'bevel':
      return { id, type, enabled: true, angle: -45, depth: 6, opacity: 55 };
    case 'emboss':
      return { id, type, enabled: true, depth: 5, angle: 135, opacity: 65 };
    case 'chrome':
      return { id, type, enabled: true, angle: 130, opacity: 70 };
    case 'prism-border':
      return { id, type, enabled: true, spread: 3, opacity: 90, speed: 5 };
    case 'spotlight':
      return { id, type, enabled: true, color: '#FFFFFF', x: 50, y: 25, opacity: 55, spread: 60 };
    case 'neon-grid':
      return { id, type, enabled: true, color: '#00F5D4', scale: 22, opacity: 35 };
    case 'sepia-film':
      return { id, type, enabled: true, intensity: 60, contrast: 112 };
    case 'reflection':
      return { id, type, enabled: true, angle: 135, opacity: 38 };
    case 'glass':
      return {
        id,
        type,
        enabled: true,
        lightAngle: -45,
        lightDist: 70,
        gloss: 82,
        refraction: 80,
        depth: 22,
        dispersion: 50,
        dispersionAngle: 0,
        frost: 6,
        aperture: 0,
        lens: 55,
        edge: 28,
        distortion: 8,
        wave: 35,
        warpMode: 'bezel',
        warpX: 100,
        warpY: 100,
        warpSeed: 7,
        ribbed: false,
        sat: 145,
        bright: 110,
        contrast: 100,
        hue: 0,
        specular: 78,
        specularSharpness: 50,
        glassOpacity: 16,
        bodyColor: '#FFFFFF',
        rim: 2,
        rimColor: '#FFFFFF',
        iridescence: 0,
        caustics: 0,
        innerGlare: 0,
        glassGrain: 0,
        tint: '#8B5CF6',
        tintAmount: 0,
        tintBlend: 'soft-light',
        thickness: 0,
      };
    case 'shader':
      return { id, type, enabled: true, speed: 4, intensity: 65, palette: 'aurora' };
  }
}

export const GLASS_PRESETS: Array<{
  id: string;
  label: string;
  values: Partial<EffectItem>;
}> = [
  {
    id: 'liquid',
    label: 'Liquid',
    values: { warpMode: 'bezel', lens: 60, refraction: 82, frost: 6, depth: 22, dispersion: 52, sat: 148, bright: 110, contrast: 102, gloss: 85, specular: 82, glassOpacity: 16, edge: 28, rim: 2, rimColor: '#FFFFFF', tintAmount: 0, ribbed: false, iridescence: 0, caustics: 0, innerGlare: 15, glassGrain: 0, thickness: 0, distortion: 8 },
  },
  {
    id: 'water',
    label: 'Água',
    values: { warpMode: 'ripple', lens: 85, refraction: 95, frost: 2, depth: 18, dispersion: 38, sat: 138, bright: 114, gloss: 92, specular: 92, glassOpacity: 8, edge: 36, rim: 1, rimColor: '#E0F2FE', tint: '#38BDF8', tintAmount: 14, distortion: 24, wave: 42, caustics: 48, innerGlare: 20, ribbed: false, thickness: 0 },
  },
  {
    id: 'frost',
    label: 'Fosco',
    values: { warpMode: 'bezel', lens: 28, refraction: 25, frost: 24, depth: 12, dispersion: 12, sat: 125, bright: 112, gloss: 52, specular: 45, glassOpacity: 44, edge: 16, rim: 1, tint: '#FFFFFF', tintAmount: 18, glassGrain: 28, ribbed: false, caustics: 0, iridescence: 0 },
  },
  {
    id: 'crystal',
    label: 'Cristal',
    values: { warpMode: 'convex', lens: 95, refraction: 100, frost: 1, depth: 30, dispersion: 82, sat: 168, bright: 118, contrast: 108, gloss: 98, specular: 98, specularSharpness: 75, glassOpacity: 4, edge: 38, rim: 2, tintAmount: 0, innerGlare: 45, caustics: 32, thickness: 6, ribbed: false },
  },
  {
    id: 'prism',
    label: 'Prismático',
    values: { warpMode: 'prism', lens: 88, refraction: 92, frost: 3, depth: 26, dispersion: 100, dispersionAngle: 25, sat: 185, bright: 110, gloss: 90, specular: 88, glassOpacity: 10, edge: 30, rim: 3, tint: '#06B6D4', tintAmount: 12, iridescence: 68, ribbed: false, wave: 50, thickness: 4 },
  },
  {
    id: 'smoke',
    label: 'Fumê',
    values: { warpMode: 'bezel', lens: 45, refraction: 45, frost: 16, depth: 18, dispersion: 18, sat: 110, bright: 82, contrast: 112, gloss: 54, specular: 55, glassOpacity: 58, bodyColor: '#0F172A', edge: 22, rim: 1, rimColor: '#94A3B8', tint: '#0F172A', tintAmount: 38, ribbed: false },
  },
  {
    id: 'oil',
    label: 'Óleo',
    values: { warpMode: 'liquid', lens: 78, refraction: 82, frost: 6, depth: 24, dispersion: 92, sat: 205, bright: 108, gloss: 92, specular: 86, glassOpacity: 14, edge: 30, rim: 2, iridescence: 82, tint: '#A855F7', tintAmount: 20, distortion: 34, wave: 44, ribbed: false },
  },
  {
    id: 'aurora-glass',
    label: 'Aurora',
    values: { warpMode: 'wave', lens: 74, refraction: 82, frost: 8, depth: 20, dispersion: 74, sat: 175, bright: 116, gloss: 84, specular: 78, glassOpacity: 12, edge: 26, rim: 2, iridescence: 52, caustics: 36, tint: '#10B981', tintAmount: 18, distortion: 18, wave: 48, ribbed: false },
  },
  {
    id: 'fluted',
    label: 'Canelado',
    values: { warpMode: 'cylinder', lens: 82, refraction: 86, frost: 5, depth: 20, dispersion: 42, sat: 142, bright: 112, gloss: 80, specular: 76, glassOpacity: 18, edge: 18, rim: 2, ribbed: true, distortion: 14, wave: 28, innerGlare: 28, thickness: 4 },
  },
  {
    id: 'magnifier',
    label: 'Lupa 3D',
    values: { warpMode: 'convex', lens: 125, refraction: 100, frost: 0, depth: 34, dispersion: 64, sat: 158, bright: 118, contrast: 110, gloss: 96, specular: 96, specularSharpness: 82, glassOpacity: 2, edge: 42, rim: 3, innerGlare: 50, caustics: 25, thickness: 10, ribbed: false },
  },
  {
    id: 'concave-portal',
    label: 'Côncavo',
    values: { warpMode: 'concave', lens: 105, refraction: 92, frost: 4, depth: 28, dispersion: 58, sat: 155, bright: 106, gloss: 82, specular: 80, glassOpacity: 12, edge: 32, rim: 2, rimColor: '#67E8F9', distortion: 12, innerGlare: 20, ribbed: false },
  },
  {
    id: 'holo-slab',
    label: 'Placa Holo',
    values: { warpMode: 'liquid', lens: 70, refraction: 78, frost: 10, depth: 28, dispersion: 95, dispersionAngle: -30, sat: 190, bright: 116, gloss: 94, specular: 90, glassOpacity: 22, edge: 26, rim: 3, rimColor: '#F0ABFC', iridescence: 90, caustics: 42, innerGlare: 38, glassGrain: 14, thickness: 14, distortion: 16, wave: 38, ribbed: false },
  },
];

export const STYLE_PRESETS: Array<{
  id: string;
  name: string;
  preview: string;
  effects: () => EffectItem[];
}> = [
  {
    id: 'neon-cyan',
    name: 'Neon Ciano',
    preview: 'linear-gradient(135deg,#06B6D4,#0D99FF)',
    effects: () => [
      { id: uid('fx'), type: 'glow', enabled: true, color: '#06B6D4', blur: 30, spread: 6, opacity: 90 },
      { id: uid('fx'), type: 'reflection', enabled: true, angle: 135, opacity: 32 },
    ],
  },
  {
    id: 'apple-glass',
    name: 'Vidro Apple',
    preview: 'linear-gradient(135deg,#ffffff44,#93c5fd44)',
    effects: () => [
      createDefaultEffect('glass'),
      { id: uid('fx'), type: 'noise', enabled: true, intensity: 8, scale: 1 },
    ],
  },
  {
    id: 'soft-elevation',
    name: 'Elevação Suave',
    preview: 'linear-gradient(135deg,#334155,#1e293b)',
    effects: () => [
      { id: uid('fx'), type: 'drop-shadow', enabled: true, x: 0, y: 18, blur: 40, spread: -10, color: '#000000', opacity: 45 },
      { id: uid('fx'), type: 'bevel', enabled: true, angle: -45, depth: 3, opacity: 35 },
    ],
  },
  {
    id: 'long-flat',
    name: 'Long Shadow',
    preview: 'linear-gradient(135deg,#F59E0B,#EF4444)',
    effects: () => [
      { id: uid('fx'), type: 'long-shadow', enabled: true, angle: 135, length: 22, color: '#000000', opacity: 28 },
    ],
  },
  {
    id: 'retro-glitch',
    name: 'Glitch Retrô',
    preview: 'linear-gradient(135deg,#FF0055,#00FFFF)',
    effects: () => [
      { id: uid('fx'), type: 'glitch', enabled: true, offsetX: 6, offsetY: 1, opacity: 90, scanlines: true },
    ],
  },
  {
    id: 'poster-duotone',
    name: 'Duotone Pop',
    preview: 'linear-gradient(135deg,#1E1B4B,#EC4899)',
    effects: () => [
      { id: uid('fx'), type: 'duotone', enabled: true, color: '#1E1B4B', color2: '#EC4899', intensity: 88 },
      { id: uid('fx'), type: 'grain', enabled: true, intensity: 22, scale: 1.2 },
    ],
  },
  {
    id: 'emboss-3d',
    name: 'Relevo 3D',
    preview: 'linear-gradient(135deg,#475569,#94A3B8)',
    effects: () => [
      { id: uid('fx'), type: 'bevel', enabled: true, angle: -45, depth: 8, opacity: 65 },
      { id: uid('fx'), type: 'reflection', enabled: true, angle: 120, opacity: 40 },
    ],
  },
  {
    id: 'aurora-live',
    name: 'Aurora Live',
    preview: 'linear-gradient(135deg,#00F5D4,#7B2CBF,#F15BB5)',
    effects: () => [
      { id: uid('fx'), type: 'shader', enabled: true, palette: 'aurora', speed: 4, intensity: 72 },
      { id: uid('fx'), type: 'halftone', enabled: true, color: '#FFFFFF', dotSize: 10, opacity: 18 },
    ],
  },
  {
    id: 'neumorphism',
    name: 'Neumorfismo',
    preview: 'linear-gradient(135deg,#E2E8F0,#94A3B8)',
    effects: () => [
      { id: uid('fx'), type: 'drop-shadow', enabled: true, x: 8, y: 8, blur: 18, spread: 0, color: '#000000', opacity: 32 },
      { id: uid('fx'), type: 'inner-shadow', enabled: true, x: -4, y: -4, blur: 12, spread: 0, color: '#FFFFFF', opacity: 35 },
    ],
  },
  {
    id: 'gold-metal',
    name: 'Ouro Metálico',
    preview: 'linear-gradient(135deg,#FDE68A,#D97706,#78350F)',
    effects: () => [
      { id: uid('fx'), type: 'chrome', enabled: true, angle: 125, opacity: 68 },
      { id: uid('fx'), type: 'bevel', enabled: true, angle: -45, depth: 5, opacity: 50 },
    ],
  },
  {
    id: 'sticker-white',
    name: 'Sticker Branco',
    preview: 'linear-gradient(135deg,#FFFFFF,#E2E8F0)',
    effects: () => [
      { id: uid('fx'), type: 'outline-glow', enabled: true, color: '#FFFFFF', blur: 0, spread: 4, opacity: 100 },
      { id: uid('fx'), type: 'drop-shadow', enabled: true, x: 0, y: 8, blur: 18, spread: 0, color: '#000000', opacity: 35 },
    ],
  },
  {
    id: 'cyber-grid',
    name: 'Cyber Grade',
    preview: 'linear-gradient(135deg,#00F5D4,#0F172A)',
    effects: () => [
      { id: uid('fx'), type: 'neon-grid', enabled: true, color: '#00F5D4', scale: 20, opacity: 45 },
      { id: uid('fx'), type: 'glow', enabled: true, color: '#00F5D4', blur: 22, spread: 2, opacity: 55 },
    ],
  },
  {
    id: 'spotlight-drama',
    name: 'Holofote Drama',
    preview: 'linear-gradient(135deg,#FFFFFF,#1E293B)',
    effects: () => [
      { id: uid('fx'), type: 'spotlight', enabled: true, color: '#FFFFFF', x: 50, y: 18, opacity: 65, spread: 58 },
      { id: uid('fx'), type: 'vignette', enabled: true, color: '#000000', intensity: 55, spread: 30 },
    ],
  },
  {
    id: 'vintage-sepia',
    name: 'Filme Sépia',
    preview: 'linear-gradient(135deg,#D6B98C,#78350F)',
    effects: () => [
      { id: uid('fx'), type: 'sepia-film', enabled: true, intensity: 65, contrast: 112 },
      { id: uid('fx'), type: 'grain', enabled: true, intensity: 28, scale: 1.4 },
    ],
  },
  {
    id: 'prism-edge',
    name: 'Prismático',
    preview: 'linear-gradient(135deg,#38BDF8,#A855F7,#EC4899)',
    effects: () => [
      { id: uid('fx'), type: 'prism-border', enabled: true, spread: 3, opacity: 92, speed: 5 },
      { id: uid('fx'), type: 'reflection', enabled: true, angle: 130, opacity: 30 },
    ],
  },
  {
    id: 'liquid-chrome',
    name: 'Cromo Líquido',
    preview: 'linear-gradient(135deg,#CBD5E1,#334155,#F8FAFC)',
    effects: () => [
      { id: uid('fx'), type: 'chrome', enabled: true, angle: 140, opacity: 82 },
      { id: uid('fx'), type: 'emboss', enabled: true, depth: 5, angle: 135, opacity: 60 },
    ],
  },
];

export const FRAME_PRESETS: Array<{ label: string; category: string; w: number; h: number }> = [
  { label: 'Instagram Post', category: 'Social', w: 1080, h: 1080 },
  { label: 'Instagram Story', category: 'Social', w: 1080, h: 1920 },
  { label: 'TikTok / Reels', category: 'Social', w: 1080, h: 1920 },
  { label: 'YouTube Thumb', category: 'Social', w: 1280, h: 720 },
  { label: 'X / Twitter Post', category: 'Social', w: 1200, h: 675 },
  { label: 'LinkedIn Banner', category: 'Social', w: 1584, h: 396 },
  { label: 'Slide 16:9', category: 'Apresentação', w: 1280, h: 720 },
  { label: 'Desktop 1440', category: 'Web', w: 1440, h: 900 },
  { label: 'Hero 1920', category: 'Web', w: 1920, h: 1080 },
  { label: 'Tablet iPad', category: 'Tablet', w: 834, h: 1194 },
  { label: 'iPhone 16 Pro', category: 'Mobile', w: 393, h: 852 },
  { label: 'Favicon / Ícone', category: 'App', w: 512, h: 512 },
  { label: 'Square 1080', category: 'Social', w: 1080, h: 1080 },
  { label: 'A4 Impressão', category: 'Print', w: 595, h: 842 },
  { label: 'Cartão Visita', category: 'Print', w: 350, h: 200 },
];

export const COLOR_PALETTES: Array<{ name: string; colors: string[] }> = [
  { name: 'UI3 Elétrico', colors: ['#0D99FF', '#6366F1', '#06B6D4', '#10B981', '#F59E0B'] },
  { name: 'Neon Cyber', colors: ['#00F5D4', '#00BBF9', '#9B5DE5', '#F15BB5', '#FEE440'] },
  { name: 'Editorial Quente', colors: ['#1C1917', '#78350F', '#D97706', '#FDE68A', '#FAF7F2'] },
  { name: 'Oceano Profundo', colors: ['#082F49', '#0369A1', '#0EA5E9', '#7DD3FC', '#E0F2FE'] },
  { name: 'Pastel Estúdio', colors: ['#FECDD3', '#DDD6FE', '#BFDBFE', '#A7F3D0', '#FEF08A'] },
  { name: 'Sunset Pop', colors: ['#4C1D95', '#BE185D', '#F43F5E', '#FB923C', '#FDE047'] },
  { name: 'Minimalista', colors: ['#09090B', '#27272A', '#71717A', '#E4E4E7', '#FAFAFA'] },
  { name: 'Fintech Dark', colors: ['#0B0F19', '#111827', '#10B981', '#38BDF8', '#F8FAFC'] },
  { name: 'Botânica', colors: ['#14532D', '#15803D', '#4ADE80', '#DCFCE7', '#FEFCE8'] },
  { name: 'Retro 80s', colors: ['#1A1423', '#684756', '#FF3366', '#2EC4B6', '#FFBF69'] },
  { name: 'Café & Creme', colors: ['#2C1810', '#6F4E37', '#A67B5B', '#D2B48C', '#F5EBDC'] },
  { name: 'Ártico', colors: ['#0F172A', '#334155', '#64748B', '#CBD5E1', '#F0F9FF'] },
];

export const GRADIENT_PRESETS: Array<{ name: string; c1: string; c2: string; angle: number }> = [
  { name: 'Azul UI3', c1: '#0D99FF', c2: '#7C3AED', angle: 135 },
  { name: 'Aurora', c1: '#00F5D4', c2: '#7B2CBF', angle: 120 },
  { name: 'Sunset', c1: '#FF512F', c2: '#DD2476', angle: 135 },
  { name: 'Esmeralda', c1: '#10B981', c2: '#06B6D4', angle: 135 },
  { name: 'Ouro', c1: '#F59E0B', c2: '#EF4444', angle: 135 },
  { name: 'Noite', c1: '#0F172A', c2: '#334155', angle: 160 },
  { name: 'Pôr do Sol', c1: '#F97316', c2: '#EC4899', angle: 135 },
  { name: 'Lavanda', c1: '#C084FC', c2: '#6366F1', angle: 135 },
  { name: 'Menta', c1: '#6EE7B7', c2: '#3B82F6', angle: 135 },
  { name: 'Rubi', c1: '#F43F5E', c2: '#881337', angle: 145 },
  { name: 'Oceano', c1: '#0EA5E9', c2: '#1E3A8A', angle: 145 },
  { name: 'Champanhe', c1: '#FEF3C7', c2: '#F59E0B', angle: 135 },
];

export const PHOTO_FILTER_PRESETS: Array<{
  name: string;
  adj: { brightness: number; contrast: number; saturate: number; hueRotate: number; grayscale: number; sepia: number; invert: number; vignette: number };
}> = [
  { name: 'Original', adj: { brightness: 100, contrast: 100, saturate: 100, hueRotate: 0, grayscale: 0, sepia: 0, invert: 0, vignette: 0 } },
  { name: 'P&B Alto', adj: { brightness: 105, contrast: 145, saturate: 0, hueRotate: 0, grayscale: 100, sepia: 0, invert: 0, vignette: 24 } },
  { name: 'Vintage', adj: { brightness: 98, contrast: 108, saturate: 85, hueRotate: -8, grayscale: 0, sepia: 45, invert: 0, vignette: 28 } },
  { name: 'Ciberpunk', adj: { brightness: 108, contrast: 128, saturate: 185, hueRotate: 24, grayscale: 0, sepia: 0, invert: 0, vignette: 18 } },
  { name: 'Quente', adj: { brightness: 106, contrast: 112, saturate: 125, hueRotate: -12, grayscale: 0, sepia: 18, invert: 0, vignette: 10 } },
  { name: 'Frio', adj: { brightness: 102, contrast: 114, saturate: 95, hueRotate: 195, grayscale: 0, sepia: 0, invert: 0, vignette: 14 } },
  { name: 'Cinema', adj: { brightness: 96, contrast: 124, saturate: 90, hueRotate: -6, grayscale: 0, sepia: 16, invert: 0, vignette: 32 } },
  { name: 'Drama', adj: { brightness: 92, contrast: 152, saturate: 78, hueRotate: 0, grayscale: 15, sepia: 0, invert: 0, vignette: 40 } },
  { name: 'Fade', adj: { brightness: 112, contrast: 84, saturate: 82, hueRotate: 0, grayscale: 0, sepia: 8, invert: 0, vignette: 0 } },
  { name: 'Sépia Ouro', adj: { brightness: 104, contrast: 118, saturate: 110, hueRotate: -10, grayscale: 0, sepia: 72, invert: 0, vignette: 22 } },
  { name: 'Noir', adj: { brightness: 88, contrast: 165, saturate: 0, hueRotate: 0, grayscale: 100, sepia: 0, invert: 0, vignette: 45 } },
  { name: 'Solar', adj: { brightness: 116, contrast: 120, saturate: 150, hueRotate: 10, grayscale: 0, sepia: 12, invert: 0, vignette: 0 } },
];

export function makeBaseObject(overrides: Partial<CanvasObject> & Pick<CanvasObject, 'type' | 'name'>): CanvasObject {
  return {
    id: uid('obj'),
    x: 100,
    y: 100,
    w: 160,
    h: 120,
    rotation: 0,
    radius: 0,
    opacity: 100,
    blendMode: 'normal',
    fill: { enabled: true, color: '#0D99FF', opacity: 100, type: 'solid', angle: 135 },
    stroke: { enabled: false, color: '#FFFFFF', width: 1, style: 'solid', align: 'inside' },
    effects: [],
    visible: true,
    locked: false,
    ...overrides,
  };
}

export function createLiquidGlassDemoObjects(): CanvasObject[] {
  return [
    makeBaseObject({
      id: 'frame-main',
      type: 'frame',
      name: 'Frame Principal',
      x: 60,
      y: 40,
      w: 840,
      h: 510,
      radius: 28,
      clipContent: true,
      fill: {
        enabled: true,
        color: '#111520',
        color2: '#241838',
        angle: 135,
        opacity: 100,
        gradient: true,
        type: 'linear',
        stops: [
          { c: '#0E121B', a: 1, p: 0 },
          { c: '#1D1833', a: 1, p: 58 },
          { c: '#0F2A33', a: 1, p: 100 },
        ],
      },
      stroke: { enabled: true, color: '#333A4C', width: 1, style: 'solid' },
    }),
    makeBaseObject({
      id: 'orb-violet',
      type: 'ellipse',
      name: 'Orbe Violeta',
      x: 140,
      y: 78,
      w: 290,
      h: 290,
      radius: 999,
      fill: {
        enabled: true,
        color: '#7C3AED',
        color2: '#EC4899',
        angle: 45,
        opacity: 90,
        gradient: true,
        type: 'linear',
      },
      effects: [{ id: 'fx-ov', type: 'layer-blur', enabled: true, amount: 26 }],
    }),
    makeBaseObject({
      id: 'orb-cyan',
      type: 'ellipse',
      name: 'Orbe Ciano',
      x: 500,
      y: 220,
      w: 270,
      h: 270,
      radius: 999,
      fill: {
        enabled: true,
        color: '#06B6D4',
        color2: '#10B981',
        angle: 135,
        opacity: 85,
        gradient: true,
        type: 'linear',
      },
      effects: [{ id: 'fx-oc', type: 'layer-blur', enabled: true, amount: 22 }],
    }),
    makeBaseObject({
      id: 'card-glass',
      type: 'rect',
      name: 'Card Vidro Liquid',
      x: 220,
      y: 155,
      w: 510,
      h: 275,
      radius: 28,
      fill: { enabled: true, color: '#FFFFFF', opacity: 8, type: 'solid' },
      stroke: { enabled: true, color: '#FFFFFF', width: 1, style: 'solid' },
      effects: [
        {
          id: 'fx-glass-main',
          type: 'glass',
          enabled: true,
          lightAngle: -45,
          lightDist: 70,
          gloss: 85,
          refraction: 82,
          depth: 22,
          dispersion: 52,
          frost: 8,
          aperture: 0,
          lens: 60,
          edge: 32,
          distortion: 8,
          wave: 35,
          sat: 145,
          bright: 110,
          rim: 2,
          glassOpacity: 14,
          warpMode: 'bezel',
          innerGlare: 14,
          tint: '#FFFFFF',
          tintAmount: 0,
        },
        { id: 'fx-noise-main', type: 'noise', enabled: true, intensity: 10, scale: 1 },
        {
          id: 'fx-shadow-main',
          type: 'drop-shadow',
          enabled: true,
          x: 0,
          y: 24,
          blur: 48,
          spread: -8,
          color: '#000000',
          opacity: 45,
        },
      ],
    }),
    makeBaseObject({
      id: 'txt-kicker',
      type: 'text',
      name: 'Subtítulo superior',
      x: 266,
      y: 196,
      w: 300,
      h: 22,
      text: 'DESIGN SYSTEM · UI3',
      fontSize: 12,
      fontWeight: '600',
      fill: { enabled: true, color: '#7DD3FC', opacity: 100, type: 'solid' },
      ts: {
        font: 'JetBrains Mono, monospace',
        size: 12,
        weight: 600,
        lh: 120,
        ls: 1.4,
        align: 'left',
        va: 'flex-start',
        auto: 'w',
      },
    }),
    makeBaseObject({
      id: 'txt-title',
      type: 'text',
      name: 'Título principal',
      x: 266,
      y: 228,
      w: 420,
      h: 46,
      text: 'Forma Studio · Vidro Líquido',
      fontSize: 28,
      fontWeight: '700',
      fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
      effects: [
        { id: 'fx-txt-sh', type: 'drop-shadow', enabled: true, x: 0, y: 2, blur: 10, spread: 0, color: '#000000', opacity: 35 },
      ],
      ts: {
        font: 'Plus Jakarta Sans, sans-serif',
        size: 28,
        weight: 700,
        lh: 120,
        ls: -0.4,
        align: 'left',
        va: 'flex-start',
        auto: 'h',
      },
    }),
    makeBaseObject({
      id: 'txt-sub',
      type: 'text',
      name: 'Descrição',
      x: 266,
      y: 280,
      w: 410,
      h: 58,
      opacity: 90,
      text: 'Clique duplo neste texto para editar diretamente no canvas como no Figma. Use Shift+A para Auto Layout e Alt para medir distâncias.',
      fontSize: 14,
      fontWeight: '400',
      fill: { enabled: true, color: '#E2E8F0', opacity: 100, type: 'solid' },
      ts: {
        font: 'Plus Jakarta Sans, sans-serif',
        size: 14,
        weight: 400,
        lh: 145,
        ls: 0,
        align: 'left',
        va: 'flex-start',
        auto: 'h',
      },
    }),
    makeBaseObject({
      id: 'btn-cta',
      type: 'rect',
      name: 'Botão Explorar',
      x: 266,
      y: 358,
      w: 162,
      h: 40,
      radius: 10,
      fill: { enabled: true, color: '#0D99FF', opacity: 100, type: 'solid' },
      effects: [
        { id: 'fx-btn', type: 'drop-shadow', enabled: true, x: 0, y: 10, blur: 20, spread: -4, color: '#0D99FF', opacity: 45 },
      ],
    }),
    makeBaseObject({
      id: 'btn-cta-label',
      type: 'text',
      name: 'Rótulo do Botão',
      x: 286,
      y: 369,
      w: 122,
      h: 20,
      text: 'Começar agora',
      fontSize: 13,
      fontWeight: '600',
      fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
      ts: {
        font: 'Plus Jakarta Sans, sans-serif',
        size: 13,
        weight: 600,
        lh: 120,
        ls: 0,
        align: 'center',
        va: 'center',
        auto: 'fixed',
      },
    }),
  ];
}

export function createTemplateObjects(templateId: string): CanvasObject[] {
  if (templateId === 'mobile-app') {
    return [
      makeBaseObject({
        type: 'frame',
        name: 'iPhone 16 Pro',
        x: 180,
        y: 30,
        w: 393,
        h: 720,
        radius: 40,
        clipContent: true,
        fill: { enabled: true, color: '#0F172A', color2: '#1E293B', angle: 160, opacity: 100, gradient: true, type: 'linear' },
        stroke: { enabled: true, color: '#334155', width: 2, style: 'solid' },
      }),
      makeBaseObject({
        type: 'text',
        name: 'Saudação',
        x: 208,
        y: 88,
        w: 320,
        h: 36,
        text: 'Olá, Criador',
        fontSize: 28,
        fontWeight: '700',
        fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
        ts: { font: 'Plus Jakarta Sans, sans-serif', size: 28, weight: 700, lh: 120, auto: 'h' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Card Resumo',
        x: 208,
        y: 148,
        w: 337,
        h: 160,
        radius: 20,
        fill: { enabled: true, color: '#0D99FF', color2: '#6366F1', angle: 135, opacity: 100, gradient: true, type: 'linear' },
      }),
      makeBaseObject({
        type: 'text',
        name: 'Saldo',
        x: 232,
        y: 180,
        w: 260,
        h: 44,
        text: 'R$ 12.480,00',
        fontSize: 30,
        fontWeight: '700',
        fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
        ts: { font: 'JetBrains Mono, monospace', size: 30, weight: 700, lh: 120, auto: 'w' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Ação 1',
        x: 208,
        y: 336,
        w: 160,
        h: 96,
        radius: 16,
        fill: { enabled: true, color: '#1E293B', opacity: 100, type: 'solid' },
        stroke: { enabled: true, color: '#334155', width: 1, style: 'solid' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Ação 2',
        x: 385,
        y: 336,
        w: 160,
        h: 96,
        radius: 16,
        fill: { enabled: true, color: '#1E293B', opacity: 100, type: 'solid' },
        stroke: { enabled: true, color: '#334155', width: 1, style: 'solid' },
      }),
    ];
  }

  if (templateId === 'landing-page') {
    return [
      makeBaseObject({
        type: 'frame',
        name: 'Landing Desktop 1280',
        x: 40,
        y: 30,
        w: 1040,
        h: 580,
        radius: 16,
        clipContent: true,
        fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
        stroke: { enabled: true, color: '#E2E8F0', width: 1, style: 'solid' },
      }),
      makeBaseObject({
        type: 'text',
        name: 'Marca',
        x: 96,
        y: 66,
        w: 160,
        h: 28,
        text: 'Forma.',
        fontSize: 22,
        fontWeight: '800',
        fill: { enabled: true, color: '#0F172A', opacity: 100, type: 'solid' },
        ts: { font: 'Plus Jakarta Sans, sans-serif', size: 22, weight: 800, auto: 'w' },
      }),
      makeBaseObject({
        type: 'text',
        name: 'Headline',
        x: 96,
        y: 176,
        w: 500,
        h: 120,
        text: 'Projete interfaces com precisão de estúdio.',
        fontSize: 48,
        fontWeight: '800',
        fill: { enabled: true, color: '#0F172A', opacity: 100, type: 'solid' },
        ts: { font: 'Plus Jakarta Sans, sans-serif', size: 48, weight: 800, lh: 112, ls: -1, auto: 'h' },
      }),
      makeBaseObject({
        type: 'text',
        name: 'Subheadline',
        x: 96,
        y: 312,
        w: 440,
        h: 56,
        text: 'Componentes, vetores paramétricos, tipografia avançada e vidro líquido em tempo real.',
        fontSize: 16,
        fontWeight: '400',
        fill: { enabled: true, color: '#475569', opacity: 100, type: 'solid' },
        ts: { font: 'DM Sans, sans-serif', size: 16, weight: 400, lh: 150, auto: 'h' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Botão CTA',
        x: 96,
        y: 396,
        w: 184,
        h: 48,
        radius: 10,
        fill: { enabled: true, color: '#0D99FF', opacity: 100, type: 'solid' },
      }),
      makeBaseObject({
        type: 'text',
        name: 'Texto CTA',
        x: 116,
        y: 410,
        w: 144,
        h: 22,
        text: 'Criar projeto',
        fontSize: 14,
        fontWeight: '600',
        fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
        ts: { align: 'center', va: 'center', size: 14, weight: 600, auto: 'fixed' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Preview Visual',
        x: 616,
        y: 120,
        w: 368,
        h: 368,
        radius: 28,
        fill: { enabled: true, color: '#0D99FF', color2: '#7C3AED', angle: 135, opacity: 100, gradient: true, type: 'linear' },
      }),
      makeBaseObject({
        type: 'star',
        name: 'Estrela Destaque',
        x: 710,
        y: 214,
        w: 180,
        h: 180,
        sides: 8,
        innerRatio: 52,
        fill: { enabled: true, color: '#FFFFFF', opacity: 85, type: 'solid' },
      }),
    ];
  }

  if (templateId === 'sticky-board') {
    return [
      makeBaseObject({
        type: 'section',
        name: 'Ideias & Fluxo',
        x: 80,
        y: 60,
        w: 760,
        h: 440,
        radius: 16,
        fill: { enabled: true, color: '#27272A', opacity: 100, type: 'solid' },
        stroke: { enabled: true, color: '#3F3F46', width: 1, style: 'solid' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Nota 1',
        x: 130,
        y: 130,
        w: 180,
        h: 180,
        radius: 8,
        fill: { enabled: true, color: '#FDE047', opacity: 100, type: 'solid' },
        effects: [createDefaultEffect('drop-shadow')],
      }),
      makeBaseObject({
        type: 'text',
        name: 'Texto Nota 1',
        x: 148,
        y: 158,
        w: 144,
        h: 100,
        text: 'Pesquisa com usuários e mapa de jornada',
        fontSize: 15,
        fontWeight: '600',
        fill: { enabled: true, color: '#18181B', opacity: 100, type: 'solid' },
        ts: { size: 15, weight: 600, lh: 140, auto: 'h' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Nota 2',
        x: 360,
        y: 130,
        w: 180,
        h: 180,
        radius: 8,
        fill: { enabled: true, color: '#67E8F9', opacity: 100, type: 'solid' },
        effects: [createDefaultEffect('drop-shadow')],
      }),
      makeBaseObject({
        type: 'text',
        name: 'Texto Nota 2',
        x: 378,
        y: 158,
        w: 144,
        h: 100,
        text: 'Definir paleta, tipografia e componentes',
        fontSize: 15,
        fontWeight: '600',
        fill: { enabled: true, color: '#083344', opacity: 100, type: 'solid' },
        ts: { size: 15, weight: 600, lh: 140, auto: 'h' },
      }),
      makeBaseObject({
        type: 'rect',
        name: 'Nota 3',
        x: 590,
        y: 130,
        w: 180,
        h: 180,
        radius: 8,
        fill: { enabled: true, color: '#F9A8D4', opacity: 100, type: 'solid' },
        effects: [createDefaultEffect('drop-shadow')],
      }),
      makeBaseObject({
        type: 'text',
        name: 'Texto Nota 3',
        x: 608,
        y: 158,
        w: 144,
        h: 100,
        text: 'Prototipar navegação e validar fluxo',
        fontSize: 15,
        fontWeight: '600',
        fill: { enabled: true, color: '#500724', opacity: 100, type: 'solid' },
        ts: { size: 15, weight: 600, lh: 140, auto: 'h' },
      }),
    ];
  }

  return createLiquidGlassDemoObjects();
}

export const DESIGN_TEMPLATES = [
  {
    id: 'liquid-glass',
    name: 'Liquid Glass UI3',
    category: 'Design System',
    description: 'Card em vidro líquido com refração, ruído e orbes em gradiente.',
  },
  {
    id: 'mobile-app',
    name: 'App Mobile Fintech',
    category: 'Mobile',
    description: 'Tela iPhone 16 Pro com card de saldo e atalhos rápidos.',
  },
  {
    id: 'landing-page',
    name: 'Landing Page Moderna',
    category: 'Web',
    description: 'Hero editorial limpo com tipografia de impacto e forma vetorial.',
  },
  {
    id: 'sticky-board',
    name: 'Quadro de Ideação',
    category: 'FigJam',
    description: 'Seção com notas adesivas para brainstorm e arquitetura.',
  },
];

export const BUILTIN_ASSETS: Array<{
  id: string;
  name: string;
  description: string;
  build: (x: number, y: number) => CanvasObject;
}> = [
  {
    id: 'glass-card',
    name: 'Card Vidro Líquido',
    description: 'Refração + ruído sutil + sombra',
    build: (x, y) =>
      makeBaseObject({
        type: 'rect',
        name: 'Card Vidro',
        x,
        y,
        w: 280,
        h: 168,
        radius: 24,
        fill: { enabled: true, color: '#FFFFFF', opacity: 8, type: 'solid' },
        stroke: { enabled: true, color: '#FFFFFF', width: 1, style: 'solid' },
        effects: [createDefaultEffect('glass'), createDefaultEffect('noise'), createDefaultEffect('drop-shadow')],
      }),
  },
  {
    id: 'btn-primary',
    name: 'Botão Primário',
    description: 'Azul UI3 com canto arredondado',
    build: (x, y) =>
      makeBaseObject({
        type: 'rect',
        name: 'Botão Primário',
        x,
        y,
        w: 168,
        h: 44,
        radius: 10,
        fill: { enabled: true, color: '#0D99FF', opacity: 100, type: 'solid' },
        effects: [createDefaultEffect('drop-shadow')],
      }),
  },
  {
    id: 'orb-glow',
    name: 'Orbe Gradiente Glow',
    description: 'Gradiente radial desfocado',
    build: (x, y) =>
      makeBaseObject({
        type: 'ellipse',
        name: 'Orbe Glow',
        x,
        y,
        w: 190,
        h: 190,
        radius: 999,
        fill: {
          enabled: true,
          color: '#EC4899',
          color2: '#7C3AED',
          angle: 45,
          opacity: 100,
          gradient: true,
          type: 'linear',
        },
        effects: [{ id: uid('fx'), type: 'layer-blur', enabled: true, amount: 22 }],
      }),
  },
  {
    id: 'star-badge',
    name: 'Selo Estrela 8 Pontas',
    description: 'Forma paramétrica editável',
    build: (x, y) =>
      makeBaseObject({
        type: 'star',
        name: 'Selo Estrela',
        x,
        y,
        w: 140,
        h: 140,
        sides: 8,
        innerRatio: 52,
        fill: {
          enabled: true,
          color: '#F59E0B',
          color2: '#EF4444',
          angle: 135,
          opacity: 100,
          gradient: true,
          type: 'linear',
        },
      }),
  },
  {
    id: 'sticky-note',
    name: 'Nota Adesiva',
    description: 'Cartão amarelo para anotações',
    build: (x, y) =>
      makeBaseObject({
        type: 'rect',
        name: 'Nota Adesiva',
        x,
        y,
        w: 180,
        h: 180,
        radius: 8,
        fill: { enabled: true, color: '#FDE047', opacity: 100, type: 'solid' },
        effects: [createDefaultEffect('drop-shadow')],
      }),
  },
  {
    id: 'donut-chart',
    name: 'Arco / Gráfico Rosca',
    description: 'Elipse com sweep e raio interno',
    build: (x, y) =>
      makeBaseObject({
        type: 'ellipse',
        name: 'Arco Rosca',
        x,
        y,
        w: 160,
        h: 160,
        arcStart: -90,
        arcSweep: 72,
        arcRatio: 58,
        fill: { enabled: true, color: '#10B981', opacity: 100, type: 'solid' },
      }),
  },
];

export function createNewProject(
  name = 'Projeto sem título',
  kind: 'design' | 'figjam' = 'design',
  templateId?: string
): ProjectItem {
  const pageId = uid('pg');
  const objects = templateId
    ? createTemplateObjects(templateId)
    : kind === 'figjam'
      ? createTemplateObjects('sticky-board')
      : createLiquidGlassDemoObjects();

  return {
    id: uid('proj'),
    name,
    kind,
    favorite: false,
    trashed: false,
    updatedAt: Date.now(),
    activePageId: pageId,
    pages: [{ id: pageId, name: 'Página 1', objects, guides: [] }],
  };
}

export function loadWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(WORKSPACE_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed?.projects?.length) return parsed;
    }
  } catch {
    // ignore storage errors
  }

  const demo = createNewProject('Liquid Glass UI', 'design', 'liquid-glass');
  const mobile = createNewProject('App Fintech Mobile', 'design', 'mobile-app');
  mobile.updatedAt = Date.now() - 1000 * 60 * 35;
  mobile.favorite = true;

  const board = createNewProject('Brainstorm de Produto', 'figjam', 'sticky-board');
  board.updatedAt = Date.now() - 1000 * 60 * 120;

  return {
    activeProjectId: demo.id,
    projects: [demo, mobile, board],
    savedComponents: [],
  };
}

export function saveWorkspace(ws: WorkspaceState): boolean {
  try {
    localStorage.setItem(WORKSPACE_STORE_KEY, JSON.stringify(ws));
    return true;
  } catch {
    return false;
  }
}

export function loadPrefs(): PlatformPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORE_KEY);
    if (raw) {
      return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<PlatformPrefs>) };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_PREFS };
}

export function savePrefs(prefs: PlatformPrefs): void {
  try {
    localStorage.setItem(PREFS_STORE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
