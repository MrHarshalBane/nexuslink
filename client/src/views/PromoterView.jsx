import React, { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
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
  NOT_SUBMITTED: 'badge-indigo'
};

function StatusBadge({ status }) {
  const value = String(status || 'PENDING').toUpperCase();
  return <span className={`badge ${STATUS_STYLES[value] || 'badge-indigo'}`}>{value.replace('_', ' ')}</span>;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function ScreenshotPicker({ files, onChange, disabled }) {
  async function handleFiles(event) {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (selected.length === 0) return;
    const next = [];
    for (const file of selected) {
      const dataUrl = await readFileAsDataUrl(file);
      next.push({ name: file.name, preview: dataUrl, dataUrl });
    }
    onChange([...files, ...next].slice(0, 8));
  }

  return (
    <div>
      <input type="file" accept="image/*" multiple className="form-input" onChange={handleFiles} disabled={disabled} />
      {files.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '0.75rem' }}>
          {files.map((shot, index) => (
            <div
              key={`${shot.name}-${index}`}
              style={{
                position: 'relative',
                width: 96,
                height: 74,
                borderRadius: 8,
                overflow: 'hidden',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <img src={shot.preview} alt={shot.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <button
                type="button"
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                style={{
                  position: 'absolute',
                  top: 3,
                  right: 3,
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(0,0,0,0.7)',
                  color: '#fff',
                  fontSize: '0.65rem',
                  cursor: 'pointer'
                }}
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function VerificationPanel({ user, onSubmit, disabled }) {
  const [channels, setChannels] = useState(
    Array.isArray(user.verification_channels) && user.verification_channels.length > 0
      ? user.verification_channels.join(', ')
      : ''
  );
  const [notes, setNotes] = useState(user.verification_notes || '');
  const [upiId, setUpiId] = useState(user.upi_id || '');
  const [screenshots, setScreenshots] = useState([]);

  const status = String(user.verification_status || 'NOT_SUBMITTED').toUpperCase();
  const rejected = status === 'REJECTED';

  async function handleSubmit(event) {
    event.preventDefault();
    await onSubmit({
      verification_channels: channels
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      verification_notes: notes,
      upi_id: upiId,
      screenshots
    });
    setScreenshots([]);
  }

  return (
    <div className="glass-card" style={{ padding: '1.75rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <i className="fa-solid fa-user-shield" style={{ color: 'var(--primary)' }} /> Promoter Verification
        </h3>
        <StatusBadge status={status} />
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
        Submit proof of the communities you own or manage. A NexusLink admin reviews every promoter before campaign
        applications are unlocked.
      </p>

      {rejected && user.review_note && (
        <div
          style={{
            padding: '0.85rem 1rem',
            marginBottom: '1rem',
            borderRadius: 8,
            border: '1px solid rgba(244, 63, 94, 0.4)',
            background: 'rgba(244, 63, 94, 0.08)'
          }}
        >
          <strong style={{ color: 'var(--accent-rose)' }}>Admin review note:</strong> {user.review_note}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Social Accounts / Community Groups</label>
          <input
            type="text"
            className="form-input"
            placeholder="e.g. WhatsApp Group (2,400 members), Instagram @handle, Telegram channel"
            value={channels}
            onChange={(event) => setChannels(event.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>Audience &amp; Reach Details</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="Describe your channels, audience size, niche and how you will promote campaigns."
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label>UPI ID for payouts</label>
          <input
            type="text"
            className="form-input"
            placeholder="name@bank"
            value={upiId}
            onChange={(event) => setUpiId(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label>Proof Screenshots</label>
          <ScreenshotPicker files={screenshots} onChange={setScreenshots} disabled={disabled} />
        </div>

        <button type="submit" className="btn btn-primary" disabled={disabled}>
          <i className="fa-solid fa-paper-plane" /> {disabled ? 'Submitting...' : 'Submit for Admin Review'}
        </button>
      </form>
    </div>
  );
}

function ProofModal({ assignment, onClose, onSubmit, disabled }) {
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState([]);

  if (!assignment) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    const ok = await onSubmit({ assignment, notes, files });
    if (ok) onClose();
  }

  return (
    <div className="modal-overlay open">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Submit Promotion Proof</h3>
          <button
            type="button"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
            onClick={onClose}
          >
            &times;
          </button>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          {assignment.campaign?.title || 'Campaign'} · Reward reserve {formatINR(assignment.reserved_reward)}
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>What did you post, and where?</label>
            <textarea
              className="form-input"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Share the channel/group names, post link or any notes for the reviewer."
              required
            />
          </div>
          <div className="form-group">
            <label>Screenshots</label>
            <ScreenshotPicker files={files} onChange={setFiles} disabled={disabled} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={disabled}>
            <i className="fa-solid fa-upload" /> {disabled ? 'Submitting...' : 'Submit Proof for Admin Review'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function PromoterView() {
  const { currentUser, refreshProfile, updateProfile } = useAuth();
  const {
    promoterDashboard,
    marketplace,
    myAssignments,
    mySubmissions,
    myPayouts,
    submitVerification,
    submitPromotion,
    applyToCampaign,
    requestPayout,
    uploadImage,
    loading
  } = useData();

  const [busy, setBusy] = useState(false);
  const [proofFor, setProofFor] = useState(null);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutUpi, setPayoutUpi] = useState(currentUser.upi_id || '');
  const [upiDraft, setUpiDraft] = useState(currentUser.upi_id || '');

  const earnings = useMemo(() => {
    const fromDashboard = promoterDashboard || {};
    const fromPayouts = myPayouts?.earnings || {};
    return {
      availableBalance: Number(fromDashboard.availableBalance ?? fromPayouts.availableBalance ?? 0),
      approvedEarnings: Number(fromDashboard.approvedEarnings ?? fromPayouts.approvedEarnings ?? 0),
      paidEarnings: Number(fromDashboard.paidEarnings ?? fromPayouts.paidEarnings ?? 0),
      pendingPayouts: Number(fromDashboard.pendingPayouts ?? fromPayouts.pendingPayouts ?? 0),
      activeAssignments: Number(
        fromDashboard.activeAssignments ??
          (myAssignments || []).filter((assignment) => assignment.status === 'ACTIVE').length
      ),
      marketplaceCampaigns: Number(fromDashboard.marketplaceCampaigns ?? (marketplace || []).length)
    };
  }, [promoterDashboard, myPayouts, myAssignments, marketplace]);

  const verificationStatus = String(currentUser.verification_status || 'NOT_SUBMITTED').toUpperCase();
  const verified = verificationStatus === 'APPROVED';

  async function uploadScreenshots(files) {
    const urls = [];
    for (const file of files) {
      const uploaded = await uploadImage(file.dataUrl, file.name);
      urls.push(uploaded?.url || file.dataUrl);
    }
    return urls;
  }

  async function handleVerification(payload) {
    setBusy(true);
    const screenshotUrls = payload.screenshots.length > 0 ? await uploadScreenshots(payload.screenshots) : [];
    if (payload.screenshots.length > 0 && screenshotUrls.length === 0) {
      setBusy(false);
      return;
    }
    const ok = await submitVerification({
      verification_channels: payload.verification_channels,
      verification_notes: payload.verification_notes,
      verification_screenshots: screenshotUrls,
      upi_id: payload.upi_id
    });
    if (ok) await refreshProfile();
    setBusy(false);
  }

  async function handleProofSubmit({ assignment, notes, files }) {
    setBusy(true);
    const proofUrls = files.length > 0 ? await uploadScreenshots(files) : [];
    if (proofUrls.length === 0) {
      setBusy(false);
      return false;
    }
    const result = await submitPromotion({
      campaign_id: assignment.campaign_id,
      assignment_id: assignment._id,
      proof_urls: proofUrls,
      proof_notes: notes
    });
    setBusy(false);
    return Boolean(result);
  }

  async function handleApply(campaign) {
    const note = window.prompt(`Why are you a good fit for "${campaign.title}"? (optional)`, '');
    if (note === null) return;
    setBusy(true);
    await applyToCampaign(campaign._id, note);
    setBusy(false);
  }

  async function handlePayoutRequest(event) {
    event.preventDefault();
    const amount = Number(payoutAmount);
    setBusy(true);
    const result = await requestPayout(amount, payoutUpi || currentUser.upi_id);
    if (result) setPayoutAmount('');
    setBusy(false);
  }

  async function handleUpiSave(event) {
    event.preventDefault();
    setBusy(true);
    const updated = await updateProfile({ upi_id: upiDraft });
    if (updated) setPayoutUpi(updated.upi_id || upiDraft);
    setBusy(false);
  }

  return (
    <AccessGate
      role={ROLES.PROMOTER}
      title="Sign in to your Promoter dashboard"
      description="Get verified, apply to funded campaigns, submit proof and receive UPI payouts from NexusLink."
    >
      <section className="app-view active" id="view-promoter">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 800 }}>
              Promoter Portal{' '}
              {verified && (
                <span className="badge badge-emerald" style={{ fontSize: '0.7rem', verticalAlign: 'middle' }}>
                  VERIFIED
                </span>
              )}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Apply to funded campaigns, submit promotion proof and get a fixed reward approved per verified promotion.
            </p>
          </div>
          <button className="btn btn-secondary" onClick={refreshProfile}>
            <i className="fa-solid fa-rotate" /> Refresh Status
          </button>
        </div>

        {!verified ? (
          <VerificationPanel user={currentUser} onSubmit={handleVerification} disabled={busy} />
        ) : (
          <>
            <div className="metrics-grid">
              <div className="glass-card metric-card emerald">
                <div className="metric-label">Available Balance</div>
                <div className="metric-value">{formatINR(earnings.availableBalance)}</div>
                <div className="metric-sub">Approved rewards minus pending payouts</div>
              </div>
              <div className="glass-card metric-card cyan">
                <div className="metric-label">Approved Earnings</div>
                <div className="metric-value">{formatINR(earnings.approvedEarnings)}</div>
                <div className="metric-sub">{formatINR(earnings.paidEarnings)} already paid via UPI</div>
              </div>
              <div className="glass-card metric-card">
                <div className="metric-label">Active Assignments</div>
                <div className="metric-value">{earnings.activeAssignments}</div>
                <div className="metric-sub">{earnings.marketplaceCampaigns} campaigns open now</div>
              </div>
              <div className="glass-card metric-card rose">
                <div className="metric-label">Pending Payouts</div>
                <div className="metric-value">{formatINR(earnings.pendingPayouts)}</div>
                <div className="metric-sub">Being processed by NexusLink</div>
              </div>
            </div>

            <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <i className="fa-solid fa-shop" style={{ color: 'var(--primary)' }} /> Campaign Marketplace
              </h3>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Brand</th>
                      <th>Fixed Reward</th>
                      <th>Slots</th>
                      <th>Budget Left</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(marketplace || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                          {loading ? 'Loading campaigns...' : 'No funded campaigns are open right now.'}
                        </td>
                      </tr>
                    ) : (
                      marketplace.map((campaign) => {
                        const application = campaign.my_application;
                        const assignment = campaign.my_assignment;
                        const appStatus = application ? String(application.status || 'PENDING').toUpperCase() : '';
                        const slots = Number(campaign.total_slots) || 0;
                        const hasProof = assignmentsForCampaign(mySubmissions, campaign._id);
                        let action;
                        if (hasProof) {
                          action = <small style={{ color: 'var(--text-dim)' }}>Proof submitted</small>;
                        } else if (assignment && assignment.status === 'ACTIVE') {
                          action = (
                            <button className="btn btn-primary" style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }} onClick={() => setProofFor(assignment)}>
                              <i className="fa-solid fa-camera" /> Submit Proof
                            </button>
                          );
                        } else if (appStatus === 'PENDING') {
                          action = <small style={{ color: 'var(--accent-amber)' }}>Application pending</small>;
                        } else if (appStatus === 'APPROVED') {
                          action = <small style={{ color: 'var(--accent-emerald)' }}>Approved</small>;
                        } else {
                          action = (
                            <button
                              className="btn btn-primary"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                              onClick={() => handleApply(campaign)}
                              disabled={busy}
                            >
                              <i className="fa-solid fa-paper-plane" /> {appStatus === 'REJECTED' ? 'Reapply' : 'Apply'}
                            </button>
                          );
                        }

                        return (
                          <tr key={campaign._id}>
                            <td>
                              <strong>{campaign.title}</strong>
                              {campaign.description && (
                                <>
                                  <br />
                                  <small style={{ color: 'var(--text-dim)' }}>{campaign.description}</small>
                                </>
                              )}
                            </td>
                            <td>{campaign.brand_name || 'Brand'}</td>
                            <td>
                              <strong style={{ color: 'var(--accent-emerald)' }}>{formatINR(campaign.fixed_reward)}</strong>
                              <br />
                              <small style={{ color: 'var(--text-dim)' }}>per approved promotion</small>
                            </td>
                            <td>
                              {campaign.approved_promotions || 0} / {slots > 0 ? slots : '∞'}
                            </td>
                            <td>{formatINR(campaign.remaining_budget)}</td>
                            <td>
                              <StatusBadge status={campaign.status} />
                            </td>
                            <td>{action}</td>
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
                <i className="fa-solid fa-list-check" style={{ color: 'var(--accent-cyan)' }} /> Your Active Assignments
              </h3>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Reserved Reward</th>
                      <th>Assigned</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(myAssignments || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                          No assignments yet. Apply to a campaign to get started.
                        </td>
                      </tr>
                    ) : (
                      myAssignments.map((assignment) => {
                        const pendingSubmission = (mySubmissions || []).find(
                          (submission) =>
                            submission.assignment_id === assignment._id &&
                            ['PENDING', 'APPROVED'].includes(String(submission.status).toUpperCase())
                        );
                        return (
                          <tr key={assignment._id}>
                            <td>
                              <strong>{assignment.campaign?.title || 'Campaign'}</strong>
                            </td>
                            <td>
                              <strong style={{ color: 'var(--accent-emerald)' }}>{formatINR(assignment.reserved_reward)}</strong>
                            </td>
                            <td>
                              <small style={{ color: 'var(--text-dim)' }}>{formatDate(assignment.created_at)}</small>
                            </td>
                            <td>
                              <StatusBadge status={assignment.status} />
                            </td>
                            <td>
                              {assignment.status === 'ACTIVE' && !pendingSubmission ? (
                                <button
                                  className="btn btn-primary"
                                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.72rem' }}
                                  onClick={() => setProofFor(assignment)}
                                >
                                  <i className="fa-solid fa-camera" /> Submit Proof
                                </button>
                              ) : (
                                <small style={{ color: 'var(--text-dim)' }}>
                                  {pendingSubmission
                                    ? `Proof ${String(pendingSubmission.status).toLowerCase()}`
                                    : assignment.status === 'COMPLETED'
                                      ? 'Reward settled'
                                      : 'Inactive'}
                                </small>
                              )}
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
                <i className="fa-solid fa-camera-retro" style={{ color: 'var(--accent-cyan)' }} /> Your Proof Submissions
              </h3>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th>Proof</th>
                      <th>Reward</th>
                      <th>Submitted</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(mySubmissions || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                          No proof submitted yet.
                        </td>
                      </tr>
                    ) : (
                      mySubmissions.map((submission) => (
                        <tr key={submission._id}>
                          <td>
                            <strong>{submission.campaign?.title || 'Campaign'}</strong>
                          </td>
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
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1.15rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <i className="fa-solid fa-wallet" style={{ color: 'var(--accent-emerald)' }} /> Request UPI Payout
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: '1rem' }}>
                  Available: <strong>{formatINR(earnings.availableBalance)}</strong>. NexusLink processes payouts
                  manually to your UPI ID.
                </p>
                <form onSubmit={handlePayoutRequest}>
                  <div className="form-group">
                    <label>Amount (₹)</label>
                    <input
                      type="number"
                      className="form-input"
                      min="1"
                      step="1"
                      max={earnings.availableBalance || undefined}
                      value={payoutAmount}
                      onChange={(event) => setPayoutAmount(event.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>UPI ID</label>
                    <input
                      type="text"
                      className="form-input"
                      value={payoutUpi}
                      onChange={(event) => setPayoutUpi(event.target.value)}
                      placeholder="name@bank"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busy || earnings.availableBalance <= 0}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <i className="fa-solid fa-paper-plane" /> Request Payout
                  </button>
                </form>
              </div>

              <div className="glass-card" style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1.15rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <i className="fa-solid fa-user-pen" style={{ color: 'var(--accent-cyan)' }} /> Payout Profile
                </h3>
                <form onSubmit={handleUpiSave}>
                  <div className="form-group">
                    <label>Saved UPI ID</label>
                    <input
                      type="text"
                      className="form-input"
                      value={upiDraft}
                      onChange={(event) => setUpiDraft(event.target.value)}
                      placeholder="name@bank"
                    />
                  </div>
                  <button type="submit" className="btn btn-secondary" disabled={busy}>
                    <i className="fa-solid fa-floppy-disk" /> Save UPI ID
                  </button>
                </form>
                <div style={{ marginTop: '1rem', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                  Status: <StatusBadge status={verificationStatus} />
                </div>
              </div>
            </div>

            <div className="glass-card" style={{ padding: '1.5rem', marginTop: '1.5rem' }}>
              <h3 style={{ fontSize: '1.15rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <i className="fa-solid fa-receipt" style={{ color: 'var(--primary)' }} /> Payout History
              </h3>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Requested</th>
                      <th>Amount</th>
                      <th>UPI ID</th>
                      <th>Status</th>
                      <th>Reference / Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(myPayouts?.payouts || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '1.5rem' }}>
                          No payout requests yet.
                        </td>
                      </tr>
                    ) : (
                      myPayouts.payouts.map((payout) => (
                        <tr key={payout._id}>
                          <td>
                            <small style={{ color: 'var(--text-dim)' }}>{formatDate(payout.created_at)}</small>
                          </td>
                          <td>
                            <strong>{formatINR(payout.amount)}</strong>
                          </td>
                          <td>
                            <code>{payout.upi_id}</code>
                          </td>
                          <td>
                            <StatusBadge status={payout.status} />
                          </td>
                          <td>
                            <small>{payout.transaction_reference || payout.admin_note || '—'}</small>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        <ProofModal
          assignment={proofFor}
          onClose={() => setProofFor(null)}
          onSubmit={handleProofSubmit}
          disabled={busy}
        />
      </section>
    </AccessGate>
  );
}

function assignmentsForCampaign(submissions, campaignId) {
  return (submissions || []).some(
    (submission) =>
      submission.campaign_id === campaignId &&
      ['PENDING', 'APPROVED'].includes(String(submission.status).toUpperCase())
  );
}
