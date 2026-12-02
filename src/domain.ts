import LZString from 'lz-string';

export const MAX_QRS = 500;
export const MAX_FIELDS = 20;
export const MAX_URL_BYTES = 2000;
export const DEFAULT_FIELDS: TagField[] = [
  { key: 'utm_source', label: 'Источник' },
  { key: 'utm_medium', label: 'Канал' },
  { key: 'utm_campaign', label: 'Кампания' },
  { key: 'utm_content', label: 'Контент' },
  { key: 'utm_term', label: 'Ключевое слово' },
  { key: 'location', label: 'Локация' },
  { key: 'creative', label: 'Креатив' },
  { key: 'placement', label: 'Размещение' },
];

export interface TagField { key: string; label: string }
export interface QRRow { id: string; name: string; tags: Record<string, string>; destination: string | null }
export interface Project {
  id: string;
  name: string;
  destination: string;
  fields: TagField[];
  rows: QRRow[];
  createdAt: string;
  updatedAt: string;
}

const keyPattern = /^[a-z][a-z0-9_]{0,39}$/;
export const newId = () => crypto.randomUUID();

export function validateDestination(input: string): string {
  const text = input.trim();
  if (!/^https?:\/\//i.test(text)) throw new Error('Укажите полную ссылку, начиная с https:// или http://.');
  if (/[\u0000-\u001f\u007f]/.test(text)) throw new Error('В ссылке недопустимы управляющие символы.');
  let url: URL;
  try { url = new URL(text); } catch { throw new Error('Проверьте адрес: ссылка не распознана.'); }
  if (!url.hostname || url.username || url.password) throw new Error('Укажите адрес без логина и пароля.');
  if (new TextEncoder().encode(url.href).length > MAX_URL_BYTES) throw new Error('Ссылка слишком длинная для QR. Сократите её до 2 000 байт.');
  return url.href;
}

export function validateName(name: string): string {
  if (!name.trim()) throw new Error('Укажите название.');
  if (name.trim().length > 160) throw new Error('Название должно быть не длиннее 160 символов.');
  return name.trim();
}

export function finalUrl(project: Pick<Project, 'destination'>, row: Pick<QRRow, 'destination' | 'tags'>): string {
  const url = new URL(validateDestination(row.destination || project.destination));
  for (const [key, value] of Object.entries(row.tags)) {
    if (value.trim()) url.searchParams.set(key, value.trim());
  }
  return validateDestination(url.href);
}

export function validateField(field: TagField, existing: TagField[]): TagField {
  if (!keyPattern.test(field.key)) throw new Error('Ключ: латинские буквы, цифры, подчёркивание. Первый символ — буква.');
  if (existing.some(f => f.key === field.key)) throw new Error('Поле с таким ключом уже есть.');
  if (!field.label.trim() || field.label.length > 60) throw new Error('Название поля: от 1 до 60 символов.');
  if (existing.length >= MAX_FIELDS) throw new Error('В проекте может быть не больше 20 полей.');
  return { key: field.key, label: field.label.trim() };
}

export function validateRow(project: Pick<Project, 'destination' | 'fields'>, row: QRRow): QRRow {
  const tags: Record<string, string> = {};
  for (const [key, value] of Object.entries(row.tags)) {
    if (!project.fields.some(f => f.key === key)) throw new Error(`Неизвестное поле: ${key}.`);
    if (value.length > 300) throw new Error('Значение метки должно быть не длиннее 300 символов.');
    if (value.trim()) tags[key] = value.trim();
  }
  const result = { ...row, name: validateName(row.name), tags, destination: row.destination ? validateDestination(row.destination) : null };
  finalUrl(project, result);
  return result;
}

export function createProject(name: string, destination: string, withQR = true): Project {
  const now = new Date().toISOString();
  const project: Project = {
    id: newId(), name: validateName(name), destination: validateDestination(destination),
    fields: DEFAULT_FIELDS.map(f => ({ ...f })), rows: [], createdAt: now, updatedAt: now,
  };
  if (withQR) project.rows = [{ id: newId(), name: 'Без меток', tags: {}, destination: null }];
  return project;
}

export function splitValues(text: string): string[] {
  return [...new Set(text.split(/[,;\n]/).map(value => value.trim()).filter(Boolean))];
}

export function combinationCount(values: Record<string, string>): number {
  return Object.values(values).reduce((count, text) => count * Math.max(splitValues(text).length, 1), 1);
}

export function generateCombinations(project: Project, values: Record<string, string>): QRRow[] {
  const count = combinationCount(values);
  if (count > MAX_QRS || project.rows.length + count > MAX_QRS) throw new Error(`Лимит — ${MAX_QRS} QR на проект. Сократите число комбинаций.`);
  let combinations: Record<string, string>[] = [{}];
  for (const field of project.fields) {
    const choices = splitValues(values[field.key] || '');
    if (choices.some(v => v.length > 300)) throw new Error(`Поле «${field.label}»: максимум 300 символов на значение.`);
    if (!choices.length) continue;
    combinations = combinations.flatMap(tags => choices.map(value => ({ ...tags, [field.key]: value })));
  }
  const names = new Set(project.rows.map(row => row.name));
  return combinations.map((tags, index) => {
    const labelValues = ['location', 'creative', 'placement'].map(key => tags[key]).filter(Boolean);
    const otherValues = Object.entries(tags).filter(([key]) => !['location', 'creative', 'placement', 'utm_source', 'utm_medium'].includes(key)).map(([, value]) => value);
    const base = [...labelValues, ...otherValues].join(' · ').slice(0, 135) || `QR ${project.rows.length + index + 1}`;
    let name = base;
    let suffix = 2;
    while (names.has(name)) name = `${base} (${suffix++})`;
    names.add(name);
    return validateRow(project, { id: newId(), name, tags, destination: null });
  });
}

export function fileName(row: QRRow): string {
  const name = row.name.normalize('NFC').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^[-_.]+|[-_.]+$/g, '').slice(0, 65) || 'qr';
  return `${name}-${row.id}.svg`;
}

