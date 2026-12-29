import React from 'react';
import { Brand } from './Brand';
import { Icon } from './Icon';

export const TabNavigation = ({ activeTab, onNavigate, onLogout }) => {
  const links = [
    { id: 'issue', label: 'Issue certificate', icon: 'file', path: '/admin/issue' },
    { id: 'explorer', label: 'Chain explorer', icon: 'layers', path: '/admin/explorer' },
    { id: 'verify', label: 'Public verification', icon: 'search', path: '/' }
  ];
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <button className="brand-link" onClick={() => onNavigate('/admin/issue')} aria-label="Certichain admin home">
          <Brand tone="light" />
        </button>
        <p className="workspace-label">Admin workspace</p>
      </div>
      <nav className="sidebar-nav" aria-label="Admin navigation">
        {links.map(link => (
          <button key={link.id} className={`nav-link ${activeTab === link.id ? 'active' : ''}`} aria-current={activeTab === link.id ? 'page' : undefined} onClick={() => onNavigate(link.path)}>
            <Icon name={link.icon} /><span>{link.label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="admin-profile"><span className="avatar"><Icon name="user" size={15} /></span><span className="profile-name">Anirudh <span className="profile-role">(Admin)</span></span></div>
        <button className="nav-link logout" onClick={onLogout}><Icon name="logout" /><span>Logout</span></button>
      </div>
    </aside>
  );
};
