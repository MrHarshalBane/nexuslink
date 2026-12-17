import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { formatINR, formatDate } from '../utils/formatters';
import { ROLES } from '../utils/roles';
import AccessGate from '../components/AccessGate';
import CampaignEditModal from '../components/CampaignEditModal';

const STATUS_STYLES = {
  ACTIVE: 'badge-emerald',
  FUNDED: 'badge-emerald',
  DRAFT: 'badge-amber',
  PAUSED: 'badge-amber',
  COMPLETED: 'badge-indigo',
  EXHAUSTED: 'badge-rose',
  PENDING: 'badge-amber',
  APPROVED: 'badge-emerald',
  REJECTED: 'badge-rose',
  WITHDRAWN: 'badge-indigo'
};

function StatusBadge({ status }) {
  const value = String(status || 'DRAFT').toUpperCase();
  return <span className={`badge ${STATUS_STYLES[value] || 'badge-indigo'}`}>{value.replace('_', ' ')}</span>;
}

function CampaignHealth({ campaign }) {
  const total = Number(campaign.total_budget) || 0;
  const remaining = Number(campaign.remaining_budget) || 0;
  const reserved = Number(campaign.reserved_amount) || 0;
  const paid = Number(campaign.paid_amount) || 0;
  const fundedRatio = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;

  return (
    <div style={{ minWidth: 180 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        <span>Available</span>
        <strong style={{ color: 'var(--accent-emerald)' }}>{formatINR(remaining)}</strong>
      </div>
      <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-surface)', overflow: 'hidden', margin: '0.35rem 0' }}>
        <div style={{ width: `${fundedRatio}%`, height: '100%', background: 'var(--accent-cyan)' }} />
      </div>
      <small style={{ color: 'var(--text-dim)' }}>
        Total {formatINR(total)} · Reserved {formatINR(reserved)} · Paid {formatINR(paid)}
      </small>
    </div>
  );
}

export default function BrandView() {
  const {
    brandDashboard,
    myCampaigns,
    brandApplications,
    brandSubmissions,
    setCampaignModalOpen,
    fundCampaign,
    updateCampaignStatus,
    reviewApplication,
    loading
  } = useData();
  const [busyId, setBusyId] = useState('');
  const [editFor, setEditFor] = useState(null);

  const campaigns = myCampaigns || [];
  const applications = brandApplications || [];
  const submissions = brandSubmissions || [];
  const metrics = brandDashboard || {};

  async function handleFund(campaign) {
    const value = window.prompt(
      `Add funding to "${campaign.title}" (INR). Current available budget: ${formatINR(campaign.remaining_budget)}`,
      String(Number(campaign.fixed_reward) || 500)
    );
    if (value === null) return;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setBusyId(campaign._id);
    await fundCampaign(campaign._id, amount);
    setBusyId('');
  }

  async function handleStatus(campaign, status) {
    if (status === 'COMPLETED' && !window.confirm(`Mark "${campaign.title}" as completed?`)) return;
    setBusyId(campaign._id);
    await updateCampaignStatus(campaign._id, status);
    setBusyId('');
  }

  async function handleApplication(application, status) {
    const note = window.prompt(
      status === 'APPROVED'
        ? 'Optional approval note for the promoter'
        : 'Reason for rejecting this application',
      ''
    );
    if (note === null) return;
    setBusyId(application._id);
    await reviewApplication(application._id, status, note);
    setBusyId('');
  }

  return (
    <AccessGate
      role={ROLES.BRAND}
      title="Sign in to your Brand dashboard"
      description="Create funded campaigns, review promoter applications and track verified promotions."
    >
      <section className="app-view active" id="view-brand">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Brand Campaign Command Center</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Fund campaigns upfront, approve verified promoters and track every fixed reward from reservation to payout.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => setCampaignModalOpen(true)}>
              <i className="fa-solid fa-plus" /> Launch New Campaign
            </button>
          </div>
        </div>

        <div className="metrics-grid">
          <div className="glass-card metric-card">
            <div className="metric-label">Campaigns</div>
            <div className="metric-value">{metrics.campaigns ?? campaigns.length}</div>
            <div className="metric-sub">{metrics.activeCampaigns ?? 0} active right now</div>
          </div>
          <div className="glass-card metric-card cyan">
            <div className="metric-label">Total Funded</div>
            <div className="metric-value">{formatINR(metrics.totalFunded)}</div>
            <div className="metric-sub">Upfront campaign budget</div>
          </div>
          <div className="glass-card metric-card emerald">
            <div className="metric-label">Rewards Paid</div>
            <div className="metric-value">{formatINR(metrics.totalPaid)}</div>
            <div className="metric-sub">{formatINR(metrics.totalReserved)} reserved for approved promoters</div>
          </div>
          <div className="glass-card metric-card">
            <div className="metric-label">Promoters Assigned</div>
            <div className="metric-value">{metrics.totalPromoters ?? 0}</div>
            <div className="metric-sub">{metrics.applications?.pending ?? 0} applications awaiting review</div>
          </div>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-layer-group" style={{ color: 'var(--accent-cyan)' }} /> Your Campaigns
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Fixed Reward</th>
                  <th>Slots</th>
                  <th>Budget</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      {loading ? 'Loading campaigns...' : 'No campaigns yet. Launch your first funded campaign.'}
                    </td>
                  </tr>
                ) : (
                  campaigns.map((campaign) => {
                    const status = String(campaign.status || 'DRAFT').toUpperCase();
                    const slots = Number(campaign.total_slots) || 0;
                    return (
                      <tr key={campaign._id}>
                        <td>
                          <strong>{campaign.title}</strong>
                          <br />
                          <small style={{ color: 'var(--text-dim)' }}>{campaign.target_url}</small>
                          {campaign.description && (
                            <>
                              <br />
                              <small style={{ color: 'var(--text-muted)' }}>{campaign.description}</small>
                            </>
                          )}
                        </td>
                        <td>
                          <strong style={{ color: 'var(--accent-emerald)' }}>{formatINR(campaign.fixed_reward)}</strong>
                          <br />
                          <small style={{ color: 'var(--text-dim)' }}>per approved promotion</small>
                          {Number(campaign.fixed_reward) <= 0 && (
                            <>
                              <br />
                              <small style={{ color: 'var(--accent-amber)' }}>
                                Set a reward to publish to the marketplace
                              </small>
                            </>
                          )}
                        </td>
                        <td>
                          {campaign.approved_promotions || 0} / {slots > 0 ? slots : '∞'}
                          <br />
                          <small style={{ color: 'var(--text-dim)' }}>approved</small>
                        </td>
                        <td>
                          <CampaignHealth campaign={campaign} />
                        </td>
                        <td>
                          <StatusBadge status={status} />
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => setEditFor(campaign)}
                              disabled={busyId === campaign._id}
                            >
                              <i className="fa-solid fa-pen-to-square" /> Edit
                            </button>
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handleFund(campaign)}
                              disabled={busyId === campaign._id}
                            >
                              <i className="fa-solid fa-indian-rupee-sign" /> Fund
                            </button>
                            {status === 'ACTIVE' && (
                              <button
                                className="btn btn-secondary"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                onClick={() => handleStatus(campaign, 'PAUSED')}
                                disabled={busyId === campaign._id}
                              >
                                <i className="fa-solid fa-pause" /> Pause
                              </button>
                            )}
                            {['PAUSED', 'DRAFT', 'FUNDED'].includes(status) && (
                              <button
                                className="btn btn-success"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                onClick={() => handleStatus(campaign, 'ACTIVE')}
                                disabled={busyId === campaign._id}
                              >
                                <i className="fa-solid fa-play" /> Activate
                              </button>
                            )}
                            {status !== 'COMPLETED' && (
                              <button
                                className="btn btn-danger"
                                style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                onClick={() => handleStatus(campaign, 'COMPLETED')}
                                disabled={busyId === campaign._id}
                              >
                                <i className="fa-solid fa-flag-checkered" /> Complete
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
            <i className="fa-solid fa-inbox" style={{ color: 'var(--accent-amber)' }} /> Promoter Applications
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Promoter</th>
                  <th>Campaign</th>
                  <th>Pitch</th>
                  <th>Applied</th>
                  <th>Status</th>
                  <th>Decision</th>
                </tr>
              </thead>
              <tbody>
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No applications yet.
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
                        <small style={{ color: 'var(--text-dim)' }}>{formatDate(application.created_at)}</small>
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
          <p style={{ color: 'var(--text-dim)', fontSize: '0.78rem', marginTop: '0.75rem' }}>
            Approving an application reserves one fixed reward. The reward is only settled after a NexusLink admin
            approves the promoter&apos;s proof.
          </p>
        </div>

        <div className="glass-card" style={{ padding: '1.5rem' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <i className="fa-solid fa-camera-retro" style={{ color: 'var(--accent-cyan)' }} /> Promotion Proof Submissions
          </h3>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Promoter</th>
                  <th>Campaign</th>
                  <th>Proof</th>
                  <th>Reward</th>
                  <th>Submitted</th>
                  <th>Admin Status</th>
                </tr>
              </thead>
              <tbody>
                {submissions.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                      No proof submissions yet.
                    </td>
                  </tr>
                ) : (
                  submissions.map((submission) => (
                    <tr key={submission._id}>
                      <td>
                        <strong>{submission.promoter?.name || submission.promoter?.email || 'Promoter'}</strong>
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
                        <small style={{ color: 'var(--text-dim)' }}>{formatDate(submission.created_at)}</small>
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
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p style={{ color: 'var(--text-dim)', fontSize: '0.78rem', marginTop: '0.75rem' }}>
            Reward approvals are performed by NexusLink admins to keep campaign budgets and payouts auditable.
          </p>
        </div>

        {editFor && <CampaignEditModal campaign={editFor} onClose={() => setEditFor(null)} />}
      </section>
    </AccessGate>
  );
}
