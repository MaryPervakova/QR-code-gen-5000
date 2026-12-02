import { Button } from 'ic-kit';
import { UiIcon } from './UiIcon';

export function ErrorMessage({ message }: { message: string }) {
  return message ? <p className="form-error" role="alert">{message}</p> : null;
}

export function Notice({ children, title }: { children: React.ReactNode; title?: string }) {
  return <div className="notice"><UiIcon name="help" /><div>{title && <strong>{title}</strong>}<p>{children}</p></div></div>;
}

export function Toast({ message, dismiss, action }: { message: string; dismiss: () => void; action?: { label: string; run: () => void } }) {
  return <div className="toast" role="status"><UiIcon name="check" /><span>{message}</span>{action && <Button variant="text" color="neutral" onClick={action.run}>{action.label}</Button>}<button className="icon-button" aria-label="Закрыть уведомление" onClick={dismiss}><UiIcon name="close" /></button></div>;
}
