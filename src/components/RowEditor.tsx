import { useState } from 'react';
import { Button, Dialog, Input } from 'ic-kit';
import { finalUrl, type Project, type QRRow, validateRow } from '../domain';
import { ErrorMessage } from './Feedback';
import { QRPreview } from './QRPreview';
import { UiIcon } from './UiIcon';

export function RowEditor({ project, row, readOnly, close, save }: { project: Project; row: QRRow; readOnly: boolean; close: () => void; save: (row: QRRow) => void }) {
  const [draft, setDraft] = useState<QRRow>({ ...row, tags: { ...row.tags } });
  const [error, setError] = useState('');
  let target: string | null = null;
  try { target = finalUrl(project, draft); } catch { /* Validation is shown on save. */ }
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    try { save(validateRow(project, draft)); }
    catch (error) { setError(error instanceof Error ? error.message : 'Проверьте значения.'); }
  };
  return <Dialog open onClose={close} title={readOnly ? row.name : 'Редактировать QR-код'} subtitle={readOnly ? 'Просмотр меток и итоговой ссылки' : 'Изменение ссылки или меток создаст новое QR-изображение'} icon={false} width="md" className="row-dialog">
    <form onSubmit={submit}>
      <div className="row-editor-main"><QRPreview url={target} name={draft.name} compact /><div className="editor-primary"><Input label="Название QR-кода" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} maxLength={160} fullWidth readOnly={readOnly} /><Input label="Индивидуальная ссылка" placeholder={project.destination} helperText="Пустое поле — общий адрес проекта" value={draft.destination || ''} onChange={event => setDraft({ ...draft, destination: event.target.value || null })} maxLength={4000} fullWidth readOnly={readOnly} /></div></div>
      <div className="fields-grid row-fields">{project.fields.map(field => <Input key={field.key} label={field.label} helperText={field.key} value={draft.tags[field.key] || ''} onChange={event => setDraft({ ...draft, tags: { ...draft.tags, [field.key]: event.target.value } })} maxLength={300} fullWidth readOnly={readOnly} />)}</div>
      {target && <div className="final-url"><span>Итоговая ссылка</span><a href={target} target="_blank" rel="noreferrer">{target}<UiIcon name="external" width="14" height="14" /></a></div>}
      <ErrorMessage message={error} />
      <div className="dialog-actions"><Button type="button" variant="outlined" color="neutral" onClick={close}>{readOnly ? 'Закрыть' : 'Отмена'}</Button>{!readOnly && <Button type="submit" variant="contained">Сохранить изменения</Button>}</div>
    </form>
  </Dialog>;
}
