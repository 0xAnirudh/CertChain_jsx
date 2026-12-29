import React from 'react';
import { Brand } from './Brand';

export const Header = ({ isAdmin, isLogin, onNavigate }) => (
  <header className="public-header">
    <div className="header-inner">
      <button className="brand-link" onClick={() => onNavigate('/')} aria-label="Certichain home">
        <Brand />
      </button>
      {!isLogin && <>
        <span className="header-divider" aria-hidden="true" />
        <span className="header-label">Verify a certificate</span>
        <button className="btn btn-outline header-admin" onClick={() => onNavigate(isAdmin ? '/admin/issue' : '/admin/sign-in')}>
          {isAdmin ? 'Admin workspace' : 'Admin sign in'}
        </button>
      </>}
    </div>
  </header>
);
