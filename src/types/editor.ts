export type ObjectType =
  | 'frame'
  | 'section'
  | 'rect'
  | 'ellipse'
  | 'polygon'
  | 'star'
  | 'line'
  | 'arrow'
  | 'text'
  | 'path'
  | 'vector'
  | 'comment'
  | 'slice';

export type ToolType =
  | 'select'
  | 'scale'
  | 'frame'
  | 'section'
  | 'slice'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'polygon'
  | 'star'
  | 'image'
  | 'note'
  | 'pen'
  | 'pencil'
  | 'text'
  | 'comment'
  | 'measure'
  | 'brush'
  | 'eraser'
  | 'eyedropper'
  | 'zoom'
  | 'hand';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type FillType = 'solid' | 'linear' | 'radial' | 'angular' | 'diamond';

export interface GradientStop {
  c: string;
  a: number;
  p: number;
}

export interface FillStyle {
  enabled: boolean;
  color: string;
  color2?: string;
  opacity: number;
  gradient?: boolean;
  type?: FillType;
  angle?: number;
  stops?: GradientStop[];
}

export interface StrokeStyle {
  enabled: boolean;
  color: string;
  width: number;
  style: 'solid' | 'dashed' | 'dotted';
  align?: 'inside' | 'center' | 'outside';
  cap?: 'butt' | 'round' | 'square';
  join?: 'miter' | 'round' | 'bevel';
}

export type EffectType =
  | 'drop-shadow'
  | 'inner-shadow'
  | 'glow'
  | 'outline-glow'
  | 'long-shadow'
  | 'layer-blur'
  | 'background-blur'
  | 'progressive-blur'
  | 'noise'
  | 'grain'
  | 'texture'
  | 'halftone'
  | 'benday'
  | 'duotone'
  | 'glitch'
  | 'rgb-split'
  | 'vignette'
  | 'color-overlay'
  | 'bevel'
  | 'emboss'
  | 'chrome'
  | 'prism-border'
  | 'spotlight'
  | 'neon-grid'
  | 'sepia-film'
  | 'reflection'
  | 'glass'
  | 'shader';

export type TexturePattern = 'dots' | 'lines' | 'grid' | 'halftone' | 'cross' | 'waves' | 'checker';
export type ShaderPalette = 'aurora' | 'sunset' | 'cyber' | 'ocean' | 'neon' | 'holo';
export type ExportFormat = 'png' | 'jpg' | 'webp' | 'svg' | 'pdf' | 'css';

export interface ExportSetting {
  id: string;
  scale: number;
  suffix: string;
  format: ExportFormat;
  transparent?: boolean;
  includeBounds?: boolean;
}

export type GlassWarpMode =
  | 'bezel'
  | 'convex'
  | 'concave'
  | 'wave'
  | 'ripple'
  | 'prism'
  | 'cylinder'
  | 'liquid';

export interface EffectItem {
  id: string;
  type: EffectType;
  enabled: boolean;
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  color?: string;
  color2?: string;
  opacity?: number;
  amount?: number;
  intensity?: number;
  scale?: number;
  angle?: number;
  length?: number;
  offsetX?: number;
  offsetY?: number;
  dotSize?: number;
  scanlines?: boolean;
  blendMode?: BlendMode;
  pattern?: TexturePattern;
  palette?: ShaderPalette;
  speed?: number;
  lightAngle?: number;
  lightDist?: number;
  gloss?: number;
  refraction?: number;
  depth?: number;
  dispersion?: number;
  dispersionAngle?: number;
  frost?: number;
  aperture?: number;
  lens?: number;
  edge?: number;
  distortion?: number;
  wave?: number;
  warpMode?: GlassWarpMode;
  warpX?: number;
  warpY?: number;
  warpSeed?: number;
  ribbed?: boolean;
  sat?: number;
  bright?: number;
  contrast?: number;
  hue?: number;
  progressive?: boolean;
  specular?: number;
  specularSharpness?: number;
  glassOpacity?: number;
  bodyColor?: string;
  rim?: number;
  rimColor?: string;
  iridescence?: number;
  caustics?: number;
  innerGlare?: number;
  glassGrain?: number;
  tint?: string;
  tintAmount?: number;
  tintBlend?: BlendMode;
  thickness?: number;
}

export interface TextSettings {
  font?: string;
  size?: number;
  weight?: string | number;
  italic?: boolean;
  lh?: number;
  ls?: number;
  paragraphSpacing?: number;
  paragraphIndent?: number;
  align?: 'left' | 'center' | 'right' | 'justify';
  va?: 'flex-start' | 'center' | 'flex-end';
  deco?: 'none' | 'underline' | 'line-through';
  tc?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  auto?: 'w' | 'h' | 'fixed';
  truncate?: boolean;
  list?: 'none' | 'disc' | 'decimal';
  strokeWidth?: number;
  strokeColor?: string;
  textShadow?: { x: number; y: number; blur: number; color: string; opacity: number };
  tabularNums?: boolean;
  smallCaps?: boolean;
  ligatures?: boolean;
}

export interface ImageAdjustments {
  brightness?: number;
  contrast?: number;
  saturate?: number;
  hueRotate?: number;
  grayscale?: number;
  sepia?: number;
  invert?: number;
  blur?: number;
  glow?: number;
  longShadow?: number;
  reflect?: number;
  vignette?: number;
  skew?: number;
}

export interface VectorNode {
  x: number;
  y: number;
  hx: number;
  hy: number;
}

export interface AutoLayoutConfig {
  enabled: boolean;
  direction: 'row' | 'column';
  gap: number;
  paddingX: number;
  paddingY: number;
  align: 'start' | 'center' | 'end';
  justify: 'start' | 'center' | 'end' | 'between';
  wrap?: boolean;
}

