import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState({ visible: false, text: 'Operation completed' });
  const timerRef = useRef(null);

  const showToast = useCallback((text) => {
    setToast({ visible: true, text });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className={`toast${toast.visible ? ' show' : ''}`} id="toast">
        <i className="fa-solid fa-circle-check" style={{ color: 'var(--accent-emerald)' }} />
        <span id="toast-text">{toast.text}</span>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
