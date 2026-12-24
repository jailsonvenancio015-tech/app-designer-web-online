const RAW_SRC_FILES = import.meta.glob('/src/**/*.{ts,tsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const RAW_ROOT_FILES = import.meta.glob(
  ['/index.html', '/package.json', '/tsconfig.json', '/vite.config.ts', '/metadata.json'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
) as Record<string, string>;

const SELF_FALLBACK = `const RAW_SRC_FILES = import.meta.glob('/src/**/*.{ts,tsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const RAW_ROOT_FILES = import.meta.glob(
  ['/index.html', '/package.json', '/tsconfig.json', '/vite.config.ts', '/metadata.json'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  }
) as Record<string, string>;

export function getBundledSourceFiles(): Record<string, string> {
  return { ...RAW_ROOT_FILES, ...RAW_SRC_FILES };
}

export function getBundledSourceCount(): number {
  return Object.keys(getBundledSourceFiles()).length;
}
`;

export function getBundledSourceFiles(): Record<string, string> {
  return {
    ...RAW_ROOT_FILES,
    ...RAW_SRC_FILES,
    '/src/utils/sourceBundle.ts': RAW_SRC_FILES['/src/utils/sourceBundle.ts'] || SELF_FALLBACK,
  };
}

export function getBundledSourceCount(): number {
  return Object.keys(getBundledSourceFiles()).length;
}
