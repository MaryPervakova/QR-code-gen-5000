import { parseProject, type Project } from './domain';

const STORAGE_KEY = 'qr5000.projects.v1';
export const STORAGE_EVENT = 'qr5000-storage';

export function loadProjects(): Project[] {
  const text = localStorage.getItem(STORAGE_KEY);
  if (!text) return [];
  const raw: unknown = JSON.parse(text);
  if (!Array.isArray(raw)) throw new Error('Не удалось прочитать сохранённые проекты. Данные остались в браузере.');
  return raw.map(parseProject);
}

export function persistProjects(projects: Project[]): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); }
  catch { throw new Error('Браузер не сохранил изменения. Проверьте свободное место и разрешения хранилища.'); }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

export function saveProject(project: Project): Project {
  const projects = loadProjects();
  const next = { ...project, updatedAt: new Date().toISOString() };
  const index = projects.findIndex(item => item.id === next.id);
  if (index < 0) projects.unshift(next); else projects[index] = next;
  persistProjects(projects);
  return next;
}

export function removeProject(id: string): void {
  persistProjects(loadProjects().filter(project => project.id !== id));
}
