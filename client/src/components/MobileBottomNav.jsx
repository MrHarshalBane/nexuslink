import React from 'react';

const NAV_ITEMS = [
  { id: 'landing', icon: 'fa-solid fa-house', label: 'Home' },
  { id: 'brand', icon: 'fa-solid fa-building', label: 'Brand' },
  { id: 'promoter', icon: 'fa-solid fa-users-viewfinder', label: 'Promoter' },
  { id: 'admin', icon: 'fa-solid fa-shield-halved', label: 'Admin' }
];

export default function MobileBottomNav({ activeTab, onNavigate }) {
  return (
    <nav className="mobile-bottom-nav" id="mobile-nav">
      {NAV_ITEMS.map((item) => (
        <button
          key={item.id}
          className={`mobile-bottom-btn${activeTab === item.id ? ' active' : ''}`}
          id={`mob-tab-${item.id}`}
          onClick={() => onNavigate(item.id)}
        >
          <i className={item.icon} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
