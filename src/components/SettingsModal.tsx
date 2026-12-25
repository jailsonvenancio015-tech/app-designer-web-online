import React, { useEffect, useState } from 'react';
import {
  Download,
  FolderArchive,
  Gauge,
  Keyboard,
  MousePointer2,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  DoubleClickCanvasMode,
  DragQualityMode,
  GridStyle,
  MiddleButtonMode,
  MouseSideButtonsMode,
  PlatformPrefs,
  ThemeMode,
  UiBorderStyle,
  UiLayoutStyle,
  WheelMode,
} from '../types/editor';
import { DEFAULT_PREFS, FONT_OPTIONS } from '../utils/store';

interface SettingsModalProps {
  open: boolean;
  prefs: PlatformPrefs;
  onChange: (next: PlatformPrefs) => void;
  onClose: () => void;
  onDownloadOfflineApp: () => void;
  onDownloadFullSourceZip: () => void;
  sourceFileCount: number;
  projectCount: number;
  onExportBackup: () => void;
  onImportBackup: () => void;
}

type SettingsTab = 'appearance' | 'canvas' | 'input' | 'shortcuts' | 'offline';

const ACCENT_PRESETS = [
  { hex: '#0D99FF', name: 'Azul UI3' },
  { hex: '#8B5CF6', name: 'Violeta' },
  { hex: '#10B981', name: 'Esmeralda' },
  { hex: '#F43F5E', name: 'Coral' },
  { hex: '#F59E0B', name: 'Âmbar' },
  { hex: '#06B6D4', name: 'Ciano' },
  { hex: '#E4E4E7', name: 'Prata' },
];

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  desc: string;
  bg: string;
  panel: string;
  border: string;
  dot: string;
}> = [
  { id: 'dark', label: 'Escuro Cinza', desc: 'Carvão neutro', bg: '#141414', panel: '#1f1f1f', border: '#383838', dot: '#f3f3f3' },
  { id: 'graphite', label: 'Grafite', desc: 'Escuro intenso', bg: '#0f0f10', panel: '#18181a', border: '#323238', dot: '#e4e4e7' },
  { id: 'oled', label: 'OLED Preto', desc: 'Contraste máximo', bg: '#000000', panel: '#0d0d0d', border: '#2a2a2a', dot: '#ffffff' },
  { id: 'slate', label: 'Ardósia', desc: 'Cinza frio', bg: '#181c20', panel: '#22272e', border: '#3d444d', dot: '#edf2f7' },
  { id: 'nord', label: 'Nord', desc: 'Fosco suave', bg: '#212630', panel: '#2a303c', border: '#4c566a', dot: '#eceff4' },
  { id: 'midnight', label: 'Meia-noite', desc: 'Azul profundo', bg: '#0c101a', panel: '#131a29', border: '#2a3954', dot: '#eef2fa' },
  { id: 'espresso', label: 'Café', desc: 'Cinza quente', bg: '#191614', panel: '#241f1c', border: '#453c36', dot: '#f5efe9' },
  { id: 'light', label: 'Claro', desc: 'Luminoso limpo', bg: '#e9e9f2', panel: '#ffffff', border: '#dcdcea', dot: '#141322' },
  { id: 'system', label: 'Sistema', desc: 'Segue o SO', bg: 'linear-gradient(135deg,#141414 50%,#e9e9f2 50%)', panel: '#2a2a2a', border: '#555555', dot: '#0d99ff' },
];

