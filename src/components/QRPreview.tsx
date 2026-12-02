import { useEffect, useState } from 'react';
import { qrSvg } from '../export';
import { ProductMark } from './UiIcon';

export function QRPreview({ url, name, compact = false }: { url: string | null; name?: string; compact?: boolean }) {
  const [svg, setSvg] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    setSvg('');
    if (url) {
      qrSvg(url).then(value => { if (active) setSvg(value); }).catch(() => { if (active) setError('Адрес слишком длинный. Сократите ссылку или значения меток.'); });
    }
    return () => { active = false; };
  }, [url]);
  return <div className={`qr-preview ${compact ? 'qr-preview--compact' : ''}`}>
    <div className="qr-image">
      {svg ? <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt={`QR-код${name ? ` «${name}»` : ''}`} width="240" height="240" /> : <div className="qr-placeholder"><ProductMark />{!compact && <span>{error || (url ? 'Создаём QR…' : 'Здесь появится ваш QR')}</span>}</div>}
    </div>
  </div>;
}
