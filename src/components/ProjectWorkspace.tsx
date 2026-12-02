import { useMemo, useState } from 'react';
import { Button, Dialog, Input } from 'ic-kit';
import { encodeShare, finalUrl, MAX_QRS, newId, type Project, type QRRow, type TagField, validateDestination, validateName, validateRow } from '../domain';
import { saveProject } from '../storage';
import { downloadArchive, downloadSvg } from '../export';
import { formatDate } from '../App';
import { Generator } from './Generator';
import { ErrorMessage, Notice } from './Feedback';
import { QRPreview } from './QRPreview';
import { QRTable } from './QRTable';
import { RowEditor } from './RowEditor';
import { UiIcon } from './UiIcon';

type Tab = 'codes' | 'analytics' | 'settings';

export function ProjectWorkspace({ project, readOnly, notify, onDelete }: { project: Project; readOnly: boolean; notify: (message: string) => void; onDelete: () => void }) {
  const [tab, setTab] = useState<Tab>('codes');
  const [generator, setGenerator] = useState(!readOnly && !project.rows.length);
  const [drafts, setDrafts] = useState<QRRow[] | null>(null);
  const [editing, setEditing] = useState<QRRow | null>(null);
  const [selected, setSelected] = useState(new Set<string>());
  const [search, setSearch] = useState('');
  const [filterKey, setFilterKey] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [focusedId, setFocusedId] = useState('');
  const [error, setError] = useState('');
  const [exportState, setExportState] = useState<{ done: number; total: number } | null>(null);
  const [shareUrl, setShareUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const rows = drafts ?? project.rows;
  const filtered = useMemo(() => rows.filter(row => {
    const text = `${row.name} ${Object.values(row.tags).join(' ')} ${finalUrl(project, row)}`.toLocaleLowerCase('ru');
    return text.includes(search.toLocaleLowerCase('ru').trim()) && (!filterKey || !filterValue || row.tags[filterKey] === filterValue);
  }), [rows, project, search, filterKey, filterValue]);
  const filterOptions = [...new Set(rows.map(row => row.tags[filterKey]).filter(Boolean))].sort();
  const focused = rows.find(row => row.id === focusedId) || filtered[0] || rows[0];
  const exportRows = selected.size ? rows.filter(row => selected.has(row.id)) : filtered;

  const commit = (next: Project, message: string) => {
    try {
      setError('');
      saveProject(next);
      notify(message);
      return true;
    } catch (error) { setError(error instanceof Error ? error.message : 'Изменения не сохранены.'); return false; }
  };
  const changeFields = (fields: TagField[]) => { commit({ ...project, fields }, 'Поле добавлено'); };
  const generate = (newRows: QRRow[]) => {
    setDrafts(newRows); setGenerator(false); setSelected(new Set()); setSearch(''); setFilterKey(''); setFilterValue('');
  };
  const saveDrafts = () => {
    if (!drafts?.length) return;
    try {
      if (project.rows.length + drafts.length > MAX_QRS) throw new Error('Превышен лимит 500 QR на проект.');
      const validated = drafts.map(row => validateRow(project, row));
      if (commit({ ...project, rows: [...project.rows, ...validated] }, `Сохранено QR-кодов: ${validated.length}`)) {
        setDrafts(null); setSelected(new Set()); setSearch('');
      }
    } catch (error) { setError(error instanceof Error ? error.message : 'Проверьте строки.'); }
  };
  const saveRow = (row: QRRow) => {
    if (drafts) { setDrafts(drafts.map(item => item.id === row.id ? row : item)); setEditing(null); }
    else if (commit({ ...project, rows: project.rows.some(item => item.id === row.id) ? project.rows.map(item => item.id === row.id ? row : item) : [...project.rows, row] }, 'QR-код сохранён. Скачайте обновлённый SVG')) setEditing(null);
  };
  const remove = (row: QRRow) => {
    if (drafts) setDrafts(drafts.filter(item => item.id !== row.id));
    else commit({ ...project, rows: project.rows.filter(item => item.id !== row.id) }, 'QR-код удалён из проекта. Скачанные файлы продолжают работать');
    setSelected(previous => new Set([...previous].filter(id => id !== row.id)));
  };
  const duplicate = (row: QRRow) => {
    if (project.rows.length + (drafts?.length || 0) >= MAX_QRS) { setError('В проекте может быть не больше 500 QR.'); return; }
    const names = new Set(rows.map(item => item.name));
    const base = row.name.slice(0, 130);
    let name = `${base} (копия)`;
    let suffix = 2;
    while (names.has(name)) name = `${base} (копия ${suffix++})`;
    const copy = { ...row, id: newId(), name, tags: { ...row.tags } };
    if (drafts) setDrafts([...drafts, copy]);
    else commit({ ...project, rows: [...project.rows, copy] }, 'Строка скопирована');
  };
  const svg = async (row: QRRow) => {
    try { await downloadSvg(project, row); notify('SVG подготовлен к скачиванию'); }
    catch { setError('Не удалось создать SVG. Проверьте длину итоговой ссылки и повторите.'); }
  };
  const archive = async () => {
    const snapshot = { ...project, fields: project.fields.map(f => ({ ...f })) };
    const selectedRows = [...exportRows];
    setExportState({ done: 0, total: selectedRows.length }); setError('');
    try {
      await downloadArchive(snapshot, selectedRows, done => setExportState({ done, total: selectedRows.length }));
      notify(`Архив готов: ${selectedRows.length} SVG и index.xlsx`);
    } catch { setError('Не удалось собрать архив. Попробуйте скачать меньше QR за один раз.'); }
    finally { setExportState(null); }
  };
  const share = () => {
    try {
      const base = `${window.location.origin}${window.location.pathname}`;
      setShareUrl(`${base}${encodeShare(project)}`);
    } catch (error) { setError(error instanceof Error ? error.message : 'Не удалось создать ссылку.'); }
  };
  const copyShare = async () => {
    try { await navigator.clipboard.writeText(shareUrl); notify('Ссылка на снимок скопирована'); }
    catch { notify('Выделите и скопируйте ссылку из поля вручную'); }
  };

  return <>
    <div className="breadcrumb"><a href="#/">Мои проекты</a><UiIcon name="chevron" width="14" height="14" /><span>{readOnly ? 'Общий доступ' : project.name}</span></div>
    <header className="project-heading"><div><h1>{project.name}</h1><a className="destination-label" href={project.destination} target="_blank" rel="noreferrer"><UiIcon name="link" width="16" height="16" /><span>{project.destination}</span><UiIcon name="external" width="14" height="14" /></a></div><div className="heading-actions">{!readOnly && <Button variant="outlined" color="neutral" onClick={share} startIcon={<UiIcon name="link" />} disabled={Boolean(drafts)}>Поделиться</Button>}<Button variant="contained" onClick={archive} startIcon={<UiIcon name="download" />} disabled={!exportRows.length || Boolean(exportState) || Boolean(drafts)}>{exportState ? `Готовим ${exportState.done} / ${exportState.total}` : 'Скачать архив'}</Button></div></header>
    {readOnly ? <Notice title="Проект доступен для просмотра">Это снимок от {formatDate(project.updatedAt)}. Можно проверить ссылки и скачать QR-коды. Последующие изменения автора сюда не попадут.</Notice> : <div className="tabs" role="tablist" aria-label="Разделы проекта">{([{ id: 'codes', label: 'QR-коды', icon: 'projects' }, { id: 'analytics', label: 'Статистика', icon: 'chart' }, { id: 'settings', label: 'Настройки', icon: 'settings' }] as const).map(item => <button key={item.id} type="button" role="tab" id={`tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={event => {
      const tabs: Tab[] = ['codes', 'analytics', 'settings'];
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        const next = event.key === 'Home' ? 'codes' : event.key === 'End' ? 'settings' : tabs[(tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : 2)) % 3];
        setTab(next); document.getElementById(`tab-${next}`)?.focus();
      }
    }}><UiIcon name={item.icon} width="18" height="18" />{item.label}{item.id === 'codes' && <span className="tab-count">{project.rows.length}</span>}</button>)}</div>}
    <ErrorMessage message={error} />
    {tab === 'codes' && <div role={readOnly ? undefined : 'tabpanel'} id="panel-codes" aria-labelledby={readOnly ? undefined : 'tab-codes'}>
      {generator && <Generator project={project} onGenerate={generate} onFields={changeFields} onCancel={() => setGenerator(false)} />}
      {drafts && <div className="draft-banner"><div><strong>Проверьте комбинации перед сохранением</strong><p>{drafts.length} QR. Нажмите на название, чтобы изменить строку.</p></div><div className="form-actions"><Button variant="text" color="neutral" onClick={() => { setDrafts(null); setSelected(new Set()); }}>Отменить</Button><Button variant="outlined" onClick={() => { if (drafts.length + project.rows.length < MAX_QRS) setDrafts([...drafts, { id: newId(), name: `QR ${drafts.length + 1}`, tags: {}, destination: null }]); }} disabled={drafts.length + project.rows.length >= MAX_QRS}>Добавить строку</Button><Button variant="contained" onClick={saveDrafts} disabled={!drafts.length}>Сохранить {drafts.length} QR</Button></div></div>}
      {!generator && <div className="codes-layout"><section className="codes-section" aria-labelledby="codes-heading"><div className="section-heading"><div><h2 id="codes-heading">{drafts ? 'Комбинации' : 'QR-коды'} <span className="heading-count">{rows.length}</span></h2><p>{drafts ? 'Пока не сохранены в проект' : 'Каждая строка — отдельная ссылка и свой SVG.'}</p></div>{!readOnly && !drafts && <Button variant="outlined" color="neutral" startIcon={<UiIcon name="plus" />} onClick={() => setGenerator(true)} disabled={project.rows.length >= MAX_QRS}>Добавить QR</Button>}</div>
        {rows.length > 0 ? <><div className="table-toolbar"><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Название, метка или ссылка" aria-label="Поиск QR-кодов" startIcon={<UiIcon name="search" width="18" height="18" />} fullWidth /><select className="native-select" value={filterKey} onChange={event => { setFilterKey(event.target.value); setFilterValue(''); }} aria-label="Поле для фильтра"><option value="">Все метки</option>{project.fields.map(field => <option key={field.key} value={field.key}>{field.label}</option>)}</select>{filterKey && <select className="native-select" value={filterValue} onChange={event => setFilterValue(event.target.value)} aria-label="Значение метки"><option value="">Все значения</option>{filterOptions.map(value => <option key={value}>{value}</option>)}</select>}</div>
        {filtered.length ? <QRTable project={project} rows={filtered} selected={selected} setSelected={setSelected} readOnly={readOnly} edit={row => { setEditing(row); setFocusedId(row.id); }} download={svg} remove={remove} duplicate={duplicate} canDuplicate={project.rows.length + (drafts?.length || 0) < MAX_QRS} /> : <div className="inline-empty"><p>По этим условиям QR-кодов нет.</p><Button variant="text" onClick={() => { setSearch(''); setFilterKey(''); setFilterValue(''); }}>Сбросить фильтры</Button></div>}
        {!drafts && <div className="export-hint"><UiIcon name="file" width="16" height="16" /><span>{selected.size ? `Выбрано ${selected.size} QR` : `В архив попадут ${filtered.length} QR`} · SVG + таблица index.xlsx</span></div>}</> : <div className="inline-empty"><h3>Добавьте первый QR-код</h3><p>Один QR без меток или набор для разных локаций и размещений.</p>{!readOnly && <div className="form-actions"><Button variant="contained" onClick={() => setGenerator(true)}>Создать набор</Button><Button variant="outlined" onClick={() => setEditing({ id: newId(), name: 'Без меток', tags: {}, destination: null })}>Один QR без меток</Button></div>}</div>}
      </section><aside className="preview-panel"><div className="section-heading"><h2>Предпросмотр</h2><span className="quiet-tag">SVG</span></div><QRPreview url={focused ? finalUrl(project, focused) : null} name={focused?.name} />{focused && <><strong className="preview-name">{focused.name}</strong><p className="preview-url">{finalUrl(project, focused)}</p><Button variant="outlined" color="neutral" startIcon={<UiIcon name="download" />} onClick={() => svg(focused)}>Скачать SVG</Button></>}<div className="preview-note">Прямой QR-код. После изменения ссылки скачайте изображение заново.</div></aside></div>}
      {!readOnly && !generator && <p className="storage-footnote">Проект сохранён в этом браузере. Для передачи используйте «Поделиться» или скачайте архив.</p>}
    </div>}
    {tab === 'analytics' && !readOnly && <section role="tabpanel" id="panel-analytics" aria-labelledby="tab-analytics" className="analytics-empty"><div className="analytics-illustration"><UiIcon name="chart" width="48" height="48" /></div><h2>Статистика требует сервера</h2><p>Сейчас QR-коды ведут прямо на целевые страницы. GitHub Pages не видит эти переходы и не может посчитать сканирования.</p><Notice>UTM-метки остаются в ссылках. Если на целевом сайте подключена аналитика, переходы можно отслеживать там.</Notice><Button variant="outlined" color="neutral" onClick={() => setTab('codes')}>Вернуться к QR-кодам</Button></section>}
    {tab === 'settings' && !readOnly && <section role="tabpanel" id="panel-settings" aria-labelledby="tab-settings"><Settings key={`${project.id}-${project.updatedAt}`} project={project} onSave={(name, destination) => commit({ ...project, name, destination }, 'Настройки сохранены. Скачайте QR-коды заново')} onDelete={() => setConfirmDelete(true)} /></section>}
    {editing && <RowEditor key={editing.id} project={project} row={editing} readOnly={readOnly} close={() => setEditing(null)} save={saveRow} />}
    <Dialog open={Boolean(shareUrl)} onClose={() => setShareUrl('')} title="Поделиться проектом" subtitle="Просмотр и скачивание без редактирования" icon={false} width="md"><div className="share-body"><Notice>Ссылка содержит текущий снимок: QR-коды, метки и адреса. Если измените проект, отправьте новую ссылку.</Notice><label className="textarea-label" htmlFor="share-link">Ссылка на снимок проекта</label><textarea id="share-link" className="share-textarea" value={shareUrl} readOnly onFocus={event => event.target.select()} rows={3} /><p className="muted">Любой получатель увидит содержимое проекта. Не передавайте ссылки с конфиденциальными данными.</p><div className="dialog-actions"><a className="text-link" href={shareUrl} target="_blank" rel="noreferrer">Открыть просмотр</a><Button variant="contained" onClick={copyShare} startIcon={<UiIcon name="copy" />}>Копировать ссылку</Button></div></div></Dialog>
    <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Удалить проект из браузера?" icon={false}><p>Проект «{project.name}» исчезнет из списка. Скачанные QR и ранее отправленные снимки продолжат работать.</p><div className="dialog-actions"><Button variant="outlined" color="neutral" onClick={() => setConfirmDelete(false)}>Отмена</Button><Button variant="contained" onClick={onDelete}>Удалить проект</Button></div></Dialog>
  </>;
}

function Settings({ project, onSave, onDelete }: { project: Project; onSave: (name: string, destination: string) => boolean; onDelete: () => void }) {
  const [name, setName] = useState(project.name);
  const [destination, setDestination] = useState(project.destination);
  const [error, setError] = useState('');
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const next = { ...project, destination: validateDestination(destination) };
      for (const row of project.rows) finalUrl(next, row);
      setError(''); onSave(validateName(name), next.destination);
    } catch (error) { setError(error instanceof Error ? error.message : 'Проверьте адрес.'); }
  };
  return <div className="settings-layout"><div className="settings-copy"><h2>Основное</h2><p>Общий адрес используется для всех QR, у которых нет индивидуальной ссылки.</p></div><form className="settings-form" onSubmit={submit}><Input label="Название проекта" value={name} onChange={event => setName(event.target.value)} fullWidth maxLength={160} /><Input label="Целевой адрес" value={destination} onChange={event => setDestination(event.target.value)} fullWidth maxLength={4000} inputMode="url" /><Notice>При изменении адреса QR-изображения обновятся. Уже скачанные файлы и отправленные снимки сохранят старые ссылки.</Notice><ErrorMessage message={error} /><Button type="submit" variant="contained">Сохранить изменения</Button></form><div className="settings-copy"><h2>Хранение</h2><p>Проект находится только в этом браузере. Очистка данных сайта удалит его.</p></div><div className="settings-danger"><p>Скачайте архив перед удалением проекта.</p><Button variant="outlined" color="neutral" onClick={onDelete} startIcon={<UiIcon name="trash" />}>Удалить проект</Button></div></div>;
}