export function encodeShare(project: Project): string {
  const text = LZString.compressToEncodedURIComponent(JSON.stringify({ version: 1, project }));
  if (text.length > 100_000) throw new Error('Проект слишком большой для ссылки. Поделитесь отдельными QR или архивом.');
  return `#/share/${text}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseProject(raw: unknown): Project {
  if (!isObject(raw) || typeof raw.id !== 'string' || !/^[\w-]{1,80}$/.test(raw.id) ||
    typeof raw.name !== 'string' || typeof raw.destination !== 'string' ||
    !Array.isArray(raw.fields) || !Array.isArray(raw.rows) || raw.rows.length > MAX_QRS || raw.fields.length > MAX_FIELDS ||
    typeof raw.createdAt !== 'string' || typeof raw.updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(raw.createdAt)) || !Number.isFinite(Date.parse(raw.updatedAt))) throw new Error('Не удалось прочитать проект.');
  const fields: TagField[] = [];
  for (const field of raw.fields) {
    if (!isObject(field) || typeof field.key !== 'string' || typeof field.label !== 'string') throw new Error('Повреждены поля проекта.');
    fields.push(validateField({ key: field.key, label: field.label }, fields));
  }
  const project: Project = {
    id: raw.id, name: validateName(raw.name), destination: validateDestination(raw.destination), fields,
    rows: [], createdAt: raw.createdAt, updatedAt: raw.updatedAt,
  };
  const ids = new Set<string>();
  project.rows = raw.rows.map((row: unknown) => {
    if (!isObject(row) || typeof row.id !== 'string' || !/^[\w-]{1,80}$/.test(row.id) || ids.has(row.id) ||
      typeof row.name !== 'string' || !isObject(row.tags) ||
      !(row.destination === null || typeof row.destination === 'string') ||
      Object.values(row.tags).some(value => typeof value !== 'string')) throw new Error('Повреждены QR-коды проекта.');
    ids.add(row.id);
    return validateRow(project, { id: row.id, name: row.name, tags: row.tags as Record<string, string>, destination: row.destination });
  });
  return project;
}

export function decodeShare(text: string): Project {
  if (text.length > 100_000) throw new Error('Ссылка на проект слишком длинная.');
  let raw: unknown;
  try {
    const decoded = LZString.decompressFromEncodedURIComponent(text);
    if (!decoded || decoded.length > 2_000_000) throw new Error('Размер проекта превышен.');
    raw = JSON.parse(decoded);
  } catch { throw new Error('Ссылка повреждена или скопирована не полностью. Попросите отправить её заново.'); }
  if (!isObject(raw) || raw.version !== 1) throw new Error('Эта версия ссылки не поддерживается.');
  return parseProject(raw.project);
}
