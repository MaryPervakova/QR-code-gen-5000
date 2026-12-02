import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import ExcelJS from 'exceljs';
import { createProject, fileName, finalUrl, generateCombinations } from './domain';
import { buildArchive } from './export';

describe('ZIP export', () => {
  it('builds the full supported 500-QR archive', async () => {
    const project = createProject('Большой набор', 'https://example.org/', false);
    project.rows = generateCombinations(project, { location: Array.from({ length: 100 }, (_, i) => `Локация ${i}`).join(','), creative: 'А,Б,В,Г,Д' });
    const files = unzipSync(await buildArchive(project, project.rows));
    expect(Object.keys(files).filter(name => name.endsWith('.svg'))).toHaveLength(500);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(new Uint8Array(files['index.xlsx']).buffer);
    expect(workbook.getWorksheet('QR-коды')!.rowCount).toBe(501);
  }, 20_000);

  it('exports the chosen SVGs and an XLSX index with exact tags, filenames and full hyperlinks', async () => {
    const project = createProject('Кампания', 'https://example.org/page?existing=yes#anchor', false);
    project.rows = generateCombinations(project, { utm_source: 'qr', location: 'Парк, Метро', creative: 'Афиша' });
    project.rows[0].name = '=HYPERLINK("https://bad.example")';
    const rows = [project.rows[0]];
    const files = unzipSync(await buildArchive(project, rows));
    expect(Object.keys(files)).toEqual(expect.arrayContaining([fileName(rows[0]), 'index.xlsx', 'Прочитать.txt']));
    expect(Object.keys(files).filter(name => name.endsWith('.svg'))).toHaveLength(1);
    expect(strFromU8(files[fileName(rows[0])])).toContain('<svg');
    expect(strFromU8(files[fileName(rows[0])])).toContain('#ffffff');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(new Uint8Array(files['index.xlsx']).buffer);
    const sheet = workbook.getWorksheet('QR-коды')!;
    expect(sheet.rowCount).toBe(2);
    expect(sheet.getCell('A2').value).toBe(rows[0].name);
    expect(sheet.getCell('A2').type).toBe(ExcelJS.ValueType.String);
    expect(sheet.getCell('B2').value).toEqual({ text: fileName(rows[0]), hyperlink: fileName(rows[0]) });
    const link = sheet.getRow(2).getCell(project.fields.length + 3).value;
    expect(link).toEqual({ text: finalUrl(project, rows[0]), hyperlink: finalUrl(project, rows[0]) });
    expect(sheet.getCell('H2').value).toBe('Парк');
    expect(sheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
  });
});
