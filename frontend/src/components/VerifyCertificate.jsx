import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { CertificateDetails, HashDetails } from './CertificateDetails';
import { CertificateQR } from './CertificateQR';

export const VerifyCertificate = ({ onVerifyCertificate, initialHash = '' }) => {
  const [hash, setHash] = useState(initialHash);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const initialVerified = useRef(false);

  const handleVerify = async (value) => {
    const normalized = value.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(normalized)) {
      setError('Enter a valid 64-character SHA-256 certificate hash.');
      setResult(null);
      return;
    }

    setError('');
    setLoading(true);
    setResult(null);
    try {
      setResult(await onVerifyCertificate(normalized));
    } catch {
      setResult({ valid: false, error: 'Unable to verify the certificate. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialHash && !initialVerified.current) {
      initialVerified.current = true;
      handleVerify(initialHash);
    }
  }, [initialHash]);

  return (
    <main className="verify-page">
      <div className="verify-heading">
        <h1>Verify a certificate</h1>
        <p>Check an academic credential using its certificate hash. No account required.</p>
      </div>
      <form className="verify-form" onSubmit={e => { e.preventDefault(); handleVerify(hash); }}>
        <label htmlFor="verifyHash">Certificate hash</label>
        <div className="verify-input-row">
          <input id="verifyHash" value={hash} onChange={e => { setHash(e.target.value); setError(''); }} placeholder="Enter the 64-character certificate hash" spellCheck={false} autoCapitalize="off" autoComplete="off" disabled={loading} aria-invalid={Boolean(error)} aria-describedby={error ? 'hash-error' : undefined} />
          <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Verifying…' : 'Verify'}</button>
        </div>
        {error && <p className="form-error" id="hash-error" role="alert">{error}</p>}
      </form>
      {result && <VerifyResult result={result} />}
    </main>
  );
};

function VerifyResult({ result }) {
  if (result.valid && result.certificate) {
    const c = result.certificate;
    return (
      <section className="card verify-result" aria-live="polite">
        <div className="status-banner valid">
          <span className="status-icon"><Icon name="check" size={22} /></span>
          <h2>Certificate verified</h2>
          <span className="status-note">Chain integrity intact</span>
        </div>
        <div className="verify-certificate-grid">
          <CertificateDetails certificate={c} index={c.blockIndex} />
          <CertificateQR key={c.blockHash} hash={c.blockHash} qrCode={result.qrCode} verifyUrl={result.verifyUrl} />
        </div>
        <HashDetails hash={c.blockHash} previousHash={c.previousHash} />
      </section>
    );
  }

  const message = result.status === 'NOT_FOUND' ? 'No certificate with this hash exists on the blockchain.'
    : result.status === 'CHAIN_COMPROMISED' ? 'The chain integrity check failed. This certificate cannot be verified.'
      : result.error || 'Unable to verify this certificate.';
  return (
    <section className="card verify-result invalid-result" role="alert">
      <div className="status-banner invalid"><span className="status-icon"><Icon name="alert" size={22}/></span><h2>{result.status === 'NOT_FOUND' ? 'Certificate not found' : 'Verification unsuccessful'}</h2></div>
      <p>{message}</p>
    </section>
  );
}
