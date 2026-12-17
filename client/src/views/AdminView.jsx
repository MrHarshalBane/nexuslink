import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { formatINR, formatDate } from '../utils/formatters';
import { ROLES } from '../utils/roles';
import AccessGate from '../components/AccessGate';

const STATUS_STYLES = {
  ACTIVE: 'badge-emerald',
  APPROVED: 'badge-emerald',
  PAID: 'badge-emerald',
  COMPLETED: 'badge-indigo',
  PENDING: 'badge-amber',
  REQUESTED: 'badge-amber',
  REJECTED: 'badge-rose',
  CANCELLED: 'badge-rose',
  NOT_SUBMITTED: 'badge-indigo',
  SUSPENDED: 'badge-rose'
};

function StatusBadge({ status }) {
  const value = String(status || 'PENDING').toUpperCase();
  return <span className={`badge ${STATUS_STYLES[value] || 'badge-indigo'}`}>{value.replace('_', ' ')}</span>;
}

function askNote(message) {
  const value = window.prompt(message, '');
  return value === null ? null : value;
}

export default function AdminView() {
  const {
    adminDashboard,
    adminApplications,
    adminSubmissions,
    verifications,
    adminPayouts,
    auditLogs,
    ledger,
    reviewApplication,
    reviewSubmission,
    reviewPromoter,
    resolvePayout,
    exportLedger,
    refreshAll,
    loading
  } = useData();

  const [busyId, setBusyId] = useState('');

  const metrics = adminDashboard || {};
  const applications = adminApplications || [];
  const submissions = adminSubmissions || [];
  const promoters = verifications || [];
  const payouts = adminPayouts?.payouts || [];

  async function handlePromoter(promoter, status) {
    const note = askNote(
      status === 'APPROVED' ? 'Optional approval note for this promoter' : 'Reason for rejecting this promoter'
    );
    if (note === null) return;
    setBusyId(promoter.id || promoter._id);
    await reviewPromoter(promoter.id || promoter._id, status, note);
    setBusyId('');
  }

  async function handleApplication(application, status) {
    const note = askNote(
      status === 'APPROVED' ? 'Optional approval note' : 'Reason for rejecting this application'
    );
    if (note === null) return;
    setBusyId(application._id);
    await reviewApplication(application._id, status, note);
    setBusyId('');
  }

  async function handleSubmission(submission, status) {
    const note = askNote(
      status === 'APPROVED'
        ? 'Approval note (the reserved reward will be settled to the promoter)'
        : 'Reason for rejecting this proof'
    );
    if (note === null) return;
    if (status === 'APPROVED') {
      const confirmed = window.confirm(
        `Approve this proof and settle ${formatINR(submission.reward_amount)} to the promoter?`
      );
      if (!confirmed) return;
    }
    setBusyId(submission._id);
    await reviewSubmission(submission._id, status, note);
    setBusyId('');
  }

  async function handlePayout(payout, action) {
    if (action === 'pay') {
      const reference = window.prompt('Enter the UPI transaction reference (required)', '');
      if (!reference || !reference.trim()) return;
      const note = askNote('Optional payout note');
      if (note === null) return;
      setBusyId(payout._id);
      await resolvePayout(payout._id, 'pay', { transactionReference: reference.trim(), note });
      setBusyId('');
      return;
    }

    const note = askNote(action === 'approve' ? 'Optional approval note' : 'Reason for rejecting this payout');
    if (note === null) return;
    setBusyId(payout._id);
    await resolvePayout(payout._id, action, { note });
    setBusyId('');
  }

  return (
    <AccessGate
      role={ROLES.ADMIN}
      title="NexusLink Admin sign in"
      description="Review promoter verification, approve rewards, process UPI payouts and audit the ledger."
    >
      <section className="app-view active" id="view-admin">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800 }}>NexusLink Governance Console</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Verify promoters, approve promotion rewards, process manual UPI payouts and audit every financial event.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" onClick={refreshAll}>
              <i className="fa-solid fa-rotate" /> Refresh
            </button>
            <button className="btn btn-secondary" onClick={exportLedger}>
              <i className="fa-solid fa-download" /> Export Ledger CSV
            </button>
          </div>
        </div>

        <div className="metrics-grid">
          <div className="glass-card metric-card">
            <div className="metric-label">Brands / Promoters</div>
            <div className="metric-value">
              {metrics.brands ?? 0} / {metrics.promoters ?? 0}
            </div>
            <div className="metric-sub">{metrics.admins ?? 0} admin accounts</div>
          </div>
          <div className="glass-card metric-card cyan">
            <div className="metric-label">Campaigns</div>
            <div className="metric-value">{metrics.campaigns ?? 0}</div>
            <div className="metric-sub">{metrics.activeCampaigns ?? 0} active</div>
          </div>
          <div className="glass-card metric-card emerald">
            <div className="metric-label">Funded / Paid</div>
            <div className="metric-value">{formatINR(metrics.totalFunded)}</div>
            <div className="metric-sub">{formatINR(metrics.totalPaid)} rewards settled</div>
          </div>
          <div className="glass-card metric-card rose">
            <div className="metric-label">Action Queue</div>
            <div className="metric-value">
              {(metrics.pendingVerifications || 0) +
                (metrics.pendingApplications || 0) +
                (metrics.pendingSubmissions || 0) +
                (metrics.pendingPayouts || 0)}
            </div>
            <div className="metric-sub">
              {metrics.pendingVerifications ?? 0} verify · {metrics.pendingApplications ?? 0} apply ·{' '}
              {metrics.pendingSubmissions ?? 0} proof · {metrics.pendingPayouts ?? 0} payouts
            </div>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-user-shield" style={{ color: 'var(--accent-cyan)' }} /> Promoter Verification Queue
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Promoter</th>
                  <th>Channels</th>
                  <th>Notes</th>
                  <th>Proof</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {promoters.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      {loading ? 'Loading promoters...' : 'No promoter verification records yet.'}
                    </td>
                  </tr>
                ) : (
                  promoters.map((promoter) => {
                    const status = String(promoter.verification_status || 'NOT_SUBMITTED').toUpperCase();
                    return (
                      <tr key={promoter.id || promoter.email}>
                        <td>
                          <strong>{promoter.name || promoter.email}</strong>
                          <br />
                          <small style={{ color: 'var(--text-dim)' }}>{promoter.email}</small>
                          {promoter.upi_id && (
                            <>
                              <br />
                              <small style={{ color: 'var(--text-dim)' }}>UPI: {promoter.upi_id}</small>
                            </>
                          )}
                        </td>
                        <td style={{ maxWidth: 200 }}>
                          <small>
                            {(promoter.verification_channels || []).join(', ') ||
                              (promoter.community_types || []).join(', ') ||
                              '—'}
                          </small>
                        </td>
                        <td style={{ maxWidth: 240 }}>
                          <small>{promoter.verification_notes || '—'}</small>
                        </td>
                        <td>
                          {(promoter.verification_screenshots || []).length > 0 ? (
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                              {promoter.verification_screenshots.map((url, index) => (
                                <a key={`${promoter.id}-${index}`} href={url} target="_blank" rel="noreferrer">
                                  <img
                                    src={url}
                                    alt={`Proof ${index + 1}`}
                                    style={{
                                      width: 44,
                                      height: 36,
                                      objectFit: 'cover',
                                      borderRadius: 4,
                                      border: '1px solid var(--border-subtle)'
                                    }}
                                  />
                                </a>
                              ))}
                            </div>
                          ) : (
                            <small style={{ color: 'var(--text-dim)' }}>None</small>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={status} />
                          {promoter.review_note && (
                            <>
                              <br />
                              <small style={{ color: 'var(--text-dim)' }}>{promoter.review_note}</small>
                            </>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {status !== 'APPROVED' && (
                              <button
                                className="btn btn-success"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                onClick={() => handlePromoter(promoter, 'APPROVED')}
                                disabled={busyId === (promoter.id || promoter._id)}
                              >
                                <i className="fa-solid fa-check" /> Approve
                              </button>
                            )}
                            {status !== 'REJECTED' && (
                              <button
                                className="btn btn-danger"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                onClick={() => handlePromoter(promoter, 'REJECTED')}
                                disabled={busyId === (promoter.id || promoter._id)}
                              >
                                <i className="fa-solid fa-xmark" /> Reject
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-inbox" style={{ color: 'var(--accent-amber)' }} /> Campaign Applications
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Promoter</th>
                  <th>Campaign</th>
                  <th>Pitch</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No campaign applications.
                    </td>
                  </tr>
                ) : (
                  applications.map((application) => (
                    <tr key={application._id}>
                      <td>
                        <strong>{application.promoter?.name || application.promoter?.email || 'Promoter'}</strong>
                        <br />
                        <small style={{ color: 'var(--text-dim)' }}>{application.promoter?.email || ''}</small>
                      </td>
                      <td>{application.campaign?.title || 'Campaign'}</td>
                      <td style={{ maxWidth: 260 }}>
                        <small>{application.note || '—'}</small>
                      </td>
                      <td>
                        <StatusBadge status={application.status} />
                        {application.review_note && (
                          <>
                            <br />
                            <small style={{ color: 'var(--text-dim)' }}>{application.review_note}</small>
                          </>
                        )}
                      </td>
                      <td>
                        {application.status === 'PENDING' ? (
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              className="btn btn-success"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handleApplication(application, 'APPROVED')}
                              disabled={busyId === application._id}
                            >
                              <i className="fa-solid fa-check" /> Approve
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handleApplication(application, 'REJECTED')}
                              disabled={busyId === application._id}
                            >
                              <i className="fa-solid fa-xmark" /> Reject
                            </button>
                          </div>
                        ) : (
                          <small style={{ color: 'var(--text-dim)' }}>Reviewed</small>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-camera-retro" style={{ color: 'var(--accent-cyan)' }} /> Reward Approval Queue
          </h3>
          <p style={{ color: 'var(--text-dim)', fontSize: '0.78rem', marginBottom: '1rem' }}>
            Only NexusLink admins can approve rewards. Approval settles the reserved campaign budget to the promoter&apos;s
            available balance.
          </p>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Promoter</th>
                  <th>Campaign</th>
                  <th>Proof</th>
                  <th>Reward</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {submissions.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No promotion proof submissions.
                    </td>
                  </tr>
                ) : (
                  submissions.map((submission) => (
                    <tr key={submission._id}>
                      <td>
                        <strong>{submission.promoter?.name || submission.promoter?.email || 'Promoter'}</strong>
                        <br />
                        <small style={{ color: 'var(--text-dim)' }}>{submission.promoter?.email || ''}</small>
                      </td>
                      <td>{submission.campaign?.title || 'Campaign'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {(submission.proof_urls || []).map((url, index) => (
                            <a key={`${submission._id}-${index}`} href={url} target="_blank" rel="noreferrer">
                              <img
                                src={url}
                                alt={`Proof ${index + 1}`}
                                style={{
                                  width: 44,
                                  height: 36,
                                  objectFit: 'cover',
                                  borderRadius: 4,
                                  border: '1px solid var(--border-subtle)'
                                }}
                              />
                            </a>
                          ))}
                        </div>
                        {submission.proof_notes && (
                          <small style={{ color: 'var(--text-dim)' }}>{submission.proof_notes}</small>
                        )}
                      </td>
                      <td>
                        <strong style={{ color: 'var(--accent-emerald)' }}>{formatINR(submission.reward_amount)}</strong>
                      </td>
                      <td>
                        <StatusBadge status={submission.status} />
                        {submission.review_note && (
                          <>
                            <br />
                            <small style={{ color: 'var(--text-dim)' }}>{submission.review_note}</small>
                          </>
                        )}
                      </td>
                      <td>
                        {submission.status === 'PENDING' ? (
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              className="btn btn-success"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handleSubmission(submission, 'APPROVED')}
                              disabled={busyId === submission._id}
                            >
                              <i className="fa-solid fa-check" /> Approve
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handleSubmission(submission, 'REJECTED')}
                              disabled={busyId === submission._id}
                            >
                              <i className="fa-solid fa-xmark" /> Reject
                            </button>
                          </div>
                        ) : (
                          <small style={{ color: 'var(--text-dim)' }}>Reviewed</small>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-money-bill-transfer" style={{ color: 'var(--accent-emerald)' }} /> UPI Payout Queue
          </h3>
          <p style={{ color: 'var(--text-dim)', fontSize: '0.78rem', marginBottom: '1rem' }}>
            Pay the promoter manually through your UPI app, then record the transaction reference. Marking a payout paid
            writes an immutable ledger entry.
          </p>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Promoter</th>
                  <th>Amount</th>
                  <th>UPI ID</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No payout requests.
                    </td>
                  </tr>
                ) : (
                  payouts.map((payout) => (
                    <tr key={payout._id}>
                      <td>
                        <strong>{payout.promoter?.name || payout.promoter?.email || 'Promoter'}</strong>
                        <br />
                        <small style={{ color: 'var(--text-dim)' }}>{payout.promoter?.email || ''}</small>
                      </td>
                      <td>
                        <strong style={{ color: 'var(--accent-emerald)' }}>{formatINR(payout.amount)}</strong>
                      </td>
                      <td>
                        <code>{payout.upi_id}</code>
                      </td>
                      <td>
                        <small style={{ color: 'var(--text-dim)' }}>{formatDate(payout.created_at)}</small>
                      </td>
                      <td>
                        <StatusBadge status={payout.status} />
                        {payout.transaction_reference && (
                          <>
                            <br />
                            <small style={{ color: 'var(--text-dim)' }}>Ref: {payout.transaction_reference}</small>
                          </>
                        )}
                        {payout.admin_note && (
                          <>
                            <br />
                            <small style={{ color: 'var(--text-dim)' }}>{payout.admin_note}</small>
                          </>
                        )}
                      </td>
                      <td>
                        {['REQUESTED', 'APPROVED'].includes(String(payout.status).toUpperCase()) ? (
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {payout.status === 'REQUESTED' && (
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                onClick={() => handlePayout(payout, 'approve')}
                                disabled={busyId === payout._id}
                              >
                                <i className="fa-solid fa-check" /> Approve
                              </button>
                            )}
                            <button
                              className="btn btn-success"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handlePayout(payout, 'pay')}
                              disabled={busyId === payout._id}
                            >
                              <i className="fa-solid fa-money-bill-wave" /> Mark Paid
                            </button>
                            <button
                              className="btn btn-danger"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handlePayout(payout, 'reject')}
                              disabled={busyId === payout._id}
                            >
                              <i className="fa-solid fa-xmark" /> Reject
                            </button>
                          </div>
                        ) : (
                          <small style={{ color: 'var(--text-dim)' }}>Resolved</small>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-book-journal-whills" style={{ color: 'var(--primary)' }} /> Financial Ledger
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Direction</th>
                  <th>Account</th>
                  <th>Notes</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {ledger.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No ledger entries.
                    </td>
                  </tr>
                ) : (
                  ledger.map((entry) => (
                    <tr key={entry.id || entry._id}>
                      <td>
                        <span className="badge badge-indigo">
                          {String(entry.transaction_type || '').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>
                        <strong>{formatINR(entry.amount)}</strong>
                      </td>
                      <td>
                        <small>{entry.direction || '—'}</small>
                      </td>
                      <td>
                        <small>{entry.account_email || entry.account_name || 'NexusLink'}</small>
                      </td>
                      <td style={{ maxWidth: 280 }}>
                        <small>{entry.notes || '—'}</small>
                      </td>
                      <td>
                        <small style={{ color: 'var(--text-dim)' }}>{formatDate(entry.timestamp)}</small>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-clipboard-list" style={{ color: 'var(--accent-amber)' }} /> Recent Audit Events
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Entity</th>
                  <th>Metadata</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.slice(0, 25).map((log) => (
                    <tr key={log._id}>
                      <td>
                        <span className="badge badge-indigo">{String(log.action || '').replace(/_/g, ' ')}</span>
                      </td>
                      <td>
                        <small>{log.actor_email || '—'}</small>
                        <br />
                        <small style={{ color: 'var(--text-dim)' }}>{log.actor_role || ''}</small>
                      </td>
                      <td>
                        <small>
                          {log.entity_type || '—'}
                          {log.entity_id ? ` · ${String(log.entity_id).slice(0, 8)}…` : ''}
                        </small>
                      </td>
                      <td style={{ maxWidth: 240 }}>
                        <small style={{ color: 'var(--text-dim)' }}>
                          {log.metadata && Object.keys(log.metadata).length > 0
                            ? JSON.stringify(log.metadata).slice(0, 120)
                            : '—'}
                        </small>
                      </td>
                      <td>
                        <small style={{ color: 'var(--text-dim)' }}>{formatDate(log.created_at)}</small>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </AccessGate>
  );
}
