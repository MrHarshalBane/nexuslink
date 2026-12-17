import React from 'react';
import { useAuth } from '../context/AuthContext';

const CATEGORY_CARDS = [
  { img: '/assets/cards/skincare.jpg', alt: 'Skincare creator campaign', title: 'Skincare', sub: 'Campaign' },
  { img: '/assets/cards/lifestyle.jpg', alt: 'Lifestyle promotion', title: 'Lifestyle', sub: 'Promotion' },
  { img: '/assets/cards/product.jpg', alt: 'Product showcase', title: 'Product', sub: 'Showcase' },
  { img: '/assets/cards/brand.jpg', alt: 'Brand collaboration', title: 'Brand', sub: 'Collaboration', featured: true },
  { img: '/assets/cards/food.jpg', alt: 'Food and beverage promotion', title: 'Food & Beverage', sub: 'Promotion' },
  { img: '/assets/cards/tech.jpg', alt: 'Technology review', title: 'Tech', sub: 'Review' },
  { img: '/assets/cards/home.jpg', alt: 'Home and living campaign', title: 'Home & Living', sub: 'Campaign' }
];

export default function LandingView() {
  const { openAuthModal } = useAuth();

  return (
    <section className="app-view active" id="view-landing">
      <div className="nl-landing">
        <div className="nl-orb nl-orb-peach" />
        <div className="nl-orb nl-orb-mint" />

        <h1 className="nl-hero-title">
          Turn Real People Into
          <br />
          <span>Your Growth Engine</span>
        </h1>
        <p className="nl-hero-copy">
          Launch campaigns, collaborate with verified promoters,
          <br className="desktop-break" /> track real engagement and grow your brand with authentic reach.
        </p>

        <div className="nl-hero-actions">
          <button
            className="nl-button nl-button-primary"
            onClick={() => openAuthModal('signup', 'client')}
          >
            Start a Campaign <i className="fa-solid fa-arrow-right" />
          </button>
          <button
            className="nl-button nl-button-light"
            onClick={() => openAuthModal('signup', 'promoter')}
          >
            Join as a Promoter
          </button>
        </div>

        <div className="nl-note nl-note-left">
          Authentic
          <br />
          Creators
        </div>
        <div className="nl-note nl-note-right">
          Real
          <br />
          Growth
        </div>

        <div className="nl-card-row" aria-label="Campaign categories">
          {CATEGORY_CARDS.map((card) => (
            <article
              key={card.title}
              className={`nl-category-card${card.featured ? ' nl-category-featured' : ''}`}
            >
              <img src={card.img} alt={card.alt} />
              <div className="nl-card-caption">
                <span className="nl-play">
                  <i className="fa-solid fa-play" />
                </span>
                <strong>{card.title}</strong>
                <span>{card.sub}</span>
              </div>
            </article>
          ))}
        </div>

        <div className="nl-benefits" id="nl-benefits">
          <article className="nl-benefit">
            <span className="nl-benefit-icon">
              <i className="fa-solid fa-user-check" />
            </span>
            <h3>Verified Promoters</h3>
            <p>
              Work with real and trusted
              <br />
              creators.
            </p>
          </article>
          <article className="nl-benefit">
            <span className="nl-benefit-icon">
              <i className="fa-solid fa-wallet" />
            </span>
            <h3>Secure Payments</h3>
            <p>
              Transparent and on-time
              <br />
              payouts.
            </p>
          </article>
          <article className="nl-benefit">
            <span className="nl-benefit-icon">
              <i className="fa-solid fa-chart-line" />
            </span>
            <h3>Real-time Tracking</h3>
            <p>
              Track clicks, conversions
              <br />
              and ROI.
            </p>
          </article>
          <article className="nl-benefit">
            <span className="nl-benefit-icon">
              <i className="fa-solid fa-shield-halved" />
            </span>
            <h3>Fraud Protection</h3>
            <p>
              AI-powered fraud detection
              <br />
              for authentic growth.
            </p>
          </article>
        </div>

        <div className="nl-below-fold">
          <div className="nl-section-heading">
            <span>Built for authentic growth</span>
            <h2>Better campaigns. Real communities.</h2>
            <p>
              NexusLink helps brands work with trusted promoters while tracking engagement and protecting campaign
              budgets.
            </p>
          </div>
          <div className="landing-grid-3">
            <article className="glass-card landing-feature-card">
              <div className="feature-icon-box feature-icon-emerald">
                <i className="fa-solid fa-coins" />
              </div>
              <h3>Transparent Rewards</h3>
              <p>
                Every verified click follows a clear reward split, with campaign activity and payouts recorded for
                review.
              </p>
            </article>
            <article className="glass-card landing-feature-card">
              <div className="feature-icon-box feature-icon-blue">
                <i className="fa-solid fa-shield-virus" />
              </div>
              <h3>Anti-Fraud Protection</h3>
              <p>
                Traffic checks help flag suspicious user agents, datacenter traffic and repeated clicks before rewards
                are issued.
              </p>
            </article>
            <article className="glass-card landing-feature-card">
              <div className="feature-icon-box feature-icon-cyan">
                <i className="fa-solid fa-chart-simple" />
              </div>
              <h3>Campaign Insights</h3>
              <p>Track campaign activity, referral clicks and performance from a central dashboard.</p>
            </article>
          </div>
          <div className="nl-final-cta">
            <div>
              <h2>Ready to grow with real people?</h2>
              <p>Start a campaign or join the promoter community.</p>
            </div>
            <button
              className="nl-button nl-button-primary"
              onClick={() => openAuthModal('signup', 'client')}
            >
              Get Started <i className="fa-solid fa-arrow-right" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
