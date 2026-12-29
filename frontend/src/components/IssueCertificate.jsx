import React, { useState } from 'react';
import { useToast } from './Toast';
import { Icon } from './Icon';
import { Brand } from './Brand';
import { CertificateDetails, HashDetails } from './CertificateDetails';
import { CertificateQR } from './CertificateQR';

const emptyForm = { studentName: '', course: '', issuer: '', date: '', grade: 'Pass' };

export const IssueCertificate = ({ onIssueCertificate, onCancel }) => {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');

  const handleChange = e => setForm(prev => ({ ...prev, [e.target.id]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    if (!form.studentName.trim() || !form.course.trim() || !form.issuer.trim() || !form.date) {
      setError('Please fill in all required certificate details.');
      return;
    }
    setLoading(true);
    try {
      const response = await onIssueCertificate(form);
      if (response.success) {
        setResult(response.data);
        setForm(emptyForm);
        addToast('Certificate issued successfully.', 'success');
      } else setError(response.error || 'Failed to issue certificate.');
    } catch {
      setError('Unable to issue a certificate. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="issue-page">
      <div className="page-heading">
        <h1>Issue certificate</h1>
        <p>Enter the credential details to create a verifiable record.</p>
      </div>
      <div className="issue-layout">
        <form className="card issue-form" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="studentName">Student name</label>
              <input id="studentName" placeholder="e.g. Anirudh Chourey" value={form.studentName} onChange={handleChange} required disabled={loading} />
            </div>
            <div className="form-group">
              <label htmlFor="course">Programme</label>
              <input id="course" placeholder="e.g. Information Technology" value={form.course} onChange={handleChange} required disabled={loading} />
            </div>
            <div className="form-group">
              <label htmlFor="issuer">Issuing organization</label>
              <input id="issuer" placeholder="e.g. PUSSGRC" value={form.issuer} onChange={handleChange} required disabled={loading} />
            </div>
            <div className="form-group">
              <label htmlFor="date">Completion date</label>
              <input id="date" type="date" value={form.date} onChange={handleChange} required disabled={loading} />
            </div>
            <div className="form-group">
              <label htmlFor="grade">Grade</label>
              <select id="grade" value={form.grade} onChange={handleChange} disabled={loading}>
                {['Pass', 'Distinction', 'Merit', 'First Class', 'Second Class', 'A+', 'A', 'B+', 'B'].map(grade => <option key={grade}>{grade}</option>)}
              </select>
            </div>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={onCancel} disabled={loading}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Issuing…' : 'Issue certificate'}</button>
          </div>
        </form>
        <aside className="card before-issue">
          <h2>Before you issue</h2>
          <ul>
            {['A SHA-256 hash is generated from the credential details.', 'The record is appended to the chain.', 'A shareable verification link and QR code are generated.'].map(item => <li key={item}><Icon name="check" size={18} /><span>{item}</span></li>)}
          </ul>
        </aside>
      </div>
      {result && <IssueResult result={result} />}
    </section>
  );
};

function IssueResult({ result }) {
  const cert = result.certificate;
  return (
    <section className="card issue-result" aria-live="polite">
      <div className="status-banner valid"><span className="status-icon"><Icon name="check" size={22}/></span><h2>Certificate issued</h2></div>
      <div className="issue-result-grid">
        <div>
          <Brand variant="name" className="result-brand" />
          <CertificateDetails certificate={cert} index={cert.blockIndex} />
          <HashDetails hash={cert.blockHash} previousHash={cert.previousHash} />
        </div>
        <CertificateQR hash={cert.blockHash} qrCode={result.qrCode} verifyUrl={result.verifyUrl} />
      </div>
    </section>
  );
}