const SHORTCUT_LIST: Array<{ keys: string; desc: string; group: string }> = [
  { group: 'Geral', keys: 'Ctrl + K / Ctrl + /', desc: 'Abrir busca de ações rápidas' },
  { group: 'Geral', keys: 'Ctrl + ,', desc: 'Abrir Configurações' },
  { group: 'Geral', keys: 'Ctrl + Shift + H', desc: 'Alternar Início ↔ Editor' },
  { group: 'Geral', keys: '?', desc: 'Mostrar todos os atalhos' },
  { group: 'Geral', keys: 'Shift + \\', desc: 'Ocultar / exibir painéis (Modo Foco)' },
  { group: 'Geral', keys: 'Esc', desc: 'Fechar menu, modal ou cancelar ferramenta' },
  { group: 'Mouse', keys: 'Botão do Meio (arrastar)', desc: 'Mover câmera (Pan) em qualquer área' },
  { group: 'Mouse', keys: 'Botão do Meio (duplo clique)', desc: 'Ajustar projeto à tela' },
  { group: 'Mouse', keys: 'Botões Laterais (3 / 4)', desc: 'Desfazer/Refazer, Início/Editor ou Páginas' },
  { group: 'Mouse', keys: 'Ctrl + Roda / Alt + Roda', desc: 'Zoom suave no cursor' },
  { group: 'Mouse', keys: 'Shift + Roda', desc: 'Rolar canvas horizontalmente' },
  { group: 'Mouse', keys: 'Duplo clique no vazio', desc: 'Inserir texto editável / Ajustar tela' },
  { group: 'Edição', keys: 'Ctrl + Z / Ctrl + Y', desc: 'Desfazer / Refazer' },
  { group: 'Edição', keys: 'Ctrl + C / V / D', desc: 'Copiar / Colar / Duplicar' },
  { group: 'Edição', keys: 'Ctrl + G / Shift + A', desc: 'Agrupar / Auto Layout' },
  { group: 'Edição', keys: 'Alt + 1..5', desc: 'Alternar abas do painel esquerdo' },
  { group: 'Edição', keys: 'Ctrl + 1..9', desc: 'Alternar páginas rapidamente' },
  { group: 'Início', keys: '/ e N', desc: 'Buscar arquivos e criar novo design' },
];

const NAV_TABS: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'appearance', label: 'Aparência', icon: Palette },
  { id: 'canvas', label: 'Canvas & Fluidez', icon: Gauge },
  { id: 'input', label: 'Mouse & Teclado', icon: MousePointer2 },
  { id: 'shortcuts', label: 'Atalhos', icon: Keyboard },
  { id: 'offline', label: 'Offline & Dados', icon: FolderArchive },
];

