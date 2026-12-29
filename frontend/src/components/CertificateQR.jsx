import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { useToast } from './Toast';

export function CertificateQR({ hash, qrCode, verifyUrl, onLoadQr }) {
  const { addToast } = useToast();
  const [fetched, setFetched] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const code = qrCode || fetched?.qrCode;
  const link = verifyUrl || fetched?.verifyUrl;

  useEffect(() => {
    if (qrCode || !onLoadQr) return;
    let active = true;
    setFetched(null);
    setError('');
    onLoadQr(hash).then(result => {
      if (!active) return;
      if (result.success) setFetched(result);
      else setError(result.error || 'Could not generate the QR code.');
    }).catch(() => {
      if (active) setError('Could not load the QR code.');
    });
    return () => { active = false; };
  }, [hash, qrCode, onLoadQr, retry]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      addToast('Verification link copied.', 'success');
    } catch {
      addToast('Unable to copy the link.', 'error');
    }
  };

  const download = () => {
    const a = document.createElement('a');
    a.href = code;
    a.download = `certichain-${hash.slice(0, 8)}.png`;
    a.click();
  };

  return (
    <aside className="qr-panel">
      <h3>Verification QR code</h3>
      {code ? (
        <><img src={code} alt="Scan to verify this certificate" /><p>Scan to verify</p></>
      ) : (
        <div className="qr-placeholder" role="status">
          <p>{error || (onLoadQr ? 'Generating QR code…' : 'QR code unavailable.')}</p>
          {error && onLoadQr && <button type="button" className="btn btn-outline btn-small" onClick={() => setRetry(v => v + 1)}>Try again</button>}
        </div>
      )}
      <button type="button" className="btn btn-outline" onClick={copy} disabled={!link}><Icon name="copy" size={17} /> Copy verification link</button>
      <button type="button" className="btn btn-primary" onClick={download} disabled={!code}><Icon name="download" size={17} /> Save QR code</button>
    </aside>
  );
}
