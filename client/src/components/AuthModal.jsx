import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { ROLES, normalizeRole } from '../utils/roles';

export default function AuthModal({ onNavigate }) {
  const { authModal, closeAuthModal, submitAuth } = useAuth();
  const { refreshAll } = useData();

  const [mode, setMode] = useState(authModal.mode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(normalizeRole(authModal.defaultRole));
  const [niches, setNiches] = useState('WhatsApp, Instagram');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');
  const [companyName, setCompanyName] = useState('');

  useEffect(() => {
    if (authModal.open) {
      setMode(authModal.mode);
      setRole(normalizeRole(authModal.defaultRole));
    }
  }, [authModal.open, authModal.mode, authModal.defaultRole]);

  async function handleSubmit(e) {
    e.preventDefault();
    const user = await submitAuth({
      mode,
      email,
      password,
      role,
      name,
      niches,
      phone,
      upiId,
      companyName
    });
    if (user) {
      if (user.role === ROLES.ADMIN) onNavigate('admin');
      else if (user.role === ROLES.BRAND) onNavigate('brand');
      else if (user.role === ROLES.PROMOTER) onNavigate('promoter');
      await refreshAll();
    }
  }

  return (
    <div className={`modal-overlay${authModal.open ? ' open' : ''}`} id="modal-auth">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3
            style={{
              fontSize: '1.3rem',
              fontWeight: 800,
              color: 'var(--text-main)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
            id="auth-modal-title"
          >
            {mode === 'signin' ? (
              <>
                <i className="fa-solid fa-right-to-bracket" style={{ color: 'var(--primary)' }} /> Sign In to Portal
              </>
            ) : (
              <>
                <i className="fa-solid fa-user-plus" style={{ color: 'var(--primary)' }} /> Onboard New Account
              </>
            )}
          </h3>
          <button
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.3rem' }}
            onClick={closeAuthModal}
            type="button"
          >
            &times;
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            marginBottom: '1.25rem',
            background: 'var(--bg-surface)',
            padding: '0.3rem',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)'
          }}
        >
          <button
            type="button"
            className={`btn ${mode === 'signin' ? 'btn-primary' : 'btn-secondary'}`}
            id="btn-tab-signin"
            style={{ flex: 1, justifyContent: 'center', fontSize: '0.85rem' }}
            onClick={() => setMode('signin')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`btn ${mode === 'signup' ? 'btn-primary' : 'btn-secondary'}`}
            id="btn-tab-signup"
            style={{ flex: 1, justifyContent: 'center', fontSize: '0.85rem' }}
            onClick={() => setMode('signup')}
          >
            Create Account
          </button>
        </div>

        <form id="auth-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <div className="form-group" id="group-auth-name">
              <label>Full Name / Organization</label>
              <input
                type="text"
                id="auth-name"
                className="form-input"
                placeholder="e.g. Elena Growth"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          {mode === 'signup' && (
            <div className="form-group">
              <label>Phone Number</label>
              <input
                type="tel"
                className="form-input"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              id="auth-email"
              className="form-input"
              placeholder="name@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              id="auth-password"
              className="form-input"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          {mode === 'signup' && (
            <div className="form-group" id="group-auth-role">
              <label>Join NexusLink As</label>
              <select className="form-input" id="auth-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value={ROLES.BRAND}>Brand / Business</option>
                <option value={ROLES.PROMOTER}>Promoter</option>
              </select>
            </div>
          )}

          {mode === 'signup' && role === ROLES.BRAND && (
            <div className="form-group">
              <label>Company Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="Your brand or business name"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
          )}

          {mode === 'signup' && role === ROLES.PROMOTER && (
            <>
              <div
                style={{
                  padding: '0.75rem',
                  marginBottom: '1rem',
                  borderRadius: 8,
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)'
                }}
              >
                <strong style={{ color: 'var(--accent-amber)' }}>
                  <i className="fa-solid fa-user-shield" /> Account Supervision:
                </strong>{' '}
                New Promoter IDs remain under review until you upload screenshots of your WhatsApp groups or social
                media accounts and an Admin approves them.
              </div>

              <div className="form-group">
                <label>UPI ID (for payouts)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="name@bank"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  required
                />
              </div>

              <div className="form-group" id="group-auth-niches">
                <label>Promotion Channels</label>
                <input
                  type="text"
                  id="auth-niches"
                  className="form-input"
                  placeholder="WhatsApp, Telegram, Instagram"
                  value={niches}
                  onChange={(e) => setNiches(e.target.value)}
                />
              </div>
            </>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            id="auth-submit-btn"
            style={{ width: '100%', justifyContent: 'center', marginTop: '1rem', padding: '0.75rem' }}
          >
            {mode === 'signin' ? 'Sign In' : 'Create Account & Access Portal'}
          </button>
        </form>
      </div>
    </div>
  );
}
