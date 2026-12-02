import { fileName, finalUrl, type Project, type QRRow } from './domain';

export async function qrSvg(url: string): Promise<string> {
  const QRCode = await import('qrcode');
  return QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4, width: 512, color: { dark: '#000000', light: '#ffffff' } });
}

export function downloadBlob(data: Blob, name: string): void {
  const url = URL.createObjectURL(data);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Safari needs the object URL to remain alive after the synthetic click.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadSvg(project: Project, row: QRRow): Promise<void> {
  downloadBlob(new Blob([await qrSvg(finalUrl(project, row))], { type: 'image/svg+xml;charset=utf-8' }), fileName(row));
}

export async function buildArchive(project: Project, rows: QRRow[], onProgress: (done: number) => void = () => {}): Promise<Uint8Array> {
  if (!rows.length || rows.length > 500) throw new Error('Выберите от 1 до 500 QR-кодов.');
  const [{ default: ExcelJS }, { strToU8, zip }] = await Promise.all([import('exceljs'), import('fflate')]);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QR 5000';
  const sheet = workbook.addWorksheet('QR-коды', { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
  sheet.columns = [
    { header: 'Название QR', key: 'name', width: 32 },
    { header: 'Файл SVG', key: 'file', width: 48 },
    ...project.fields.map(field => ({ header: `${field.label} (${field.key})`, key: field.key, width: 25 })),
    { header: 'Ссылка в QR (итоговая)', key: 'url', width: 80 },
  ];
  const files: Record<string, Uint8Array> = {};
  for (const [index, row] of rows.entries()) {
    const url = finalUrl(project, row);
    const filename = fileName(row);
    files[filename] = strToU8(await qrSvg(url));
    const excelRow = sheet.addRow([row.name, { text: filename, hyperlink: filename }, ...project.fields.map(field => row.tags[field.key] || ''), { text: url, hyperlink: url }]);
    excelRow.alignment = { vertical: 'top', wrapText: true };
    for (const column of [2, project.fields.length + 3]) excelRow.getCell(column).font = { color: { argb: 'FF165F50' }, underline: true };
    onProgress(index + 1);
    if (index % 10 === 0) await new Promise(resolve => globalThis.setTimeout(resolve, 0));
  }
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: project.fields.length + 3 } };
  sheet.getRow(1).height = 36;
  sheet.getRow(1).eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF283C46' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
  files['index.xlsx'] = new Uint8Array(await workbook.xlsx.writeBuffer());
  files['Прочитать.txt'] = strToU8(`Проект: ${project.name}\nЭкспорт: ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} (Москва)\n\nSVG содержат прямые итоговые ссылки. В index.xlsx указаны метки, имена файлов и полные адреса.\nЭто статическое демо: смена ссылки меняет QR-изображение. Уже скачанные QR не обновляются.\nДля перехода по ссылке на SVG из Excel сначала распакуйте весь архив в одну папку.\n`);
  return new Promise((resolve, reject) => zip(files, { level: 6 }, (error, data) => error ? reject(error) : resolve(data)));
}

export async function downloadArchive(project: Project, rows: QRRow[], onProgress?: (done: number) => void) {
  const bytes = await buildArchive(project, rows, onProgress);
  const safeName = project.name.replace(/[\\/:*?"<>|]/g, '-').slice(0, 90) || 'QR';
  downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }), `${safeName}.zip`);
}
