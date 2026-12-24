import { icons } from 'lucide-react';

export type IconCategory =
  | 'all'
  | 'ui'
  | 'arrows'
  | 'media'
  | 'comm'
  | 'business'
  | 'files'
  | 'code'
  | 'design'
  | 'shapes'
  | 'nature'
  | 'people';

export interface IconEntry {
  name: string;
  search: string;
  category: Exclude<IconCategory, 'all'>;
}

export const ICON_CATEGORIES: Array<{ id: IconCategory; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'ui', label: 'Interface' },
  { id: 'arrows', label: 'Setas' },
  { id: 'media', label: 'Mídia' },
  { id: 'comm', label: 'Social' },
  { id: 'business', label: 'Negócios' },
  { id: 'files', label: 'Arquivos' },
  { id: 'code', label: 'Código' },
  { id: 'design', label: 'Design' },
  { id: 'shapes', label: 'Formas' },
  { id: 'nature', label: 'Natureza' },
  { id: 'people', label: 'Pessoas' },
];

const PT_TO_EN: Record<string, string[]> = {
  casa: ['home', 'house'],
  coracao: ['heart'],
  'coração': ['heart'],
  estrela: ['star'],
  seta: ['arrow', 'chevron'],
  lupa: ['search'],
  busca: ['search'],
  usuario: ['user'],
  'usuário': ['user'],
  perfil: ['user'],
  config: ['settings', 'cog', 'sliders'],
  configuracao: ['settings', 'cog'],
  carro: ['car'],
  relogio: ['clock', 'timer', 'watch'],
  'relógio': ['clock', 'timer', 'watch'],
  cadeado: ['lock'],
  lixeira: ['trash'],
  sol: ['sun'],
  lua: ['moon'],
  nuvem: ['cloud'],
  fogo: ['flame'],
  dinheiro: ['dollar', 'banknote', 'coins', 'wallet'],
  grafico: ['chart', 'trending', 'bar'],
  'gráfico': ['chart', 'trending', 'bar'],
  telefone: ['phone'],
  email: ['mail'],
  foto: ['image', 'camera'],
  imagem: ['image'],
  video: ['video', 'film'],
  'vídeo': ['video', 'film'],
  musica: ['music', 'audio', 'headphones'],
  'música': ['music', 'audio', 'headphones'],
  alerta: ['alert', 'warning', 'triangle'],
  livro: ['book'],
  pasta: ['folder'],
  arquivo: ['file'],
  loja: ['store'],
  carrinho: ['cart', 'shopping'],
  aviao: ['plane'],
  'avião': ['plane'],
  mapa: ['map', 'pin', 'compass'],
  presente: ['gift'],
  trofeu: ['trophy', 'award'],
  'troféu': ['trophy', 'award'],
  escudo: ['shield'],
  olho: ['eye'],
  lapis: ['pencil', 'pen'],
  'lápis': ['pencil', 'pen'],
  tesoura: ['scissors'],
  camera: ['camera'],
  'câmera': ['camera'],
  microfone: ['mic'],
  sino: ['bell'],
  raio: ['zap'],
  bateria: ['battery'],
  codigo: ['code', 'terminal'],
  'código': ['code', 'terminal'],
  banco: ['database', 'server'],
  chave: ['key'],
  bandeira: ['flag'],
  calendario: ['calendar'],
  'calendário': ['calendar'],
  etiqueta: ['tag'],
  flor: ['flower'],
  folha: ['leaf'],
  cafe: ['coffee'],
  'café': ['coffee'],
  nuvens: ['cloud'],
  chuva: ['rain', 'cloud'],
  neve: ['snow'],
  vento: ['wind'],
  agua: ['droplet', 'waves'],
  'água': ['droplet', 'waves'],
  globo: ['globe'],
  compartilhar: ['share'],
  baixar: ['download'],
  subir: ['upload'],
  salvar: ['save'],
  editar: ['edit', 'pen', 'pencil'],
  copiar: ['copy'],
  colar: ['clipboard'],
  fechar: ['x', 'close'],
  menu: ['menu', 'list'],
  grade: ['grid'],
  camadas: ['layers'],
  pincel: ['brush', 'paintbrush'],
  paleta: ['palette'],
  brilho: ['sparkle', 'sun'],
  play: ['play'],
  pausa: ['pause'],
  som: ['volume', 'speaker'],
  coroa: ['crown'],
  mao: ['hand'],
  'mão': ['hand'],
  joinha: ['thumbs'],
  sorriso: ['smile'],
  mensagem: ['message', 'mail'],
  chat: ['message'],
  check: ['check'],
  ok: ['check'],
  mais: ['plus'],
  menos: ['minus'],
  circulo: ['circle'],
  'círculo': ['circle'],
  quadrado: ['square'],
  triangulo: ['triangle'],
  'triângulo': ['triangle'],
  diamante: ['diamond', 'gem'],
  correr: ['activity'],
  saude: ['heart', 'activity'],
  'saúde': ['heart', 'activity'],
  cadeia: ['link'],
  anexo: ['paperclip'],
  impressora: ['printer'],
  laptop: ['laptop'],
  celular: ['smartphone'],
  monitor: ['monitor'],
};

