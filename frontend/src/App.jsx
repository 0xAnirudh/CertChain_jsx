import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useChain } from './hooks/useChain';
import { ToastProvider, useToast } from './components/Toast';
import { Header } from './components/Header';
import { AuthCard } from './components/AuthCard';
import { TabNavigation } from './components/TabNavigation';
import { IssueCertificate } from './components/IssueCertificate';
import { VerifyCertificate } from './components/VerifyCertificate';
import { ChainExplorer } from './components/ChainExplorer';
import './styles/globals.css';
import './styles/common.css';
import './App.css';

function AppContent() {
  const { addToast } = useToast();
  const [path, setPath] = useState(window.location.pathname);
  const { isAdmin, checkingAuth, getAdminHeaders, adminLogin, adminLogout } = useAuth();
  const { chainData, loading, error, loadChain, validateChain, issueCertificate, verifyCertificate, loadCertificateQR, deleteBlock } = useChain(getAdminHeaders);
  const [chainStatus, setChainStatus] = useState(null);
  const [validating, setValidating] = useState(false);

  const navigate = useCallback((next, replace = false) => {
    if (window.location.pathname !== next) window.history[replace ? 'replaceState' : 'pushState']({}, '', next);
    setPath(next);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const isAdminPath = path.startsWith('/admin');
  const isSignIn = path === '/admin/sign-in';
  const tab = path === '/admin/explorer' ? 'explorer' : 'issue';

  useEffect(() => {
    if (!checkingAuth && isAdminPath && !isSignIn && !isAdmin) navigate('/admin/sign-in', true);
    if (!checkingAuth && isSignIn && isAdmin) navigate('/admin/issue', true);
  }, [checkingAuth, isAdminPath, isSignIn, isAdmin, navigate]);

  const handleLogin = async (username, password) => {
    const result = await adminLogin(username, password);
    if (result.success) {
      addToast('Signed in successfully.', 'success');
      navigate('/admin/issue', true);
    }
    return result;
  };

  const handleLogout = async () => {
    await adminLogout();
    setChainStatus(null);
    navigate('/');
    addToast('Signed out.', 'success');
  };

  const handleValidate = async () => {
    setValidating(true);
    try {
      const result = await validateChain();
      if (result.success) {
        setChainStatus(result);
        addToast(result.valid ? 'Chain integrity verified.' : 'Chain integrity check failed.', result.valid ? 'success' : 'error');
      } else addToast(result.error || 'Could not validate chain.', 'error');
    } finally {
      setValidating(false);
    }
  };

  if (isAdminPath && checkingAuth) {
    return <><Header isLogin onNavigate={navigate} /><main className="loading-page" role="status">Checking your session…</main></>;
  }

  if (isAdminPath && !isAdmin) {
    return <><Header isLogin onNavigate={navigate} /><AuthCard onLogin={handleLogin} onBack={() => navigate('/')} /></>;
  }

  if (isAdminPath && isAdmin) {
    return (
      <div className="admin-layout">
        <TabNavigation activeTab={tab} onNavigate={navigate} onLogout={handleLogout} />
        <main className="admin-main">
          {tab === 'issue' ? <IssueCertificate onIssueCertificate={async data => {
            const result = await issueCertificate(data);
            if (result.success) setChainStatus(null);
            return result;
          }} onCancel={() => navigate('/admin/explorer')} /> : <ChainExplorer
            chainData={chainData} loading={loading} error={error} chainStatus={chainStatus} validating={validating}
            onLoadChain={loadChain} onValidate={handleValidate}
            onIssue={() => navigate('/admin/issue')}
            onVerify={hash => navigate('/verify/' + hash)}
            onLoadQr={loadCertificateQR}
            onDeleteBlock={async hash => {
              const result = await deleteBlock(hash);
              if (result.success) {
                setChainStatus(null);
                await loadChain();
              }
              return result;
            }}
          />}
        </main>
      </div>
    );
  }

  return (
    <div className="public-layout">
      <Header isAdmin={isAdmin} onNavigate={navigate} />
      <VerifyCertificate key={path} onVerifyCertificate={verifyCertificate} initialHash={path.match(/^\/verify\/([a-f0-9]{64})$/i)?.[1] || ''} />
    </div>
  );
}

export const App = () => <ToastProvider><AppContent /></ToastProvider>;
export default App;
