import { useMemo, useState } from 'react';
import { Button, Input } from 'ic-kit';
import { combinationCount, generateCombinations, MAX_QRS, type Project, type QRRow, type TagField, validateField } from '../domain';
import { ErrorMessage } from './Feedback';
import { UiIcon } from './UiIcon';

export function Generator({ project, onGenerate, onFields, onCancel }: { project: Project; onGenerate: (rows: QRRow[]) => void; onFields: (fields: TagField[]) => void; onCancel: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({ utm_source: 'qr', utm_medium: 'offline' });
  const [custom, setCustom] = useState(false);
  const [customKey, setCustomKey] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [error, setError] = useState('');
  const count = useMemo(() => combinationCount(values), [values]);
  const remaining = MAX_QRS - project.rows.length;
  const tooMany = count > remaining;
  const generate = (event: React.FormEvent) => {
    event.preventDefault();
    try { setError(''); onGenerate(generateCombinations(project, values)); }
    catch (error) { setError(error instanceof Error ? error.message : 'Проверьте значения меток.'); }
  };
  const addField = () => {
    try {
      const field = validateField({ key: customKey.trim(), label: customLabel }, project.fields);
      onFields([...project.fields, field]);
      setCustom(false); setCustomKey(''); setCustomLabel(''); setError('');
    } catch (error) { setError(error instanceof Error ? error.message : 'Не удалось добавить поле.'); }
  };
  return <section className="generator" aria-labelledby="generator-heading">
    <div className="section-heading"><div><h2 id="generator-heading">Создать набор с метками</h2><p>Несколько значений разделяйте запятой. Создадим QR для каждой комбинации.</p></div><button className="icon-button" onClick={onCancel} aria-label="Закрыть генератор"><UiIcon name="close" /></button></div>
    <form onSubmit={generate}>
      <div className="fields-grid">{project.fields.map(field => <Input key={field.key} label={field.label} helperText={field.key} value={values[field.key] || ''} onChange={event => { setValues(previous => ({ ...previous, [field.key]: event.target.value })); setError(''); }} placeholder={field.key === 'location' ? 'Парк, метро, остановка' : field.key === 'creative' ? 'Плакат, афиша' : field.key === 'placement' ? 'Стенд, витрина' : field.key === 'utm_campaign' ? 'summer_2026' : 'Необязательно'} fullWidth maxLength={10_000} />)}</div>
      {custom ? <div className="custom-field"><Input label="Название поля" value={customLabel} onChange={event => setCustomLabel(event.target.value)} placeholder="Например, район" maxLength={60} fullWidth /><Input label="Ключ в ссылке" value={customKey} onChange={event => setCustomKey(event.target.value)} placeholder="district" helperText="Латиница, цифры, подчёркивание" maxLength={40} fullWidth /><Button type="button" variant="outlined" onClick={addField}>Добавить</Button><button className="icon-button" type="button" aria-label="Отменить добавление поля" onClick={() => setCustom(false)}><UiIcon name="close" /></button></div> : <Button type="button" variant="text" color="neutral" startIcon={<UiIcon name="plus" />} onClick={() => setCustom(true)} disabled={project.fields.length >= 20}>Своё поле</Button>}
      <ErrorMessage message={error} />
      <div className="generator-footer"><div aria-live="polite"><strong className={tooMany ? 'negative' : ''}>{Number.isFinite(count) ? count.toLocaleString('ru-RU') : 'Слишком много'} {count === 1 ? 'комбинация' : 'комбинаций'}</strong><span className="muted">Можно добавить ещё {remaining} QR</span></div><div className="form-actions"><Button variant="text" color="neutral" type="button" onClick={onCancel}>Отмена</Button><Button variant="contained" type="submit" disabled={tooMany}>Проверить комбинации</Button></div></div>
      {tooMany && <p className="form-error" role="alert">В проекте может быть не больше 500 QR. Уберите часть значений или создайте ещё один проект.</p>}
    </form>
  </section>;
}
