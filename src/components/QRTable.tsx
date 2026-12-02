import { useEffect, useState } from 'react';
import { Button } from 'ic-kit';
import { finalUrl, type Project, type QRRow } from '../domain';
import { UiIcon } from './UiIcon';

export function QRTable({ project, rows, selected, setSelected, readOnly, edit, download, remove, duplicate, canDuplicate }: {
  project: Project; rows: QRRow[]; selected: Set<string>; setSelected: (selected: Set<string>) => void;
  readOnly: boolean; edit: (row: QRRow) => void; download: (row: QRRow) => void; remove: (row: QRRow) => void;
  duplicate: (row: QRRow) => void; canDuplicate: boolean;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const totalPages = Math.max(Math.ceil(rows.length / pageSize), 1);
  useEffect(() => setPage(1), [rows]);
  const actualPage = Math.min(page, totalPages);
  const visible = rows.slice((actualPage - 1) * pageSize, actualPage * pageSize);
  const allSelected = rows.length > 0 && rows.every(row => selected.has(row.id));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };
  return <>
    <div className="table-scroll qr-table-scroll" role="region" aria-label="Таблица QR-кодов" tabIndex={0}><table className="qr-table"><thead><tr>
      <th className="checkbox-cell"><label className="checkbox-hit"><input type="checkbox" aria-label="Выбрать все найденные QR-коды" checked={allSelected} ref={node => { if (node) node.indeterminate = !allSelected && rows.some(row => selected.has(row.id)); }} onChange={() => { const next = new Set(selected); rows.forEach(row => allSelected ? next.delete(row.id) : next.add(row.id)); setSelected(next); }} /></label></th>
      <th>Название QR</th><th>Локация</th><th>Креатив / размещение</th><th>Итоговая ссылка</th><th><span className="sr-only">Действия</span></th>
    </tr></thead><tbody>{visible.map(row => {
      const tags = Object.entries(row.tags);
      const target = finalUrl(project, row);
      return <tr key={row.id} className={selected.has(row.id) ? 'selected-row' : ''}>
        <td className="checkbox-cell"><label className="checkbox-hit"><input type="checkbox" aria-label={`Выбрать ${row.name}`} checked={selected.has(row.id)} onChange={() => toggle(row.id)} /></label></td>
        <td className="qr-name-cell"><button className="row-name" onClick={() => edit(row)}>{row.name}</button><span className="table-subline">{tags.length ? `${tags.length} ${tags.length === 1 ? 'метка' : tags.length < 5 ? 'метки' : 'меток'}` : 'Без меток'}{row.destination ? ' · Свой адрес' : ''}</span></td>
        <td>{row.tags.location || <span className="muted">—</span>}</td>
        <td>{row.tags.creative || <span className="muted">—</span>}{row.tags.placement && <span className="table-subline">{row.tags.placement}</span>}</td>
        <td className="target-cell"><a href={target} target="_blank" rel="noreferrer" title={target}><span className="truncate">{target.replace(/^https?:\/\//, '')}</span><UiIcon name="external" width="14" height="14" /></a></td>
        <td><div className="row-actions"><button className="icon-button" onClick={() => download(row)} aria-label={`Скачать SVG ${row.name}`} title="Скачать SVG"><UiIcon name="download" /></button>{!readOnly && <><button className="icon-button" onClick={() => duplicate(row)} aria-label={`Копировать QR ${row.name}`} title="Копировать строку" disabled={!canDuplicate}><UiIcon name="copy" /></button><button className="icon-button" onClick={() => remove(row)} aria-label={`Удалить QR ${row.name}`} title="Удалить QR"><UiIcon name="trash" /></button></>}</div></td>
      </tr>;
    })}</tbody></table></div>
    <div className="table-footer"><span>{rows.length ? `${(actualPage - 1) * pageSize + 1}–${Math.min(actualPage * pageSize, rows.length)} из ${rows.length}` : 'Нет совпадений'}</span>{totalPages > 1 && <div className="pagination"><Button variant="text" color="neutral" onClick={() => setPage(actualPage - 1)} disabled={actualPage === 1}>Назад</Button><span aria-live="polite">{actualPage} / {totalPages}</span><Button variant="text" color="neutral" onClick={() => setPage(actualPage + 1)} disabled={actualPage === totalPages}>Далее</Button></div>}{selected.size > 0 && <button className="text-link" onClick={() => setSelected(new Set())}>Снять выбор ({selected.size})</button>}</div>
  </>;
}