function classifyIcon(name: string): Exclude<IconCategory, 'all'> {
  const n = name.toLowerCase();
  if (/arrow|chevron|corner|move|undo|redo|refresh|rotate|repeat|shuffle|reply|forward/.test(n)) return 'arrows';
  if (/play|pause|stop|volume|mic|camera|video|music|audio|film|headphone|radio|speaker|disc|podcast|tv|clapper/.test(n)) return 'media';
  if (/mail|message|phone|send|bell|chat|share|inbox|megaphone|at-|rss|voicemail/.test(n)) return 'comm';
  if (/chart|dollar|briefcase|credit|cart|shopping|bag|trophy|target|wallet|coin|bank|receipt|store|percent|trend|badge|ticket/.test(n)) return 'business';
  if (/file|folder|book|clipboard|download|upload|save|archive|document|note|paper|notebook|scroll|page|pdf/.test(n)) return 'files';
  if (/code|terminal|bug|database|server|cpu|wifi|git|globe|network|webhook|binary|bracket|regex|command|laptop|monitor|smartphone|tablet|router|usb|bluetooth|chip|bot/.test(n)) return 'code';
  if (/palette|brush|pen|pencil|layers|crop|sparkle|wand|pipette|ruler|scissors|eraser|highlighter|swatch|type|font|align|indent|italic|bold|underline|contrast|blend|figma|frame|stamp/.test(n)) return 'design';
  if (/circle|square|triangle|star|heart|diamond|hexagon|pentagon|octagon|shield|box|cube|cone|cylinder|pyramid|gem|shapes|cross|plus|minus/.test(n)) return 'shapes';
  if (/cloud|rain|wind|moon|sun|flame|leaf|tree|flower|zap|snow|wave|droplet|mountain|sprout|bird|fish|cat|dog|paw|bug|feather|apple|coffee|pizza|utensil/.test(n)) return 'nature';
  if (/user|smile|frown|laugh|thumb|award|crown|hand|accessibility|person|baby|glasses|footprints|heart-handshake|users|group/.test(n)) return 'people';
  return 'ui';
}

export const ICON_CATALOG: IconEntry[] = Object.keys(icons)
  .sort((a, b) => a.localeCompare(b))
  .map((name) => {
    const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
    return {
      name,
      search: words,
      category: classifyIcon(name),
    };
  });

export const TOTAL_ICONS_COUNT = ICON_CATALOG.length;

export function filterIcons(query: string, category: IconCategory): IconEntry[] {
  const q = query.trim().toLowerCase();
  const aliasHits = q
    ? Object.entries(PT_TO_EN)
        .filter(([pt]) => pt.includes(q) || q.includes(pt))
        .flatMap(([, ens]) => ens)
    : [];
  const terms = q ? [q, ...aliasHits] : [];

  return ICON_CATALOG.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!terms.length) return true;
    const low = entry.name.toLowerCase();
    return terms.some((t) => entry.search.includes(t) || low.includes(t));
  });
}

export function buildSvgDataUrlFromElement(
  svgEl: SVGSVGElement,
  color: string,
  strokeWidth: number,
  filled: boolean
): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '256');
  clone.setAttribute('height', '256');
  clone.setAttribute('viewBox', svgEl.getAttribute('viewBox') || '0 0 24 24');
  clone.setAttribute('stroke', color);
  clone.setAttribute('fill', filled ? color : 'none');
  clone.setAttribute('stroke-width', String(strokeWidth));
  clone.setAttribute('stroke-linecap', 'round');
  clone.setAttribute('stroke-linejoin', 'round');
  clone.removeAttribute('class');
  const serialized = new XMLSerializer().serializeToString(clone);
  return `data:image/svg+xml;utf8,${encodeURIComponent(serialized)}`;
}

export function recolorSvgDataUrl(
  dataUrl: string,
  color: string,
  strokeWidth: number,
  filled: boolean
): string {
  if (!dataUrl.startsWith('data:image/svg+xml')) return dataUrl;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl;
  let raw = dataUrl.slice(commaIdx + 1);
  if (dataUrl.slice(0, commaIdx).includes('base64')) {
    try {
      raw = atob(raw);
    } catch {
      return dataUrl;
    }
  } else {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      // keep raw
    }
  }
  let next = raw
    .replace(/stroke="[^"]*"/gi, `stroke="${color}"`)
    .replace(/fill="[^"]*"/gi, `fill="${filled ? color : 'none'}"`)
    .replace(/stroke-width="[^"]*"/gi, `stroke-width="${strokeWidth}"`);
  if (!/stroke="/i.test(next)) next = next.replace('<svg ', `<svg stroke="${color}" `);
  if (!/fill="/i.test(next)) next = next.replace('<svg ', `<svg fill="${filled ? color : 'none'}" `);
  if (!/stroke-width="/i.test(next)) next = next.replace('<svg ', `<svg stroke-width="${strokeWidth}" `);
  return `data:image/svg+xml;utf8,${encodeURIComponent(next)}`;
}
