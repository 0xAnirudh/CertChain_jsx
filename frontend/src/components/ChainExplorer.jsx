import React, { useEffect, useState } from 'react';
import { useToast } from './Toast';
import { Icon } from './Icon';
import { CertificateDetails, HashDetails, formatDate } from './CertificateDetails';
import { CertificateQR } from './CertificateQR';

export const ChainExplorer = ({ chainData, loading, error, chainStatus, validating, onLoadChain, onValidate, onIssue, onVerify, onLoadQr, onDeleteBlock }) => {
  const { addToast } = useToast();
  const [selectedHash, setSelectedHash] = useState(null);
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { onLoadChain(); }, [onLoadChain]);
  const blocks = [...(chainData?.chain || [])].reverse();
  const selected = selectedHash === null ? blocks[0] : blocks.find(b => b.hash === selectedHash);
  const stats = chainStatus?.stats || chainData?.stats;
  const isValid = chainStatus?.valid ?? stats?.isValid;

  const handleDelete = async () => {
    if (confirmText !== 'CONFIRM' || !deleteCandidate) return;
    setDeleting(true);
    try {
      const result = await onDeleteBlock(deleteCandidate.hash);
      if (result.success) {
        addToast(`Block #${deleteCandidate.index} deleted.`, 'success');
        setDeleteCandidate(null);
        setSelectedHash(null);
      } else addToast(result.error || 'Unable to delete block.', 'error');
    } finally { setDeleting(false); }
  };

  return (
    <section className="explorer-page">
      <div className="page-heading explorer-heading">
        <div><h1>Chain explorer</h1><p>Inspect issued certificates and validate chain integrity.</p></div>
        <div className="heading-actions">
          <button className="btn btn-outline" onClick={onValidate} disabled={validating}>{validating ? 'Validating…' : 'Validate chain'}</button>
          <button className="btn btn-primary" onClick={onIssue}><Icon name="plus" size={18}/> Issue certificate</button>
        </div>
      </div>
      <div className="card stats-row">
        <div className="stat"><strong>{stats?.totalBlocks ?? '—'}</strong><span>Total blocks</span></div>
        <div className="stat"><strong>{stats?.totalCertificates ?? '—'}</strong><span>Certificates</span></div>
        <div className="stat integrity-stat">
          {typeof isValid === 'boolean' && <span className={`integrity-icon ${isValid ? 'valid' : 'invalid'}`}><Icon name={isValid ? 'check' : 'alert'} size={18}/></span>}
          <div><strong>{typeof isValid === 'boolean' ? (isValid ? 'Valid' : 'Invalid') : '—'}</strong><span>Chain integrity</span></div>
        </div>
      </div>
      <h2 className="table-heading">Blocks</h2>
      <div className="card block-table-card">
        {loading ? <div className="empty-state" role="status">Loading blockchain…</div> : error ? <div className="empty-state" role="alert"><p>Could not load chain records.</p><button className="btn btn-outline" onClick={onLoadChain}>Try again</button></div> : blocks.length === 0 ? <div className="empty-state">No blocks found.</div> : (
          <div className="table-scroll">
            <table className="block-table">
              <thead><tr><th className="expand-col" aria-label="Expand block"></th><th>Block</th><th>Student</th><th>Programme</th><th>Hash</th><th>Issued</th></tr></thead>
              <tbody>{blocks.map(block => {
                const genesis = block.index === 0;
                const active = selected?.hash === block.hash;
                return <tr key={block.hash} className={active ? 'selected' : ''} onClick={() => setSelectedHash(active ? '' : block.hash)}>
                  <td><button className="icon-btn expand-button" aria-expanded={active} aria-label={`${active ? 'Collapse' : 'Expand'} block ${block.index}`}><Icon name="chevron" size={16}/></button></td>
                  <td className="block-number">#{block.index}</td>
                  <td>{genesis ? '—' : block.certificateData?.studentName}</td>
                  <td>{genesis ? 'Genesis' : block.certificateData?.course}</td>
                  <td><span className="table-hash" title={block.hash}>{block.hash}</span></td>
                  <td>{genesis ? '—' : formatDate(block.timestamp)}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
        )}
      </div>
      {!loading && !error && selected && (
        <section className="card selected-block">
          <div className="block-detail-heading">
            <h2>Block #{selected.index} — {selected.index === 0 ? 'Genesis block' : 'Certificate details'}</h2>
            {selected.index !== 0 && <div className="heading-actions">
              <button className="btn btn-primary btn-small" onClick={() => onVerify(selected.hash)}>Verify certificate</button>
              <button className="btn btn-outline btn-small delete-trigger" onClick={() => { setDeleteCandidate(selected); setConfirmText(''); }}>Delete block</button>
            </div>}
          </div>
          {selected.index === 0 ? <p className="genesis-note">The original block of the chain. It cannot be deleted.</p> : (
            <div className="explorer-certificate-grid">
              <div>
                <CertificateDetails certificate={selected.certificateData || {}} index={selected.index} compact />
                <HashDetails hash={selected.hash} previousHash={selected.previousHash} />
              </div>
              <CertificateQR key={selected.hash} hash={selected.hash} onLoadQr={onLoadQr} />
            </div>
          )}
          {selected.index === 0 && <HashDetails hash={selected.hash} previousHash={selected.previousHash} />}
        </section>
      )}
      {deleteCandidate && (
        <div className="modal-overlay" onClick={() => !deleting && setDeleteCandidate(null)}>
          <section className="card modal-card" role="dialog" aria-modal="true" aria-labelledby="delete-heading" onClick={e => e.stopPropagation()}>
            <h2 id="delete-heading">Delete block #{deleteCandidate.index}?</h2>
            <p>This permanently removes its certificate and rebuilds all subsequent block hashes. Existing verification links for affected blocks will no longer work.</p>
            <label htmlFor="delete-confirm">Type CONFIRM to continue</label>
            <input id="delete-confirm" value={confirmText} onChange={e => setConfirmText(e.target.value)} autoFocus disabled={deleting} autoComplete="off" />
            <div className="form-actions">
              <button className="btn btn-outline" onClick={() => setDeleteCandidate(null)} disabled={deleting}>Cancel</button>
              <button className="btn btn-danger" onClick={handleDelete} disabled={deleting || confirmText !== 'CONFIRM'}>{deleting ? 'Deleting…' : 'Delete block'}</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
};
