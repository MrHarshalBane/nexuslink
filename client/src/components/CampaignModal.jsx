import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { formatINR } from '../utils/formatters';

const EMPTY_FORM = {
  title: '',
  targetUrl: '',
  description: '',
  fixedReward: '500',
  totalSlots: '10',
  funding: '5000',
  geo: 'Global',
  niches: 'WhatsApp, Telegram, Instagram'
};

export default function CampaignModal() {
  const { campaignModalOpen, setCampaignModalOpen, createCampaign } = useData();
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    const result = await createCampaign({
      title: form.title.trim(),
      target_url: form.targetUrl.trim(),
      description: form.description.trim(),
      fixed_reward: Number(form.fixedReward),
      total_slots: Number(form.totalSlots),
      funding_amount: Number(form.funding),
      geo_target: form.geo
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      community_niches: form.niches
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    });
    setSubmitting(false);
    if (result) setForm(EMPTY_FORM);
  }

  const fixedReward = Number(form.fixedReward) || 0;
  const funding = Number(form.funding) || 0;
  const slots = Number(form.totalSlots) || 0;
  const affordableSlots = fixedReward > 0 ? Math.floor(funding / fixedReward) : 0;

  return (
    <div className={`modal-overlay${campaignModalOpen ? ' open' : ''}`} id="modal-campaign">
      <div className="modal-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Launch a Fixed-Reward Campaign</h3>
          <button
            type="button"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
            onClick={() => setCampaignModalOpen(false)}
          >
            &times;
          </button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: '1rem' }}>
          Fund the campaign upfront. NexusLink reserves one fixed reward when you approve a promoter and releases it
          after an admin verifies the promotion. Promoters are paid by NexusLink, not directly by you.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Campaign Title</label>
            <input
              type="text"
              id="camp-title"
              className="form-input"
              placeholder="e.g. NexusStaking Community Launch"
              value={form.title}
              onChange={(e) => update('title', e.target.value)}
              required
              maxLength={160}
            />
          </div>

          <div className="form-group">
            <label>Destination URL</label>
            <input
              type="url"
              id="camp-url"
              className="form-input"
              placeholder="https://mydefi.io/launch"
              value={form.targetUrl}
              onChange={(e) => update('targetUrl', e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Campaign Brief</label>
            <textarea
              className="form-input"
              rows={3}
              placeholder="What should promoters communicate, and what proof is required?"
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Fixed Reward (₹)</label>
              <input
                type="number"
                id="camp-reward"
                className="form-input"
                min="1"
                step="1"
                value={form.fixedReward}
                onChange={(e) => update('fixedReward', e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Promoter Slots</label>
              <input
                type="number"
                id="camp-slots"
                className="form-input"
                min="0"
                step="1"
                value={form.totalSlots}
                onChange={(e) => update('totalSlots', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Upfront Funding (₹)</label>
              <input
                type="number"
                id="camp-budget"
                className="form-input"
                min="1"
                step="100"
                value={form.funding}
                onChange={(e) => update('funding', e.target.value)}
                required
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '1rem',
              flexWrap: 'wrap',
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              borderRadius: 8,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.82rem',
              color: 'var(--text-muted)'
            }}
          >
            <span>
              Funding covers <strong style={{ color: 'var(--text-main)' }}>{affordableSlots}</strong> reward
              {affordableSlots === 1 ? '' : 's'} at {formatINR(fixedReward)} each.
            </span>
            <span>
              {slots > 0 && affordableSlots < slots ? (
                <span style={{ color: 'var(--accent-amber)' }}>
                  <i className="fa-solid fa-triangle-exclamation" /> Add funding to cover all {slots} slots.
                </span>
              ) : (
                <span style={{ color: 'var(--accent-emerald)' }}>
                  <i className="fa-solid fa-circle-check" /> Slots fully funded.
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
                onChange={(e) => update('geo', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Community Niches</label>
              <input
                type="text"
                className="form-input"
                placeholder="Crypto, Trading, Gaming"
                value={form.niches}
                onChange={(e) => update('niches', e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }}
            disabled={submitting}
          >
            <i className="fa-solid fa-rocket" /> {submitting ? 'Funding Campaign...' : 'Fund & Launch Campaign'}
          </button>
        </form>
      </div>
    </div>
  );
}
