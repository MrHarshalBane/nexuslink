import React from 'react';

export default function Footer() {
  return (
    <footer className="app-footer">
      <div className="footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="brand-icon" style={{ width: 34, height: 34, fontSize: '0.95rem' }}>
            <i className="fa-solid fa-cube" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-main)' }}>
              NexusLink Network
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
              &copy; 2026 NexusLink. Play Store Verified &amp; TWA Ready.
            </div>
          </div>
        </div>

        <div className="footer-links">
          <a href="/privacy.html">
            <i className="fa-solid fa-shield-halved" /> Privacy Policy
          </a>
          <a href="/terms.html">
            <i className="fa-solid fa-file-contract" /> Terms of Service
          </a>
          <a href="/delete-account.html">
            <i className="fa-solid fa-user-xmark" /> Delete Account / Data
          </a>
          <span className="footer-badge">
            <i className="fa-solid fa-circle-check" style={{ color: 'var(--accent-emerald)' }} /> PWA v1.0.0
          </span>
        </div>
      </div>
    </footer>
  );
}
