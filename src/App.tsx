import { useEffect, useMemo, useState } from 'react';
import { Button, Dialog, Input } from 'ic-kit';
import { createProject, decodeShare, type Project, validateDestination } from './domain';
import { loadProjects, removeProject, saveProject, STORAGE_EVENT } from './storage';
import { ProductMark, UiIcon } from './components/UiIcon';
import { Notice, Toast } from './components/Feedback';
import { QRPreview } from './components/QRPreview';
import { ProjectWorkspace } from './components/ProjectWorkspace';

function readStore() {
  try { return { projects: loadProjects(), error: '' }; }
  catch (error) { return { projects: [] as Project[], error: error instanceof Error ? error.message : 'Хранилище браузера недоступно.' }; }
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Moscow' }).format(new Date(value));
}

export default function App() {
  const [store, setStore] = useState(readStore);
  const [route, setRoute] = useState(window.location.hash || '#/');
  const [help, setHelp] = useState(false);
  const [toast, setToast] = useState<{ message: string; action?: { label: string; run: () => void } } | null>(null);
  useEffect(() => {
    const changeRoute = () => { setRoute(window.location.hash || '#/'); window.scrollTo({ top: 0 }); };
    const refresh = () => setStore(readStore());
    window.addEventListener('hashchange', changeRoute);
    window.addEventListener('storage', refresh);
    window.addEventListener(STORAGE_EVENT, refresh);
    return () => {
      window.removeEventListener('hashchange', changeRoute);
      window.removeEventListener('storage', refresh);
      window.removeEventListener(STORAGE_EVENT, refresh);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), toast.action ? 12_000 : 5_000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const share = useMemo(() => {
    if (!route.startsWith('#/share/')) return null;
    try { return { project: decodeShare(route.slice(8)), error: '' }; }
    catch (error) { return { project: null, error: error instanceof Error ? error.message : 'Не удалось открыть ссылку.' }; }
  }, [route]);
  const projectId = route.startsWith('#/project/') ? route.split('/')[2] : null;
  const project = share?.project || store.projects.find(item => item.id === projectId);
  const notify = (message: string) => setToast({ message });
  const create = (name: string, url: string, withQR: boolean) => {
    const project = saveProject(createProject(name, url, withQR));
    window.location.hash = `#/project/${project.id}`;
    notify(withQR ? 'Проект и QR-код сохранены в браузере' : 'Проект создан. Добавьте метки');
  };
  const deleteProject = (project: Project) => {
    try {
      removeProject(project.id);
      window.location.hash = '#/';
      setToast({ message: `Проект «${project.name}» удалён`, action: { label: 'Отменить', run: () => { saveProject(project); setToast(null); } } });
    } catch (error) { notify(error instanceof Error ? error.message : 'Не удалось удалить проект.'); }
  };

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>К содержимому</a>
    <aside className="sidebar">
      <a href="#/" className="brand" aria-label="QR 5000 — на главную"><ProductMark /><span>QR <b>5000</b></span></a>
      <nav aria-label="Основная навигация">
        <a href="#/" className={`nav-item ${!project && !share ? 'is-active' : ''}`}><UiIcon name="projects" /><span>Мои проекты</span><span className="nav-count">{store.projects.length}</span></a>
        {project && !share && <div className="current-project"><span className="nav-caption">Открытый проект</span><a href={`#/project/${project.id}`} className="nav-item is-active"><UiIcon name="link" /><span className="truncate">{project.name}</span></a></div>}
      </nav>
      <div className="sidebar-bottom">
        <button className="nav-item" aria-label="Как это работает" onClick={() => setHelp(true)}><UiIcon name="help" /><span>Как это работает</span></button>
        <a href="https://github.com/MaryPervakova/QR-code-gen-5000" target="_blank" rel="noreferrer" className="source-link">Исходный код <UiIcon name="external" width="14" height="14" /></a>
        <span className="sidebar-footnote">Сделано с IC kit</span>
      </div>
    </aside>
    <div className="main-wrap">
      <div className="topbar"><span>{project ? 'Рабочее пространство' : 'QR-коды и метки'}</span><button className="demo-badge" onClick={() => setHelp(true)}><span className="status-dot" />Статическое демо</button></div>
      <main id="main-content" className="workspace" tabIndex={-1}>
        {store.error && <div className="storage-alert" role="alert">{store.error} Не очищайте данные сайта: сохранённые проекты могут находиться в хранилище.</div>}
        {share?.error ? <div className="error-page"><UiIcon name="link" /><h1>Не удалось открыть проект</h1><p>{share.error}</p><a href="#/" className="text-link">Перейти к моим проектам</a></div> : project ?
          <ProjectWorkspace key={`${project.id}-${Boolean(share)}`} project={project} readOnly={Boolean(share)} notify={notify} onDelete={() => deleteProject(project)} /> :
          projectId ? <div className="error-page"><h1>Проект не найден</h1><p>Проекты хранятся в том браузере, где созданы. Для просмотра на другом устройстве нужна ссылка «Поделиться».</p><a href="#/" className="text-link">Перейти к моим проектам</a></div> : <Home projects={store.projects} create={create} />}
      </main>
      <footer className="page-footer"><span>QR 5000</span><span>Ваши метки. Ваши ссылки.</span></footer>
    </div>
    <Dialog open={help} onClose={() => setHelp(false)} title="Как работает демо" icon={false} width="md">
      <div className="help-content">
        <p>Создайте проект для одной целевой ссылки. Добавьте значения меток, проверьте комбинации и скачайте SVG или архив с Excel-таблицей.</p>
        <h3>Хранение и доступ</h3><p>Проекты сохраняются только в этом браузере. Очистка данных сайта удалит их. Общая ссылка содержит снимок проекта на момент отправки: получатель сможет скачать QR, но не изменит ваш проект. Не включайте в ссылки пароли и закрытые данные.</p>
        <h3>Прямые QR-коды</h3><p>Сервис работает только на GitHub Pages, без сервера. QR содержит итоговую ссылку. Если её изменить, изображение QR тоже изменится: скачайте его заново.</p>
        <h3>Статистика</h3><p>GitHub Pages не обрабатывает переходы через Python. Общая статистика и динамические редиректы в этом демо недоступны.</p>
        <Button variant="contained" onClick={() => setHelp(false)}>Понятно</Button>
      </div>
    </Dialog>
    {toast && <Toast {...toast} dismiss={() => setToast(null)} />}
  </div>;
}

function Home({ projects, create }: { projects: Project[]; create: (name: string, url: string, withQR: boolean) => void }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  let preview: string | null = null;
  try { preview = validateDestination(url); } catch { /* A preview appears only when the full URL is valid. */ }
  const submit = (withQR: boolean) => {
    setError('');
    try {
      const destination = validateDestination(url);
      create(name.trim() || new URL(destination).hostname, destination, withQR);
    } catch (error) { setError(error instanceof Error ? error.message : 'Не удалось создать проект.'); }
  };

  return <>
    <header className="page-heading"><div><h1>QR-коды для ваших проектов</h1><p>От одной ссылки до целой кампании с метками.</p></div></header>
    <section className="quick-create" aria-labelledby="quick-heading">
      <div className="quick-form">
        <div className="section-heading"><h2 id="quick-heading">Начните со ссылки</h2><span className="quiet-tag">SVG + Excel</span></div>
        <form onSubmit={event => { event.preventDefault(); submit(true); }}>
          <Input label="Куда ведёт QR-код" placeholder="https://example.ru/page" value={url} onChange={event => { setUrl(event.target.value); setError(''); }} inputMode="url" autoComplete="url" type="text" fullWidth maxLength={4000} error={Boolean(error)} helperText={error || 'Полный адрес страницы, включая https://'} />
          <Input label="Название проекта" placeholder="Например, городская кампания" value={name} onChange={event => setName(event.target.value)} fullWidth maxLength={160} helperText="Необязательно — используем название сайта" />
          <div className="form-actions"><Button variant="contained" type="submit" startIcon={<UiIcon name="plus" />}>Создать QR</Button><Button variant="outlined" type="button" onClick={() => submit(false)}>Создать набор с метками</Button></div>
        </form>
      </div>
      <div className="quick-preview"><QRPreview url={preview} /><div><strong>Готов к печати</strong><p>Чёрный на белом. Векторный SVG.<br />Масштабируется без потери качества.</p></div></div>
    </section>
    <Notice>Демо на GitHub Pages: проекты хранятся в этом браузере. QR содержит прямую ссылку; динамическая смена адреса и статистика требуют сервера.</Notice>
    <section className="project-list" aria-labelledby="projects-heading">
      <div className="section-heading"><h2 id="projects-heading">Мои проекты <span className="heading-count">{projects.length}</span></h2><span className="muted">В этом браузере</span></div>
      {projects.length ? <div className="table-scroll"><table className="projects-table"><thead><tr><th>Проект</th><th className="number">QR-коды</th><th>Изменён, МСК</th><th><span className="sr-only">Открыть</span></th></tr></thead><tbody>{[...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(project => <tr key={project.id}><td><a href={`#/project/${project.id}`} className="project-link">{project.name}</a><span className="table-subline truncate">{project.destination}</span></td><td className="number">{project.rows.length}</td><td className="date-cell">{formatDate(project.updatedAt)}</td><td><a href={`#/project/${project.id}`} className="icon-button" aria-label={`Открыть проект ${project.name}`}><UiIcon name="chevron" /></a></td></tr>)}</tbody></table></div> : <div className="empty-projects"><UiIcon name="projects" width="28" height="28" /><div><h3>Первый проект начинается со ссылки</h3><p>Создайте QR или набор с метками выше — проект появится здесь.</p></div></div>}
    </section>
  </>;
}
