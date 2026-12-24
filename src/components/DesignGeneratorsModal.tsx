import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Contrast,
  Grid,
  Palette,
  RefreshCw,
  Shapes,
  Sparkles,
  Sun,
  Type,
  Waves,
  X,
  XCircle,
} from 'lucide-react';
import { contrastRatio } from '../utils/geometry';
import {
  buildBlobSvg,
  buildPatternSvg,
  buildShadeScale,
  buildStarburstSvg,
  buildTypeScale,
  buildWaveSvg,
  type PatternKind,
} from '../utils/generators';

export type GeneratorTab = 'wave' | 'blob' | 'pattern' | 'burst' | 'shades' | 'type' | 'contrast';

interface DesignGeneratorsModalProps {
  open: boolean;
  initialTab?: GeneratorTab;
  defaultAccent?: string;
  selectedColor?: string;
  hasSelection: boolean;
  onClose: () => void;
  onInsertSvgLayer: (name: string, dataUrl: string, w: number, h: number, color: string) => void;
  onInsertShadeScale: (baseHex: string, shades: Array<{ step: number; hex: string }>) => void;
  onInsertTypeScale: (steps: Array<{ label: string; size: number; weight: string; sample: string }>) => void;
  onApplyTextColor: (hex: string) => void;
}

const TABS: Array<{ id: GeneratorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'wave', label: 'Ondas', icon: Waves },
  { id: 'blob', label: 'Bolhas', icon: Shapes },
  { id: 'pattern', label: 'Padrões', icon: Grid },
  { id: 'burst', label: 'Raios', icon: Sun },
  { id: 'shades', label: 'Escala Cor', icon: Palette },
  { id: 'type', label: 'Tipografia', icon: Type },
  { id: 'contrast', label: 'Contraste', icon: Contrast },
];

const PATTERN_OPTIONS: Array<{ id: PatternKind; label: string }> = [
  { id: 'dots', label: 'Pontos' },
  { id: 'grid', label: 'Grade' },
  { id: 'stripes', label: 'Listras' },
  { id: 'waves', label: 'Ondas' },
  { id: 'hex', label: 'Hexágonos' },
  { id: 'checker', label: 'Xadrez' },
];

