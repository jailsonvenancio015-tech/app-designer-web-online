import React from 'react';
import { Download, FolderArchive, RotateCcw, Upload, X, Monitor, Moon, Sun, Sparkles } from 'lucide-react';
import type { GridStyle, PlatformPrefs, ThemeMode } from '../types/editor';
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

const ACCENT_PRESETS = ['#0D99FF', '#7C3AED', '#10B981', '#F43F5E', '#F59E0B', '#06B6D4'];

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dark', label: 'Escuro UI3', desc: 'Grafite clássico', icon: Moon },
  { id: 'light', label: 'Claro', desc: 'Luminoso limpo', icon: Sun },
  { id: 'midnight', label: 'Noite Azul', desc: 'Ardósia profunda', icon: Sparkles },
  { id: 'system', label: 'Sistema', desc: 'Segue o SO', icon: Monitor },
];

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
  if (!open) return null;

  const set = <K extends keyof PlatformPrefs>(key: K, value: PlatformPrefs[K]) => {
    onChange({ ...prefs, [key]: value });
  };

  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="studio-popover w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <div>
            <h2 id="settings-title" className="text-[16px] font-semibold">
              Configurações da plataforma
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Tema, desempenho do canvas, atalhos e cópia offline para uso local
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Theme */}
          <section className="space-y-2">
            <h3 className="text-[13px] font-semibold">Tema da interface</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {THEME_OPTIONS.map(({ id, label, desc, icon: Icon }) => {
                const active = prefs.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => set('theme', id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--bg-panel)] hover:bg-[var(--bg-input)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 mb-2" />
                    <div className="text-[12px] font-semibold">{label}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Accent & Canvas */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-[12px] font-semibold block">Cor de destaque</label>
              <div className="flex items-center gap-2">
                {ACCENT_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Cor ${hex}`}
                    onClick={() => set('accent', hex)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      prefs.accent.toUpperCase() === hex ? 'border-[var(--text)] scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Cor de destaque personalizada"
                  value={prefs.accent}
                  onChange={(e) => set('accent', e.target.value)}
                  className="w-8 h-8 rounded-lg bg-transparent border border-[var(--border)] cursor-pointer p-0.5"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[12px] font-semibold block">Cor de fundo do canvas</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Cor do fundo do canvas"
                  value={prefs.canvasBg || '#1a1a1a'}
                  onChange={(e) => set('canvasBg', e.target.value)}
                  className="w-8 h-8 rounded-lg bg-transparent border border-[var(--border)] cursor-pointer p-0.5"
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
                    className="h-8 px-2.5 rounded-md bg-[var(--bg-input)] text-[11px] hover:bg-[var(--bg-hover)]"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Preferences Grid */}
          <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="text-[13px] font-semibold">Editor e preferências</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5">
                <span className="text-[12px]">Abrir sempre em</span>
                <select
                  value={prefs.startView}
                  onChange={(e) => set('startView', e.target.value as 'home' | 'editor')}
                  className="studio-input w-36"
                >
                  <option value="home">Tela inicial</option>
                  <option value="editor">Último projeto</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5">
                <span className="text-[12px]">Grade do canvas</span>
                <select
                  value={prefs.gridStyle}
                  onChange={(e) => set('gridStyle', e.target.value as GridStyle)}
                  className="studio-input w-36"
                >
                  <option value="dots">Pontos</option>
                  <option value="lines">Linhas</option>
                  <option value="none">Oculta</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5">
                <span className="text-[12px]">Escala da interface</span>
                <select
                  value={prefs.uiScale}
                  onChange={(e) => set('uiScale', Number(e.target.value))}
                  className="studio-input w-36 font-mono-num"
                >
                  <option value={90}>90%</option>
                  <option value={100}>100%</option>
                  <option value={110}>110%</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5">
                <span className="text-[12px]">Fonte padrão</span>
                <select
                  value={prefs.defaultFont}
                  onChange={(e) => set('defaultFont', e.target.value)}
                  className="studio-input w-36"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 cursor-pointer">
                <span className="text-[12px]">Réguas (Shift+R)</span>
                <input
                  type="checkbox"
                  checked={prefs.showRulers}
                  onChange={(e) => set('showRulers', e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 cursor-pointer">
                <span className="text-[12px]">Encaixe inteligente (Snap)</span>
                <input
                  type="checkbox"
                  checked={prefs.snapEnabled}
                  onChange={(e) => set('snapEnabled', e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 cursor-pointer">
                <span className="text-[12px]">Medidas com Alt</span>
                <input
                  type="checkbox"
                  checked={prefs.showSmartDistances}
                  onChange={(e) => set('showSmartDistances', e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 cursor-pointer">
                <span className="text-[12px]">Salvamento automático</span>
                <input
                  type="checkbox"
                  checked={prefs.autoSave}
                  onChange={(e) => set('autoSave', e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>
            </div>
          </section>

          {/* Local Offline Download, Full Source Code ZIP & Backup */}
          <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold">Cópia offline, código-fonte completo e dados</h3>
              <span className="text-[10px] font-mono-num text-[var(--text-muted)] shrink-0">
                {sourceFileCount} arquivos · {projectCount} {projectCount === 1 ? 'projeto' : 'projetos'}
              </span>
            </div>
            <p className="text-[12px] text-[var(--text-sec)] leading-relaxed">
              Baixe o pacote <strong>.zip completo</strong> com todo o código-fonte (TypeScript, React, CSS, configs), README e todos os seus projetos e preferências — ou uma cópia HTML offline independente.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onDownloadFullSourceZip}
                className="h-9 px-3.5 rounded-lg text-white text-[12px] font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <FolderArchive className="w-4 h-4 shrink-0" />
                <span>Baixar código + dados (.zip)</span>
              </button>
              <button
                type="button"
                onClick={onDownloadOfflineApp}
                className="h-9 px-3.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Baixar cópia local (.html)</span>
              </button>
              <button
                type="button"
                onClick={onExportBackup}
                className="h-9 px-3.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Exportar backup completo (.json)</span>
              </button>
              <button
                type="button"
                onClick={onImportBackup}
                className="h-9 px-3.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Restaurar backup (.json)</span>
              </button>
            </div>
          </section>
        </div>

        <div className="px-6 py-3.5 border-t border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-panel)]">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_PREFS })}
            className="h-8 px-3 rounded-lg text-[12px] text-[var(--text-sec)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar padrão</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
