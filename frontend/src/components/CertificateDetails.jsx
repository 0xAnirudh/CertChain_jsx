import React from 'react';
import { Icon } from './Icon';
import { useToast } from './Toast';

export const formatDate = value => {
  if (!value) return '—';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export function CopyButton({ value, label = 'Copy hash' }) {
  const { addToast } = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      addToast('Copied to clipboard.', 'success');
    } catch {
      addToast('Unable to copy. You can select and copy the text.', 'error');
    }
  };
  return <button type="button" className="icon-btn copy-icon" title={label} aria-label={label} onClick={copy}><Icon name="copy" size={17} /></button>;
}

export const CertificateDetails = ({ certificate, index, compact = false }) => (
  <dl className={`certificate-details ${compact ? 'compact-details' : ''}`}>
    {[
      ['Student', certificate.studentName],
      ['Programme', certificate.course],
      ['Issued by', certificate.issuer],
      ['Result', certificate.grade],
      ['Completion date', formatDate(certificate.date)],
      ['Block', index == null ? '—' : '#' + index]
    ].map(([label, value]) => <div className="detail-row" key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}
  </dl>
);

export const HashDetails = ({ hash, previousHash }) => (
  <div className="hash-details">
    <h3>Blockchain details</h3>
    <dl>
      {[['Current hash (SHA-256)', hash], ['Previous hash (SHA-256)', previousHash]].filter(([, value]) => value).map(([label, value]) => (
        <div className="hash-row" key={label}>
          <dt>{label}</dt>
          <dd><span className="hash-value" title={value}>{value}</span><CopyButton value={value} label={'Copy ' + label.toLowerCase()} /></dd>
        </div>
      ))}
    </dl>
  </div>
);
