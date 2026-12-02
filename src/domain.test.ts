import { describe, expect, it } from 'vitest';
import { combinationCount, createProject, decodeShare, encodeShare, fileName, finalUrl, generateCombinations, parseProject, validateDestination, validateField, validateRow } from './domain';

describe('destination and tag handling', () => {
  it('preserves unrelated query parameters and fragments, replaces duplicate tag keys and encodes Cyrillic', () => {
    const project = createProject('Кампания', 'https://example.org/path?keep=1&utm_source=old&utm_source=older#section');
    const result = new URL(finalUrl(project, { destination: null, tags: { utm_source: 'qr', location: 'Парк Сокольники' } }));
    expect(result.searchParams.getAll('utm_source')).toEqual(['qr']);
    expect(result.searchParams.get('keep')).toBe('1');
    expect(result.searchParams.get('location')).toBe('Парк Сокольники');
    expect(result.hash).toBe('#section');
  });
  it.each(['javascript:alert(1)', 'data:text/html,test', '//example.org', 'https://user:pass@example.org', 'https://example.org/\nattack'])('rejects unsafe or incomplete destination %s', input => {
    expect(() => validateDestination(input)).toThrow();
  });
  it('applies project edits to inherited rows and preserves individual overrides', () => {
    const project = createProject('Тест', 'https://old.example/');
    const edited = { ...project, destination: 'https://new.example/' };
    expect(finalUrl(edited, project.rows[0])).toBe('https://new.example/');
    expect(finalUrl(edited, { ...project.rows[0], destination: 'https://individual.example/' })).toBe('https://individual.example/');
  });
  it('rejects an excessive encoded URL after adding tags', () => {
    const project = createProject('Тест', `https://example.org/${'a'.repeat(1900)}`);
    expect(() => finalUrl(project, { destination: null, tags: { location: 'П'.repeat(300) } })).toThrow(/длинная/);
  });
});

describe('combination builder', () => {
  it('creates the Cartesian product, removes duplicate values and leaves empty fields out', () => {
    const project = createProject('Кампания', 'https://example.org/', false);
    const values = { utm_source: 'qr', location: 'Парк, Метро, Парк', creative: 'Афиша; Плакат', placement: '' };
    expect(combinationCount(values)).toBe(4);
    const rows = generateCombinations(project, values);
    expect(rows).toHaveLength(4);
    expect(new Set(rows.map(row => row.id)).size).toBe(4);
    expect(new Set(rows.map(row => row.name)).size).toBe(4);
    expect(rows[0].tags).toEqual({ utm_source: 'qr', location: 'Парк', creative: 'Афиша' });
  });
  it('enforces the project limit including existing rows before allocation', () => {
    const project = createProject('Тест', 'https://example.org/');
    const values = { location: Array.from({ length: 500 }, (_, index) => `place${index}`).join(',') };
    expect(() => generateCombinations(project, values)).toThrow(/500/);
    expect(combinationCount({ location: '', creative: '' })).toBe(1);
  });
  it('accepts custom fields, refuses duplicate keys and keeps SVG filenames unique and safe', () => {
    const project = createProject('Тест', 'https://example.org/');
    const field = validateField({ key: 'district', label: 'Район' }, project.fields);
    project.fields.push(field);
    const row = validateRow(project, { ...project.rows[0], name: '=bad/../../name', tags: { district: 'Центр' } });
    expect(fileName(row)).not.toContain('/');
    expect(fileName(row)).not.toContain('..');
    expect(() => validateField(field, project.fields)).toThrow(/уже/);
    expect(() => validateField({ key: '__proto__', label: 'X' }, project.fields)).toThrow();
  });
});

describe('read-only sharing snapshots', () => {
  it('round-trips Unicode and stays unchanged when the original project is edited', () => {
    const project = createProject('Город — лето', 'https://example.org/?a=1#hello');
    const hash = encodeShare(project);
    const snapshot = decodeShare(hash.slice('#/share/'.length));
    expect(snapshot).toEqual(project);
    project.name = 'Новое имя';
    project.destination = 'https://changed.example/';
    expect(snapshot.name).toBe('Город — лето');
    expect(snapshot.destination).toBe('https://example.org/?a=1#hello');
  });
  it('rejects damaged links, unsafe URLs and duplicate QR IDs', () => {
    expect(() => decodeShare('not-a-project')).toThrow();
    const project = createProject('Тест', 'https://example.org/');
    expect(() => parseProject({ ...project, destination: 'javascript:alert(1)' })).toThrow();
    expect(() => parseProject({ ...project, rows: [project.rows[0], project.rows[0]] })).toThrow();
  });
  it('fits a representative 500-QR project in a snapshot link', () => {
    const project = createProject('Кампания', 'https://example.org/', false);
    project.rows = generateCombinations(project, { location: Array.from({ length: 100 }, (_, i) => `Локация ${i}`).join(','), creative: 'А,Б,В,Г,Д' });
    const hash = encodeShare(project);
    expect(hash.length).toBeLessThan(100_000);
    expect(decodeShare(hash.slice(8)).rows).toHaveLength(500);
  });
});
