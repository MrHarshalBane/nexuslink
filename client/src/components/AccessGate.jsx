import React from 'react';
import { useAuth } from '../context/AuthContext';
import { ROLES, normalizeRole, roleLabel } from '../utils/roles';

/**
 * Renders children only for the required role. Visitors see a sign-in prompt and
 * authenticated users with a different role are told to use their own dashboard.
 */
export default function AccessGate({ role, title, description, children }) {
  const { currentUser, openAuthModal } = useAuth();
  const actualRole = normalizeRole(currentUser.role);
  const signedIn = actualRole !== ROLES.GUEST;

  if (actualRole === role) return children;

  return (
    <section className="app-view active">
      <div
        className="glass-card"
        style={{
          padding: '2.5rem',
          maxWidth: 620,
          margin: '2rem auto',
          textAlign: 'center'
        }}
      >
        <i
          className={`fa-solid ${signedIn ? 'fa-lock' : 'fa-right-to-bracket'}`}
          style={{ fontSize: '2rem', color: 'var(--primary)', marginBottom: '1rem' }}
        />
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: '0.5rem' }}>
          {signedIn ? 'This dashboard belongs to another role' : title}
        </h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
          {signedIn
            ? `You are signed in as ${roleLabel(actualRole)}. Open your own dashboard to continue.`
            : description}
        </p>
        {!signedIn && (
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openAuthModal('signin', role)}
            >
              <i className="fa-solid fa-right-to-bracket" /> Sign In
            </button>
            {role !== ROLES.ADMIN && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => openAuthModal('signup', role)}
              >
                <i className="fa-solid fa-user-plus" /> Create {roleLabel(role)} Account
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