function ToggleRow({
  title,
  desc,
  checked,
  onChange,
}: {
  title: string;
  desc?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 hover:bg-[var(--bg-input)] px-3.5 py-2.5 text-left transition-colors"
    >
      <div className="min-w-0">
        <div className="text-[12px] font-medium text-[var(--text)]">{title}</div>
        {desc && <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5">{desc}</div>}
      </div>
      <span
        className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
          checked ? 'justify-end' : 'bg-[var(--border)] justify-start'
        }`}
        style={checked ? { backgroundColor: 'var(--accent)' } : undefined}
      >
        <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  );
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  prefs,
  onChange,
  onClose,
  onDownloadOfflineApp,
  onDownloadFullSourceZip,
  sourceFileCount,
  projectCount,
  onExportBackup,
  onImportBackup,
}) => {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [shortcutQuery, setShortcutQuery] = useState('');
  const [lastInput, setLastInput] = useState<string>('Mova, clique ou pressione uma tecla para testar');

  // Live input tester only while Settings > Mouse & Teclado tab is open
  useEffect(() => {
    if (!open || tab !== 'input') return;
    const onKey = (e: KeyboardEvent) => {
      const mods = [
        e.ctrlKey ? 'Ctrl' : '',
        e.metaKey ? 'Cmd' : '',
        e.shiftKey ? 'Shift' : '',
        e.altKey ? 'Alt' : '',
      ].filter(Boolean);
      const key = e.key === ' ' ? 'Espaço' : e.key;
      setLastInput(`Teclado: ${[...mods, key].join(' + ')}`);
    };
    const onDown = (e: MouseEvent) => {
      const names: Record<number, string> = {
        0: 'Botão Esquerdo',
        1: 'Botão do Meio (Scroll)',
        2: 'Botão Direito',
        3: 'Botão Lateral Voltar (3)',
        4: 'Botão Lateral Avançar (4)',
      };
      setLastInput(`Mouse: ${names[e.button] || `Botão ${e.button}`}`);
    };
    const onWheel = (e: WheelEvent) => {
      setLastInput(`Roda: ${e.deltaY < 0 ? 'Cima' : 'Baixo'}${e.ctrlKey ? ' + Ctrl' : ''}${e.shiftKey ? ' + Shift' : ''}`);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('wheel', onWheel);
    };
  }, [open, tab]);

  if (!open) return null;

  const set = <K extends keyof PlatformPrefs>(key: K, value: PlatformPrefs[K]) => {
    onChange({ ...prefs, [key]: value });
  };

  const filteredShortcuts = SHORTCUT_LIST.filter((s) => {
    const q = shortcutQuery.trim().toLowerCase();
    if (!q) return true;
    return s.keys.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q) || s.group.toLowerCase().includes(q);
  });

  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="studio-popover w-full max-w-[820px] h-[min(640px,90dvh)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-panel)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 id="settings-title" className="text-[15px] font-semibold truncate">
                Configurações da plataforma
              </h2>
              <p className="text-[10.5px] text-[var(--text-muted)] truncate">
                Temas, fluidez do vidro líquido, mouse, teclado e cópia offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-column Body */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          {/* Sidebar */}
          <nav
            aria-label="Seções de configuração"
            className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border)] bg-[var(--bg-panel-alt)]/60 p-2 flex sm:flex-col gap-1 overflow-x-auto no-scrollbar"
          >
            {NAV_TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[12px] whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--text)] font-semibold'
                      : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[var(--accent)]' : 'opacity-75'}`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Main Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 min-w-0">
            {tab === 'appearance' && (
              <>
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[12.5px] font-semibold">Tema da interface</h3>
                    <span className="text-[10.5px] text-[var(--text-muted)]">
                      {THEME_OPTIONS.length} temas disponíveis
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {THEME_OPTIONS.map((t) => {
                      const active = prefs.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => set('theme', t.id)}
                          className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/40'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border)] hover:bg-[var(--bg-input)]'
                          }`}
                        >
                          <div
                            className="w-10 h-8 rounded-lg shrink-0 relative overflow-hidden border"
                            style={{ background: t.bg, borderColor: t.border }}
                          >
                            <div
                              className="absolute inset-y-1 left-1 w-3 rounded-sm"
                              style={{ background: t.panel }}
                            />
                            <div
                              className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full"
                              style={{ background: t.dot }}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-semibold truncate">{t.label}</div>
                            <div className="text-[9.5px] text-[var(--text-muted)] truncate">{t.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="space-y-2">
                    <label className="text-[12px] font-semibold block">Cor de destaque</label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ACCENT_PRESETS.map((p) => (
                        <button
                          key={p.hex}
                          type="button"
                          title={p.name}
                          aria-label={`Cor ${p.name}`}
                          onClick={() => set('accent', p.hex)}
                          className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-105 ${
                            prefs.accent.toUpperCase() === p.hex.toUpperCase()
                              ? 'border-[var(--text)] scale-110'
                              : 'border-transparent'
                          }`}
                          style={{ backgroundColor: p.hex }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Cor de destaque personalizada"
                        value={prefs.accent}
                        onChange={(e) => set('accent', e.target.value)}
                        className="w-7 h-7 rounded-full bg-transparent border border-[var(--border)] cursor-pointer p-0.5"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[12px] font-semibold block">Fundo personalizado do canvas</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        aria-label="Cor do fundo do canvas"
                        value={prefs.canvasBg || '#141414'}
                        onChange={(e) => set('canvasBg', e.target.value)}
                        className="w-8 h-8 rounded-lg bg-transparent border border-[var(--border)] cursor-pointer p-0.5 shrink-0"
                      />
                      <input
                        type="text"
                        value={prefs.canvasBg}
                        placeholder="Automático do tema"
                        onChange={(e) => set('canvasBg', e.target.value)}
                        className="studio-input h-8 flex-1"
                      />
                      {prefs.canvasBg && (
                        <button
                          type="button"
                          onClick={() => set('canvasBg', '')}
                          className="h-8 px-2.5 rounded-lg bg-[var(--bg-input)] text-[11px] hover:bg-[var(--bg-hover)]"
                        >
                          Auto
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* UI Border Style: Arredondada vs Padrão */}
                <section className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[12.5px] font-semibold">Estilo das bordas da interface</h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Escolha entre painéis e botões arredondados ou o visual padrão reto e compacto.
                      </p>
                    </div>
                    <span className="text-[10.5px] text-[var(--text-muted)] font-medium shrink-0">
                      {(prefs.uiBorderStyle || 'rounded') === 'rounded' ? 'Arredondada' : 'Padrão'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: 'rounded' as UiBorderStyle,
                          label: 'Arredondada',
                          desc: 'Cantos suaves nos painéis, dock, botões, menus e cartões.',
                        },
                        {
                          id: 'standard' as UiBorderStyle,
                          label: 'Padrão',
                          desc: 'Cantos retos e discretos no estilo clássico de editor.',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = (prefs.uiBorderStyle || 'rounded') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-corner-preview={opt.id}
                          aria-pressed={active}
                          onClick={() => set('uiBorderStyle', opt.id)}
                          className={`text-left p-2.5 border transition-all flex items-center gap-3 ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--bg-panel-alt)]/70 hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          {/* Mini UI preview showing panel + dock + button corner style */}
                          <div
                            data-preview-box="panel"
                            className="w-20 h-14 shrink-0 border border-[var(--border)] bg-[var(--bg-app)] p-1.5 flex flex-col justify-between"
                            aria-hidden="true"
                          >
                            <div className="flex items-start justify-between gap-1 flex-1">
                              <div
                                data-preview-box="btn"
                                className="w-4 h-7 bg-[var(--bg-panel)] border border-[var(--border)]"
                              />
                              <div className="flex-1 h-7 flex flex-col gap-1 justify-center">
                                <div
                                  data-preview-box="btn"
                                  className="h-2.5 w-full border border-[var(--border)]"
                                  style={{ background: active ? 'var(--accent)' : 'var(--bg-panel)' }}
                                />
                                <div
                                  data-preview-box="btn"
                                  className="h-2 w-3/4 bg-[var(--bg-panel)] border border-[var(--border)]"
                                />
                              </div>
                              <div
                                data-preview-box="btn"
                                className="w-4 h-7 bg-[var(--bg-panel)] border border-[var(--border)]"
                              />
                            </div>
                            <div className="flex justify-center pt-0.5">
                              <div
                                data-preview-box="dock"
                                className="w-11 h-2 bg-[var(--bg-panel)] border border-[var(--border)]"
                              />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[12px] font-semibold">{opt.label}</span>
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  active ? '' : 'bg-[var(--border)]'
                                }`}
                                style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                              />
                            </div>
                            <span className="text-[10.5px] text-[var(--text-muted)] leading-snug block mt-0.5">
                              {opt.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* UI Layout Mode: Flutuante vs Encaixada */}
                <section className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[12.5px] font-semibold">Posição dos painéis e barra</h3>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Escolha se a interface flutua sobre o canvas ou fica encaixada nas bordas.
                      </p>
                    </div>
                    <span className="text-[10.5px] text-[var(--text-muted)] font-medium shrink-0">
                      {(prefs.uiLayoutStyle || 'floating') === 'floating' ? 'Flutuante' : 'Encaixada'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: 'floating' as UiLayoutStyle,
                          label: 'Flutuante',
                          desc: 'Painéis laterais e barra de ferramentas suspensos com margem e sombra.',
                        },
                        {
                          id: 'docked' as UiLayoutStyle,
                          label: 'Encaixada',
                          desc: 'Painéis e barra fixos nas bordas da tela, sem flutuar.',
                        },
                      ] as const
                    ).map((opt) => {
                      const active = (prefs.uiLayoutStyle || 'floating') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-layout-preview={opt.id}
                          aria-pressed={active}
                          onClick={() => set('uiLayoutStyle', opt.id)}
                          className={`text-left p-2.5 rounded-xl border transition-all flex items-center gap-3 ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--bg-panel-alt)]/70 hover:bg-[var(--bg-hover)]'
                          }`}
                        >
                          {/* Mini layout preview */}
                          <div
                            data-preview-layout="canvas"
                            className={`relative w-20 h-14 shrink-0 border border-[var(--border)] bg-[var(--bg-app)] overflow-hidden flex items-stretch justify-between gap-1 ${
                              opt.id === 'docked' ? 'pb-2' : 'pb-3'
                            }`}
                            aria-hidden="true"
                          >
                            <div
                              data-preview-layout="side"
                              className={`w-4 bg-[var(--bg-panel)] border border-[var(--border)] ${
                                opt.id === 'docked' ? 'border-t-0 border-b-0 border-l-0' : ''
                              }`}
                            />
                            <div className="flex-1 flex items-center justify-center">
                              <div
                                className="w-5 h-3.5 rounded-[2px] opacity-85"
                                style={{ background: active ? 'var(--accent)' : 'var(--border)' }}
                              />
                            </div>
                            <div
                              data-preview-layout="side"
                              className={`w-4 bg-[var(--bg-panel)] border border-[var(--border)] ${
                                opt.id === 'docked' ? 'border-t-0 border-b-0 border-r-0' : ''
                              }`}
                            />
                            <div
                              data-preview-layout="dock"
                              className={`absolute h-2 bg-[var(--bg-panel)] border border-[var(--border)] ${
                                opt.id === 'docked' ? 'border-l-0 border-r-0 border-b-0' : ''
                              }`}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[12px] font-semibold">{opt.label}</span>
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  active ? '' : 'bg-[var(--border)]'
                                }`}
                                style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                              />
                            </div>
                            <span className="text-[10.5px] text-[var(--text-muted)] leading-snug block mt-0.5">
                              {opt.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[var(--border-subtle)]">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-sec)] font-medium block">Abrir sempre em</span>
                    <select
                      value={prefs.startView}
                      onChange={(e) => set('startView', e.target.value as 'home' | 'editor')}
                      className="studio-input h-8"
                    >
                      <option value="home">Tela inicial</option>
                      <option value="editor">Último projeto</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-sec)] font-medium block">Escala da interface</span>
                    <select
                      value={prefs.uiScale}
                      onChange={(e) => set('uiScale', Number(e.target.value))}
                      className="studio-input h-8 font-mono-num"
                    >
                      <option value={85}>85% (Compacta)</option>
                      <option value={95}>95%</option>
                      <option value={100}>100% (Padrão)</option>
                      <option value={110}>110% (Confortável)</option>
                      <option value={120}>120% (Grande)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[var(--text-sec)] font-medium block">Fonte padrão</span>
                    <select
                      value={prefs.defaultFont}
                      onChange={(e) => set('defaultFont', e.target.value)}
                      className="studio-input h-8"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </section>
              </>
            )}

            {tab === 'canvas' && (
              <div className="space-y-3">
                <h3 className="text-[12.5px] font-semibold">Grade, precisão e desempenho</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium">Estilo da grade</span>
                    <select
                      value={prefs.gridStyle}
                      onChange={(e) => set('gridStyle', e.target.value as GridStyle)}
                      className="studio-input w-28"
                    >
                      <option value="dots">Pontos</option>
                      <option value="lines">Linhas</option>
                      <option value="none">Oculta</option>
                    </select>
                  </label>

                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 px-3.5 py-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-medium">Sensibilidade do Snap</span>
                      <span className="font-mono-num text-[var(--text-muted)]">{prefs.snapThreshold} px</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={16}
                      value={prefs.snapThreshold}
                      onChange={(e) => set('snapThreshold', Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[12px] font-medium block">Qualidade ao arrastar</span>
                      <span className="text-[10.5px] text-[var(--text-muted)] block">
                        Reduz efeitos do objeto segurado durante o movimento para fluidez máxima e restaura ao soltar.
                      </span>
                    </div>
                    <select
                      aria-label="Qualidade ao arrastar"
                      value={prefs.dragQuality || (prefs.highQualityGlassWhileDragging ? 'full' : 'ultra-fast')}
                      onChange={(e) => {
                        const mode = e.target.value as DragQualityMode;
                        onChange({
                          ...prefs,
                          dragQuality: mode,
                          highQualityGlassWhileDragging: mode === 'full',
                        });
                      }}
                      className="studio-input w-40 shrink-0"
                    >
                      <option value="ultra-fast">Ultra rápida (Proxy)</option>
                      <option value="balanced">Balanceada (Leve)</option>
                      <option value="full">Qualidade total</option>
                    </select>
                  </label>
                  <ToggleRow
                    title="Otimização fora da tela (Culling)"
                    desc="Descarta ou reduz automaticamente camadas fora do campo de visão para acelerar projetos grandes."
                    checked={prefs.viewportCulling !== false}
                    onChange={(v) => set('viewportCulling', v)}
                  />
                  <ToggleRow
                    title="Réguas do canvas (Shift+R)"
                    desc="Exibe as réguas em pixels nas bordas superiores e esquerda no desktop."
                    checked={prefs.showRulers}
                    onChange={(v) => set('showRulers', v)}
                  />
                  <ToggleRow
                    title="Encaixe inteligente (Smart Snap)"
                    desc="Alinha camadas automaticamente às bordas, centros e tamanhos iguais."
                    checked={prefs.snapEnabled}
                    onChange={(v) => set('snapEnabled', v)}
                  />
                  <ToggleRow
                    title="Medidas com Alt"
                    desc="Mostra distâncias exatas em pixels ao passar o mouse segurando Alt."
                    checked={prefs.showSmartDistances}
                    onChange={(v) => set('showSmartDistances', v)}
                  />
                  <ToggleRow
                    title="Salvamento automático local"
                    desc="Grava alterações automaticamente no armazenamento do navegador."
                    checked={prefs.autoSave}
                    onChange={(v) => set('autoSave', v)}
                  />
                  <ToggleRow
                    title="Reduzir animações da interface"
                    desc="Deixa transições instantâneas para resposta máxima em qualquer tela."
                    checked={Boolean(prefs.reducedMotion)}
                    onChange={(v) => set('reducedMotion', v)}
                  />
                </div>
              </div>
            )}

            {tab === 'input' && (
              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-[12.5px] font-semibold">Mouse e teclado em todo o sistema</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Configure como cada botão do mouse, a roda e os atalhos globais reagem em qualquer tela do app.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 p-3 space-y-1.5">
                    <span className="text-[11.5px] font-medium block">Roda do mouse no canvas</span>
                    <select
                      value={prefs.wheelMode || 'pan'}
                      onChange={(e) => set('wheelMode', e.target.value as WheelMode)}
                      className="studio-input h-8"
                    >
                      <option value="pan">Mover canvas (Ctrl+Roda = Zoom)</option>
                      <option value="zoom">Zoom direto (Shift+Roda = Pan)</option>
                    </select>
                  </label>

                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 p-3 space-y-1.5">
                    <span className="text-[11.5px] font-medium block">Botão do meio (Scroll)</span>
                    <select
                      value={prefs.middleButtonMode || 'pan'}
                      onChange={(e) => set('middleButtonMode', e.target.value as MiddleButtonMode)}
                      className="studio-input h-8"
                    >
                      <option value="pan">Arrastar câmera (Pan)</option>
                      <option value="fit">Ajustar projeto à tela</option>
                      <option value="reset">Voltar zoom para 100%</option>
                    </select>
                  </label>

                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 p-3 space-y-1.5">
                    <span className="text-[11.5px] font-medium block">Botões laterais do mouse (3 / 4)</span>
                    <select
                      value={prefs.mouseSideButtons || 'undo-redo'}
                      onChange={(e) => set('mouseSideButtons', e.target.value as MouseSideButtonsMode)}
                      className="studio-input h-8"
                    >
                      <option value="undo-redo">Desfazer / Refazer</option>
                      <option value="home-editor">Voltar Início / Abrir Editor</option>
                      <option value="pages">Página anterior / próxima</option>
                      <option value="off">Desativado</option>
                    </select>
                  </label>

                  <label className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/70 p-3 space-y-1.5">
                    <span className="text-[11.5px] font-medium block">Duplo clique no vazio</span>
                    <select
                      value={prefs.doubleClickCanvas || 'text'}
                      onChange={(e) => set('doubleClickCanvas', e.target.value as DoubleClickCanvasMode)}
                      className="studio-input h-8"
                    >
                      <option value="text">Inserir texto editável</option>
                      <option value="fit">Ajustar à tela</option>
                      <option value="none">Nenhuma ação</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-2">
                  <ToggleRow
                    title="Inverter direção da roda do mouse"
                    desc="Inverte o sentido vertical/horizontal de rolagem e zoom."
                    checked={Boolean(prefs.invertWheel)}
                    onChange={(v) => set('invertWheel', v)}
                  />
                  <ToggleRow
                    title="Atalhos globais em todo o site"
                    desc="Ativa atalhos como Ctrl+,, Ctrl+Shift+H, ?, / e N em qualquer tela (exceto ao digitar texto)."
                    checked={prefs.keyboardGlobalShortcuts !== false}
                    onChange={(v) => set('keyboardGlobalShortcuts', v)}
                  />
                </div>

                {/* Live Mouse & Keyboard Tester */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-app)] px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-[var(--text-muted)] shrink-0">Teste ao vivo:</span>
                  <span className="text-[11px] font-mono-num text-[var(--text)] truncate">{lastInput}</span>
                </div>
              </div>
            )}

            {tab === 'shortcuts' && (
              <div className="space-y-3">
                <label className="relative block">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    placeholder="Filtrar atalhos de mouse e teclado..."
                    value={shortcutQuery}
                    onChange={(e) => setShortcutQuery(e.target.value)}
                    className="studio-input pl-8 h-8"
                  />
                </label>

                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                  {filteredShortcuts.map((s) => (
                    <div
                      key={`${s.group}-${s.keys}`}
                      className="px-3.5 py-2 flex items-center justify-between gap-3 bg-[var(--bg-panel-alt)]/50 hover:bg-[var(--bg-input)]/60"
                    >
                      <div className="min-w-0">
                        <span className="text-[9.5px] text-[var(--text-muted)] mr-2">{s.group}</span>
                        <span className="text-[11.5px] text-[var(--text)]">{s.desc}</span>
                      </div>
                      <kbd className="px-2 py-0.5 rounded-md bg-[var(--bg-panel)] border border-[var(--border)] text-[10px] font-mono-num text-[var(--text-sec)] shrink-0">
                        {s.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'offline' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[12.5px] font-semibold">Cópia offline, código-fonte completo e dados</h3>
                  <span className="text-[10px] font-mono-num text-[var(--text-muted)] shrink-0">
                    {sourceFileCount} arquivos · {projectCount} {projectCount === 1 ? 'projeto' : 'projetos'}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--text-sec)] leading-relaxed">
                  Baixe o pacote <strong>.zip completo</strong> com todo o código-fonte (TypeScript, React, CSS e configs), README e todos os seus projetos — ou uma cópia HTML offline pronta para abrir no navegador.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onDownloadFullSourceZip}
                    className="h-10 px-4 rounded-xl text-white text-[12px] font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <FolderArchive className="w-4 h-4 shrink-0" />
                    <span>Baixar código + dados (.zip)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDownloadOfflineApp}
                    className="h-10 px-4 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-2 whitespace-nowrap border border-[var(--border-subtle)]"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Baixar cópia local (.html)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="h-10 px-4 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-2 whitespace-nowrap border border-[var(--border-subtle)]"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Exportar backup (.json)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onImportBackup}
                    className="h-10 px-4 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-2 whitespace-nowrap border border-[var(--border-subtle)]"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>Restaurar backup (.json)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-panel)]">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_PREFS })}
            className="h-8 px-3 rounded-[var(--ui-radius-pill)] text-[11.5px] text-[var(--text-sec)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar padrão</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-5 rounded-[var(--ui-radius-pill)] text-white text-[11.5px] font-semibold hover:opacity-90 transition-opacity"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
