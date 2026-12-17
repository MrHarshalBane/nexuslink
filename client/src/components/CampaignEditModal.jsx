import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { formatINR } from '../utils/formatters';

function initialForm(campaign) {
  return {
    title: campaign.title || '',
    targetUrl: campaign.target_url || '',
    description: campaign.description || '',
    fixedReward: String(Number(campaign.fixed_reward) || 0),
    totalSlots: String(Number(campaign.total_slots) || 0),
    geo: (campaign.geo_target || []).join(', '),
    niches: (campaign.community_niches || []).join(', ')
  };
}

export default function CampaignEditModal({ campaign, onClose }) {
  const { updateCampaign } = useData();
  const [form, setForm] = useState(() => initialForm(campaign));
  const [submitting, setSubmitting] = useState(false);

  const reserved = Number(campaign.reserved_amount) || 0;
  const approved = Number(campaign.approved_promotions) || 0;
  const rewardLocked = reserved > 0;
  const fixedRewardValue = Number(form.fixedReward) || 0;
  const reservedSlots = fixedRewardValue > 0 ? Math.ceil(reserved / fixedRewardValue) : 0;
  const minimumSlots = approved + reservedSlots;

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    const payload = {
      title: form.title.trim(),
      target_url: form.targetUrl.trim(),
      description: form.description.trim(),
      total_slots: Number(form.totalSlots) || 0,
      geo_target: form.geo.split(',').map((item) => item.trim()).filter(Boolean),
      community_niches: form.niches.split(',').map((item) => item.trim()).filter(Boolean)
    };
    if (!rewardLocked) payload.fixed_reward = Number(form.fixedReward);
    const result = await updateCampaign(campaign._id, payload);
    setSubmitting(false);
    if (result) onClose();
  }

  const fixedReward = Number(form.fixedReward) || 0;
  const fundingLeft = Number(campaign.remaining_budget) || 0;
  const affordableSlots = fixedReward > 0 ? Math.floor(fundingLeft / fixedReward) : 0;

  return (
    <div className="modal-overlay open">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Edit Campaign</h3>
          <button
            type="button"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
            onClick={onClose}
          >
            &times;
          </button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: '1rem' }}>
          {rewardLocked
            ? 'The fixed reward is locked while a reward is reserved for a promoter. You can still update the brief and targeting.'
            : 'Set a fixed reward to publish this campaign to the promoter marketplace. Existing campaign funding is used as the budget.'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Campaign Title</label>
            <input
              type="text"
              className="form-input"
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              required
              maxLength={160}
            />
          </div>

          <div className="form-group">
            <label>Destination URL</label>
            <input
              type="url"
              className="form-input"
              value={form.targetUrl}
              onChange={(event) => update('targetUrl', event.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Campaign Brief</label>
            <textarea
              className="form-input"
              rows={3}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Fixed Reward (₹)</label>
              <input
                type="number"
                className="form-input"
                min="1"
                step="1"
                value={form.fixedReward}
                onChange={(event) => update('fixedReward', event.target.value)}
                disabled={rewardLocked}
                required
              />
            </div>
            <div className="form-group">
              <label>Promoter Slots</label>
              <input
                type="number"
                className="form-input"
                min={minimumSlots > 0 ? minimumSlots : 0}
                step="1"
                value={form.totalSlots}
                onChange={(event) => update('totalSlots', event.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap',
              padding: '0.7rem 0.9rem',
              marginBottom: '1rem',
              borderRadius: 8,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.8rem',
              color: 'var(--text-muted)'
            }}
          >
            <span>
              Available budget: <strong style={{ color: 'var(--text-main)' }}>{formatINR(fundingLeft)}</strong>
            </span>
            <span>
              {fixedReward > 0 ? (
                <>
                  Covers <strong style={{ color: 'var(--text-main)' }}>{affordableSlots}</strong> reward
                  {affordableSlots === 1 ? '' : 's'} before promoting.
                </>
              ) : (
                <span style={{ color: 'var(--accent-amber)' }}>
                  <i className="fa-solid fa-triangle-exclamation" /> Set a fixed reward to enable applications.
                </span>
              )}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Geo Targets</label>
              <input
                type="text"
                className="form-input"
                placeholder="India, Global"
                value={form.geo}
                onChange={(event) => update('geo', event.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Community Niches</label>
              <input
                type="text"
                className="form-input"
                placeholder="Crypto, Trading, Gaming"
                value={form.niches}
                onChange={(event) => update('niches', event.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }}
            disabled={submitting}
          >
            <i className="fa-solid fa-floppy-disk" /> {submitting ? 'Saving...' : 'Save Campaign Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
