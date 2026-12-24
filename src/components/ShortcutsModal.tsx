import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: 'Ferramentas',
    items: [
      ['V', 'Mover / Selecionar'],
      ['K', 'Escala'],
      ['F', 'Frame / Prancheta'],
      ['S', 'Seção'],
      ['R', 'Retângulo'],
      ['O', 'Elipse / Arco'],
      ['L', 'Linha'],
      ['Shift + L', 'Seta'],
      ['P', 'Caneta vetorial'],
      ['Shift + P', 'Lápis mão livre'],
      ['B', 'Pincel / Marca-texto'],
      ['E', 'Borracha de camadas'],
      ['T', 'Texto'],
      ['C', 'Comentário'],
      ['M', 'Régua / Medir distância'],
      ['I', 'Conta-gotas'],
      ['Z', 'Lupa / Zoom (Alt afasta)'],
      ['H / Espaço', 'Mão / Mover canvas'],
    ],
  },
  {
    title: 'Edição & Camadas',
    items: [
      ['Ctrl + Z', 'Desfazer'],
      ['Ctrl + Y', 'Refazer'],
      ['Ctrl + D', 'Duplicar seleção'],
      ['Ctrl + G', 'Agrupar / Desagrupar'],
      ['Ctrl + ] / [', 'Trazer frente / Enviar trás'],
      ['Ctrl + Alt + M', 'Usar como máscara'],
      ['Shift + A', 'Auto Layout no Frame'],
      ['Shift + X', 'Trocar cor com traço'],
      ['Enter', 'Editar texto / pontos vetoriais'],
      ['Delete', 'Excluir seleção'],
    ],
  },
  {
    title: 'Visualização & Ajuda',
    items: [
      ['Ctrl + Roda', 'Zoom no ponteiro'],
      ['Shift + R', 'Mostrar / ocultar réguas'],
      ['Shift + D', 'Modo Dev / Inspecionar'],
      ['Ctrl + /', 'Ações rápidas'],
      ['Shift + 0', 'Zoom 100%'],
      ['Shift + 1', 'Ajustar tela'],
      ['Alt + Hover', 'Medir distâncias'],
      ['Ctrl + \\', 'Ocultar interface'],
      ['?', 'Abrir esta lista de atalhos'],
    ],
  },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div
        className="studio-popover w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[var(--accent)]" />
            <h2 id="shortcuts-title" className="text-[14px] font-semibold">
              Atalhos de teclado
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar atalhos"
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
          {GROUPS.map((group) => (
            <div key={group.title} className="space-y-2.5">
              <h3 className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">
                {group.title}
              </h3>
              <div className="space-y-2">
                {group.items.map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[var(--text-sec)] leading-snug">{label}</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[10px] font-mono-num shrink-0">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