export interface LayoutGridConfig {
  enabled: boolean;
  type: 'columns' | 'rows' | 'grid';
  count: number;
  gap: number;
  margin: number;
  color: string;
  opacity: number;
}

export interface PrototypeLink {
  trigger: 'click' | 'hover';
  targetPageId: string;
  transition: 'instant' | 'dissolve' | 'slide';
}

export interface CanvasObject {
  id: string;
  type: ObjectType;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  skewX?: number;
  skewY?: number;
  radius: number;
  corners?: [number, number, number, number];
  cornerSmoothing?: number;
  opacity: number;
  blendMode: BlendMode;
  fill: FillStyle;
  stroke: StrokeStyle;
  effects: EffectItem[];
  visible: boolean;
  locked: boolean;
  lockRatio?: boolean;
  pin?: boolean;
  flipX?: boolean;
  flipY?: boolean;
  rotateX?: number;
  rotateY?: number;
  perspective?: number;
  cssCursor?: string;
  outline?: { enabled: boolean; width: number; offset: number; color: string; style: 'solid' | 'dashed' | 'dotted' };
  iconName?: string;
  iconColor?: string;
  iconStrokeWidth?: number;
  iconFilled?: boolean;
  groupId?: string;
  isMask?: boolean;
  maskId?: string;
  clip?: string | null;
  shape?: string | null;
  shapePreset?: string;
  parts?: CanvasObject[];
  sides?: number;
  innerRatio?: number;
  arcStart?: number;
  arcSweep?: number;
  arcRatio?: number;
  text?: string;
  html?: string;
  htmlText?: string;
  fontSize?: number;
  fontWeight?: string;
  ts?: TextSettings;
  points?: Array<{ x: number; y: number }>;
  nodes?: VectorNode[];
  closed?: boolean;
  src?: string;
  fit?: 'cover' | 'contain';
  crop?: { x: number; y: number; w: number; h: number };
  adj?: ImageAdjustments;
  autoLayout?: AutoLayoutConfig;
  layoutGrid?: LayoutGridConfig;
  prototype?: PrototypeLink;
  clipContent?: boolean;
  /** Explicit frame parent ID: string = inside frame, null = explicitly outside, undefined = implicit center-in-frame. */
  parentId?: string | null;
  isComponent?: boolean;
  exports?: ExportSetting[];
  originalSrc?: string;
  cut?: { l: number; t: number; w: number; h: number };
  comp?: string;
  inst?: string;
  styleId?: string;
}

export interface CanvasGuide {
  id: string;
  orientation: 'h' | 'v';
  position: number;
}

export interface EditorPage {
  id: string;
  name: string;
  bg?: string;
  objects: CanvasObject[];
  guides?: CanvasGuide[];
}

export interface SavedComponent {
  id: string;
  name: string;
  category: string;
  description: string;
  object: CanvasObject;
}

export interface ProjectItem {
  id: string;
  name: string;
  kind: 'design' | 'figjam';
  favorite: boolean;
  pinned?: boolean;
  pinnedAt?: number;
  trashed: boolean;
  folder?: string;
  updatedAt: number;
  activePageId: string;
  pages: EditorPage[];
}

export interface WorkspaceState {
  activeProjectId: string | null;
  projects: ProjectItem[];
  savedComponents?: SavedComponent[];
}

export type ThemeMode =
  | 'dark'
  | 'graphite'
  | 'oled'
  | 'midnight'
  | 'slate'
  | 'nord'
  | 'espresso'
  | 'light'
  | 'system';
export type GridStyle = 'dots' | 'lines' | 'none';
export type WheelMode = 'pan' | 'zoom';
export type MiddleButtonMode = 'pan' | 'fit' | 'reset';
export type MouseSideButtonsMode = 'undo-redo' | 'home-editor' | 'pages' | 'off';
export type DoubleClickCanvasMode = 'text' | 'fit' | 'none';
export type DragQualityMode = 'ultra-fast' | 'balanced' | 'full';
export type UiBorderStyle = 'rounded' | 'standard';
export type UiLayoutStyle = 'floating' | 'docked';

export interface PlatformPrefs {
  theme: ThemeMode;
  uiBorderStyle?: UiBorderStyle;
  uiLayoutStyle?: UiLayoutStyle;
  accent: string;
  canvasBg: string;
  uiScale: number;
  startView: 'home' | 'editor';
  gridStyle: GridStyle;
  showRulers: boolean;
  snapEnabled: boolean;
  snapThreshold: number;
  autoSave: boolean;
  showSmartDistances: boolean;
  highQualityGlassWhileDragging: boolean;
  dragQuality?: DragQualityMode;
  viewportCulling?: boolean;
  defaultFont: string;
  homeDisplayName?: string;
  homeViewMode?: 'grid' | 'list';
  homeSortBy?: 'updated' | 'name' | 'layers';
  homeShowTemplates?: boolean;
  wheelMode?: WheelMode;
  invertWheel?: boolean;
  middleButtonMode?: MiddleButtonMode;
  mouseSideButtons?: MouseSideButtonsMode;
  doubleClickCanvas?: DoubleClickCanvasMode;
  keyboardGlobalShortcuts?: boolean;
  reducedMotion?: boolean;
}

export type HomeFilter = 'recent' | 'drafts' | 'projects' | 'favorites' | 'templates' | 'trash';
export type LeftTab = 'file' | 'assets' | 'icons' | 'palettes' | 'tools';
export type RightTab = 'design' | 'prototype' | 'inspect';
