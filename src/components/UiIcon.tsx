import type { SVGProps } from 'react';

const paths = {
  plus: 'M12 5v14M5 12h14',
  projects: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  copy: 'M9 8h11v13H9zM15 8V3H4v13h5',
  chart: 'M4 3v18h17M9 16v-5m5 5V7m5 9v-3',
  settings: 'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',
  help: 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4m.1 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  chevron: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12M6 18 18 6',
  check: 'm5 12 4 4L19 6',
  edit: 'm15 4 5 5M4 20l5-1L21 7l-5-5L4 14v6Z',
  external: 'M14 3h7v7M10 14 21 3M10 3H3v18h18v-7',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  search: 'M15 15l6 6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  back: 'M20 12H4m7-7-7 7 7 7',
  file: 'M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 13h8m-8 4h5',
} as const;

export type IconName = keyof typeof paths;
export function UiIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name]} /></svg>;
}

export function ProductMark() {
  return <svg className="product-mark" width="30" height="30" viewBox="0 0 30 30" fill="currentColor" aria-hidden="true"><path d="M1 1h11v11H1zm17 0h11v11H18zM1 18h11v11H1zm17 0h5v5h-5zm7 0h4v11h-4zm-7 7h5v4h-5z" /><path fill="var(--surface,white)" d="M4 4h5v5H4zm17 0h5v5h-5zM4 21h5v5H4z" /></svg>;
}
