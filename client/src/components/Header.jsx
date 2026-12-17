import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function Header({ activeTab, onNavigate }) {
  const { currentUser, openAuthModal, signOut } = useAuth();
  const isLoggedIn = currentUser.role && currentUser.role !== 'guest';

  return (
    <header className="top-nav">
      <div className="nav-inner">
        <div className="brand" onClick={() => onNavigate('landing')}>
          <div className="brand-icon">
            <img
              src="/logo.png"
              alt="NexusLink Logo"
              className="brand-logo-img"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/logo.jpeg';
              }}
            />
          </div>
          <div className="brand-text">
            <h1>NexusLink</h1>
            <span>Decentralized Affiliate &amp; Anti-Fraud Engine</span>
          </div>
        </div>

        <nav className="nav-menu nl-nav-menu">
          <button
            className={`nav-tab-btn${activeTab === 'brand' ? ' active' : ''}`}
            id="tab-brand"
            onClick={() => onNavigate('brand')}
          >
            Brands
          </button>
          <button
            className={`nav-tab-btn${activeTab === 'promoter' ? ' active' : ''}`}
            id="tab-promoter"
            onClick={() => onNavigate('promoter')}
          >
            Promoters
          </button>
          <button
            className={`nav-tab-btn${activeTab === 'admin' ? ' active' : ''}`}
            id="tab-admin"
            onClick={() => onNavigate('admin')}
          >
            <i className="fa-solid fa-shield-halved" aria-hidden="true" /> Admin
          </button>
          <button
            className="nav-tab-btn"
            id="nav-contact"
            onClick={() => openAuthModal('signin')}
          >
            Contact
          </button>
        </nav>

        <div className="nl-header-actions">
          {isLoggedIn ? (
            <button
              className="nl-header-login"
              id="auth-nav-btn"
              onClick={() => signOut(onNavigate)}
            >
              <i className="fa-solid fa-arrow-right-from-bracket" /> Sign Out
            </button>
          ) : (
            <button
              className="nl-header-login"
              id="auth-nav-btn"
              onClick={() => openAuthModal('signin')}
            >
              Log in
            </button>
          )}
          <button
            className="nl-header-start"
            onClick={() => openAuthModal('signup', 'BRAND')}
          >
            Get Started
          </button>
        </div>
      </div>
    </header>
  );
}