export const DesignGeneratorsModal: React.FC<DesignGeneratorsModalProps> = ({
  open,
  initialTab = 'wave',
  defaultAccent = '#0D99FF',
  selectedColor,
  hasSelection,
  onClose,
  onInsertSvgLayer,
  onInsertShadeScale,
  onInsertTypeScale,
  onApplyTextColor,
}) => {
  const [tab, setTab] = useState<GeneratorTab>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  // Wave
  const [waveColor, setWaveColor] = useState(defaultAccent);
  const [waveLayers, setWaveLayers] = useState(3);
  const [waveAmp, setWaveAmp] = useState(34);
  const [waveFreq, setWaveFreq] = useState(2);
  const [waveFlip, setWaveFlip] = useState(false);

  // Blob
  const [blobColor, setBlobColor] = useState('#7C3AED');
  const [blobColor2, setBlobColor2] = useState(defaultAccent);
  const [blobGradient, setBlobGradient] = useState(true);
  const [blobSeed, setBlobSeed] = useState(42);
  const [blobPoints, setBlobPoints] = useState(7);
  const [blobOrganic, setBlobOrganic] = useState(34);

  // Pattern
  const [patternKind, setPatternKind] = useState<PatternKind>('dots');
  const [patternColor, setPatternColor] = useState(defaultAccent);
  const [patternBg, setPatternBg] = useState('#141720');
  const [patternBgEnabled, setPatternBgEnabled] = useState(false);
  const [patternSpacing, setPatternSpacing] = useState(26);
  const [patternStroke, setPatternStroke] = useState(1.5);
  const [patternOpacity, setPatternOpacity] = useState(80);

  // Starburst / Radar
  const [burstMode, setBurstMode] = useState<'rays' | 'radar' | 'burst'>('rays');
  const [burstColor, setBurstColor] = useState('#F59E0B');
  const [burstCount, setBurstCount] = useState(14);
  const [burstInner, setBurstInner] = useState(42);

  // Shade Scale
  const [shadeBase, setShadeBase] = useState(selectedColor || defaultAccent);

  // Type Scale
  const [typeBase, setTypeBase] = useState(16);
  const [typeRatio, setTypeRatio] = useState(1.25);

  // Contrast Checker
  const [fgHex, setFgHex] = useState(selectedColor || '#FFFFFF');
  const [bgHex, setBgHex] = useState('#181B24');

  const wavePreview = useMemo(
    () => buildWaveSvg({ color: waveColor, layers: waveLayers, amplitude: waveAmp, frequency: waveFreq, flip: waveFlip }),
    [waveColor, waveLayers, waveAmp, waveFreq, waveFlip]
  );

  const blobPreview = useMemo(
    () =>
      buildBlobSvg({
        color: blobColor,
        color2: blobGradient ? blobColor2 : undefined,
        seed: blobSeed,
        points: blobPoints,
        organic: blobOrganic / 100,
      }),
    [blobColor, blobColor2, blobGradient, blobSeed, blobPoints, blobOrganic]
  );

  const patternPreview = useMemo(
    () =>
      buildPatternSvg({
        kind: patternKind,
        color: patternColor,
        bg: patternBgEnabled ? patternBg : undefined,
        spacing: patternSpacing,
        strokeWidth: patternStroke,
        opacity: patternOpacity,
      }),
    [patternKind, patternColor, patternBg, patternBgEnabled, patternSpacing, patternStroke, patternOpacity]
  );

  const burstPreview = useMemo(
    () => buildStarburstSvg({ mode: burstMode, color: burstColor, count: burstCount, innerRatio: burstInner / 100 }),
    [burstMode, burstColor, burstCount, burstInner]
  );

  const shades = useMemo(() => buildShadeScale(shadeBase), [shadeBase]);
  const typeSteps = useMemo(() => buildTypeScale(typeBase, typeRatio), [typeBase, typeRatio]);
  const ratio = useMemo(() => contrastRatio(fgHex, bgHex), [fgHex, bgHex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1050] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="generators-title"
    >
      <div
        className="studio-popover w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white" style={{ backgroundColor: 'var(--accent)' }}>
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 id="generators-title" className="text-[14px] font-semibold">
                Estúdio de Ferramentas e Geradores
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Vetores SVG, escalas de cor, tipografia modular e verificação WCAG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar geradores"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex items-center gap-1 overflow-x-auto shrink-0">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`h-7 px-2.5 rounded-md text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'wave' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="h-52 rounded-xl border border-[var(--border)] bg-[var(--bg-panel-alt)] overflow-hidden flex items-end p-2">
                <img src={wavePreview.dataUrl} alt="Prévia da onda SVG" className="w-full h-full object-fill rounded-lg" />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-[var(--text-sec)]">Cor</span>
                  <input type="color" value={waveColor} onChange={(e) => setWaveColor(e.target.value)} className="w-8 h-7 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                </div>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Camadas</span><span className="font-mono-num">{waveLayers}</span></span>
                  <input type="range" min={1} max={4} step={1} value={waveLayers} onChange={(e) => setWaveLayers(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Amplitude</span><span className="font-mono-num">{waveAmp}px</span></span>
                  <input type="range" min={10} max={80} value={waveAmp} onChange={(e) => setWaveAmp(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Frequência</span><span className="font-mono-num">{waveFreq}</span></span>
                  <input type="range" min={1} max={6} step={1} value={waveFreq} onChange={(e) => setWaveFreq(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="flex items-center justify-between text-[11px] text-[var(--text-sec)] cursor-pointer">
                  <span>Inverter verticalmente</span>
                  <input type="checkbox" checked={waveFlip} onChange={(e) => setWaveFlip(e.target.checked)} className="accent-[var(--accent)]" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvgLayer('Onda SVG', wavePreview.dataUrl, 640, 180, waveColor);
                    onClose();
                  }}
                  className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Inserir onda no canvas
                </button>
              </div>
            </div>
          )}

          {tab === 'blob' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="h-52 rounded-xl border border-[var(--border)] bg-[var(--bg-panel-alt)] flex items-center justify-center p-3">
                <img src={blobPreview.dataUrl} alt="Prévia da bolha SVG" className="w-44 h-44 object-contain" />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input type="color" value={blobColor} onChange={(e) => setBlobColor(e.target.value)} className="w-8 h-7 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                    {blobGradient && (
                      <input type="color" value={blobColor2} onChange={(e) => setBlobColor2(e.target.value)} className="w-8 h-7 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBlobGradient((v) => !v)}
                      className={`h-7 px-2 rounded text-[10.5px] font-medium ${blobGradient ? 'bg-[var(--accent-soft)] text-[var(--text)] border border-[var(--accent)]/50' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'}`}
                    >
                      Gradiente
                    </button>
                    <button
                      type="button"
                      onClick={() => setBlobSeed((s) => s + Math.floor(Math.random() * 97 + 1))}
                      className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10.5px] flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Sortear
                    </button>
                  </div>
                </div>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Pontos</span><span className="font-mono-num">{blobPoints}</span></span>
                  <input type="range" min={4} max={14} value={blobPoints} onChange={(e) => setBlobPoints(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Organicidade</span><span className="font-mono-num">{blobOrganic}%</span></span>
                  <input type="range" min={8} max={52} value={blobOrganic} onChange={(e) => setBlobOrganic(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvgLayer('Bolha SVG', blobPreview.dataUrl, 240, 240, blobColor);
                    onClose();
                  }}
                  className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Inserir bolha no canvas
                </button>
              </div>
            </div>
          )}

          {tab === 'pattern' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="h-52 rounded-xl border border-[var(--border)] bg-[var(--bg-panel-alt)] overflow-hidden">
                <img src={patternPreview.dataUrl} alt="Prévia do padrão SVG" className="w-full h-full object-cover" />
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1">
                  {PATTERN_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPatternKind(opt.id)}
                      className={`h-7 rounded text-[11px] font-medium ${patternKind === opt.id ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:bg-[var(--bg-hover)]'}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-sec)]">
                    <input type="color" value={patternColor} onChange={(e) => setPatternColor(e.target.value)} className="w-7 h-6 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                    <span>Traço</span>
                  </label>
                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-sec)]">
                    <input type="checkbox" checked={patternBgEnabled} onChange={(e) => setPatternBgEnabled(e.target.checked)} className="accent-[var(--accent)]" />
                    <span>Fundo</span>
                    {patternBgEnabled && (
                      <input type="color" value={patternBg} onChange={(e) => setPatternBg(e.target.value)} className="w-7 h-6 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                    )}
                  </label>
                </div>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Espaçamento</span><span className="font-mono-num">{patternSpacing}px</span></span>
                  <input type="range" min={12} max={64} value={patternSpacing} onChange={(e) => setPatternSpacing(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                    <span className="flex justify-between"><span>Espess.</span><span className="font-mono-num">{patternStroke.toFixed(1)}</span></span>
                    <input type="range" min={0.5} max={5} step={0.5} value={patternStroke} onChange={(e) => setPatternStroke(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                  </label>
                  <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                    <span className="flex justify-between"><span>Opac.</span><span className="font-mono-num">{patternOpacity}%</span></span>
                    <input type="range" min={15} max={100} value={patternOpacity} onChange={(e) => setPatternOpacity(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvgLayer(`Padrão ${patternKind}`, patternPreview.dataUrl, 360, 240, patternColor);
                    onClose();
                  }}
                  className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Inserir padrão no canvas
                </button>
              </div>
            </div>
          )}

          {tab === 'burst' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div className="h-52 rounded-xl border border-[var(--border)] bg-[var(--bg-panel-alt)] flex items-center justify-center p-3">
                <img src={burstPreview.dataUrl} alt="Prévia radial SVG" className="w-44 h-44 object-contain" />
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1">
                  {([
                    ['rays', 'Raios'],
                    ['radar', 'Radar'],
                    ['burst', 'Selo'],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setBurstMode(id)}
                      className={`h-7 rounded text-[11px] font-medium ${burstMode === id ? 'bg-[var(--accent)] text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:bg-[var(--bg-hover)]'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[var(--text-sec)]">Cor</span>
                  <input type="color" value={burstColor} onChange={(e) => setBurstColor(e.target.value)} className="w-8 h-7 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                </div>
                <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>{burstMode === 'radar' ? 'Anéis' : 'Pontas / Raios'}</span><span className="font-mono-num">{burstCount}</span></span>
                  <input type="range" min={6} max={32} value={burstCount} onChange={(e) => setBurstCount(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                {burstMode === 'burst' && (
                  <label className="block space-y-1 text-[11px] text-[var(--text-sec)]">
                    <span className="flex justify-between"><span>Raio interno</span><span className="font-mono-num">{burstInner}%</span></span>
                    <input type="range" min={15} max={82} value={burstInner} onChange={(e) => setBurstInner(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onInsertSvgLayer(`Forma ${burstMode}`, burstPreview.dataUrl, 240, 240, burstColor);
                    onClose();
                  }}
                  className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Inserir gráfico no canvas
                </button>
              </div>
            </div>
          )}

          {tab === 'shades' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input type="color" value={shadeBase} onChange={(e) => setShadeBase(e.target.value)} className="w-9 h-8 rounded bg-transparent border border-[var(--border)] cursor-pointer" />
                  <input type="text" value={shadeBase} onChange={(e) => setShadeBase(e.target.value)} className="studio-input h-8 w-28 font-mono-num uppercase" />
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">10 tons prontos (50 → 900)</span>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                {shades.map((s) => (
                  <div key={s.step} className="space-y-1 text-center">
                    <div className="h-16 rounded-lg border border-black/15" style={{ backgroundColor: s.hex }} />
                    <div className="text-[10px] font-semibold font-mono-num">{s.step}</div>
                    <div className="text-[9px] text-[var(--text-muted)] font-mono-num">{s.hex}</div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onInsertShadeScale(shadeBase, shades);
                  onClose();
                }}
                className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Inserir paleta editável no canvas
              </button>
            </div>
          )}

          {tab === 'type' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <label className="space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span className="flex justify-between"><span>Base</span><span className="font-mono-num">{typeBase}px</span></span>
                  <input type="range" min={12} max={22} value={typeBase} onChange={(e) => setTypeBase(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="space-y-1 text-[11px] text-[var(--text-sec)]">
                  <span>Proporção modular</span>
                  <select value={typeRatio} onChange={(e) => setTypeRatio(Number(e.target.value))} className="studio-input h-8">
                    <option value={1.125}>1.125 — Major Second</option>
                    <option value={1.2}>1.200 — Minor Third</option>
                    <option value={1.25}>1.250 — Major Third</option>
                    <option value={1.333}>1.333 — Perfect Fourth</option>
                    <option value={1.5}>1.500 — Perfect Fifth</option>
                  </select>
                </label>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-panel-alt)] p-4 space-y-2.5">
                {typeSteps.map((s) => (
                  <div key={s.label} className="flex items-baseline justify-between gap-4 border-b border-[var(--border-subtle)] last:border-b-0 pb-1.5 last:pb-0">
                    <span className="text-[10.5px] font-mono-num text-[var(--text-muted)] w-24 shrink-0">
                      {s.label} · {s.size}px
                    </span>
                    <span className="truncate flex-1" style={{ fontSize: `${Math.min(34, s.size)}px`, fontWeight: Number(s.weight) }}>
                      {s.sample}
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onInsertTypeScale(typeSteps);
                  onClose();
                }}
                className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Inserir escala tipográfica no canvas
              </button>
            </div>
          )}

          {tab === 'contrast' && (
            <div className="space-y-4">
              <div
                className="rounded-xl border border-[var(--border)] p-6 text-center space-y-1.5"
                style={{ backgroundColor: bgHex, color: fgHex }}
              >
                <div className="text-[22px] font-bold">Prévia de Contraste Aa</div>
                <div className="text-[13px]">Verifique se a leitura está acessível em telas e textos pequenos.</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <label className="flex items-center gap-2 bg-[var(--bg-panel-alt)] border border-[var(--border)] rounded-lg px-3 py-2">
                  <input type="color" value={fgHex} onChange={(e) => setFgHex(e.target.value)} className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] text-[var(--text-muted)]">Texto</div>
                    <input type="text" value={fgHex} onChange={(e) => setFgHex(e.target.value)} className="w-full bg-transparent text-[12px] font-mono-num uppercase outline-none" />
                  </div>
                </label>

                <label className="flex items-center gap-2 bg-[var(--bg-panel-alt)] border border-[var(--border)] rounded-lg px-3 py-2">
                  <input type="color" value={bgHex} onChange={(e) => setBgHex(e.target.value)} className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] text-[var(--text-muted)]">Fundo</div>
                    <input type="text" value={bgHex} onChange={(e) => setBgHex(e.target.value)} className="w-full bg-transparent text-[12px] font-mono-num uppercase outline-none" />
                  </div>
                </label>

                <div className="bg-[var(--bg-panel-alt)] border border-[var(--border)] rounded-lg px-3 py-2 text-center">
                  <div className="text-[10px] text-[var(--text-muted)]">Razão WCAG</div>
                  <div className="text-[20px] font-bold font-mono-num">{ratio.toFixed(2)}:1</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'AA Normal', ok: ratio >= 4.5, min: '4.5:1' },
                  { label: 'AA Grande', ok: ratio >= 3, min: '3.0:1' },
                  { label: 'AAA Excel.', ok: ratio >= 7, min: '7.0:1' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border px-3 py-2 flex items-center justify-between text-[11px] ${
                      item.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' : 'border-red-500/35 bg-red-500/10 text-red-400'
                    }`}
                  >
                    <span className="font-medium">{item.label}</span>
                    {item.ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  </div>
                ))}
              </div>

              {hasSelection && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyTextColor(fgHex);
                    onClose();
                  }}
                  className="w-full h-8 rounded-lg text-white text-[12px] font-semibold"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  Aplicar cor na camada selecionada
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
