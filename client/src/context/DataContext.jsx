import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { apiJson, fetchApi } from '../api/client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { isAdmin, isBrand, isPromoter } from '../utils/roles';

const DataContext = createContext(null);

const INITIAL_STATE = {
  loading: false,
  brandDashboard: null,
  myCampaigns: [],
  brandApplications: [],
  brandSubmissions: [],
  promoterDashboard: null,
  marketplace: [],
  myAssignments: [],
  mySubmissions: [],
  myPayouts: { payouts: [], earnings: null },
  adminDashboard: null,
  adminApplications: [],
  adminSubmissions: [],
  verifications: [],
  adminPayouts: { payouts: [] },
  auditLogs: [],
  ledger: []
};

async function load(path, fallback = null) {
  try {
    return await apiJson(path);
  } catch (err) {
    if (err.status !== 401 && err.status !== 403) {
      console.warn(`[Data] Failed to load ${path}:`, err.message);
    }
    return fallback;
  }
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export function DataProvider({ children }) {
  const { currentUser, refreshProfile, updateCurrentUser } = useAuth();
  const { showToast } = useToast();
  const [state, setState] = useState(INITIAL_STATE);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);

  const refreshAll = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    const role = currentUser.role;

    try {
      if (isBrand(role)) {
        const [brandDashboard, myCampaigns, brandApplications, brandSubmissions] = await Promise.all([
          load('/api/brand/dashboard'),
          load('/api/brand/campaigns', []),
          load('/api/brand/applications', []),
          load('/api/brand/submissions', [])
        ]);

        setState((prev) => ({
          ...prev,
          brandDashboard,
          myCampaigns: myCampaigns || [],
          brandApplications: brandApplications || [],
          brandSubmissions: brandSubmissions || []
        }));
      } else if (isPromoter(role)) {
        const [promoterDashboard, marketplace, myAssignments, mySubmissions, myPayouts] = await Promise.all([
          load('/api/promoter/dashboard'),
          load('/api/promoter/marketplace', []),
          load('/api/promoter/assignments', []),
          load('/api/promoter/submissions', []),
          load('/api/promoter/payouts', { payouts: [], earnings: null })
        ]);

        setState((prev) => ({
          ...prev,
          promoterDashboard,
          marketplace: marketplace || [],
          myAssignments: myAssignments || [],
          mySubmissions: mySubmissions || [],
          myPayouts: myPayouts || { payouts: [], earnings: null }
        }));
      } else if (isAdmin(role)) {
        const [adminDashboard, adminApplications, adminSubmissions, verifications, adminPayouts, auditLogs, ledger] =
          await Promise.all([
            load('/api/admin/dashboard'),
            load('/api/admin/applications', []),
            load('/api/admin/submissions', []),
            load('/api/admin/promoters', []),
            load('/api/admin/payouts', { payouts: [] }),
            load('/api/admin/audit-logs', { logs: [] }),
            load('/api/admin/ledger', [])
          ]);

        setState((prev) => ({
          ...prev,
          adminDashboard,
          adminApplications: adminApplications || [],
          adminSubmissions: adminSubmissions || [],
          verifications: verifications || [],
          adminPayouts: adminPayouts || { payouts: [] },
          auditLogs: auditLogs?.logs || [],
          ledger: ledger || []
        }));
      }
    } finally {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, [currentUser.id, currentUser.role]);

  useEffect(() => {
    // Clear the previous account's role-specific data before loading the new one.
    setState({ ...INITIAL_STATE, loading: true });
    refreshAll();
  }, [refreshAll]);

  const runAction = useCallback(
    async (fn, successMessage, failureFallback = 'Something went wrong. Please try again.') => {
      try {
        const result = await fn();
        if (successMessage) showToast(typeof successMessage === 'function' ? successMessage(result) : successMessage);
        await refreshAll();
        return result;
      } catch (err) {
        showToast(err.message || failureFallback);
        return null;
      }
    },
    [refreshAll, showToast]
  );

  const createCampaign = useCallback(
    (payload) =>
      runAction(
        async () => {
          const data = await apiJson('/api/brand/campaigns', { method: 'POST', body: payload });
          setCampaignModalOpen(false);
          return data;
        },
        'Campaign created and funded successfully.'
      ),
    [runAction]
  );

  const fundCampaign = useCallback(
    (id, amount) =>
      runAction(
        () => apiJson(`/api/brand/campaigns/${id}/fund`, { method: 'POST', body: { amount } }),
        'Campaign funding added.'
      ),
    [runAction]
  );

  const updateCampaign = useCallback(
    (id, payload) =>
      runAction(
        () => apiJson(`/api/brand/campaigns/${id}`, { method: 'PATCH', body: payload }),
        'Campaign details updated.'
      ),
    [runAction]
  );

  const updateCampaignStatus = useCallback(
    (id, status) =>
      runAction(
        () => apiJson(`/api/brand/campaigns/${id}/status`, { method: 'POST', body: { status } }),
        `Campaign ${String(status).toLowerCase()}.`
      ),
    [runAction]
  );

  const applyToCampaign = useCallback(
    (id, note = '') =>
      runAction(
        () => apiJson(`/api/promoter/campaigns/${id}/apply`, { method: 'POST', body: { note } }),
        'Application submitted. The brand will review it shortly.'
      ),
    [runAction]
  );

  const reviewApplication = useCallback(
    (id, status, reviewNote = '') =>
      runAction(
        () => {
          const path = isAdmin(currentUser.role)
            ? `/api/admin/applications/${id}/review`
            : `/api/brand/applications/${id}/review`;
          return apiJson(path, { method: 'POST', body: { status, review_note: reviewNote } });
        },
        status === 'APPROVED' ? 'Application approved and reward reserved.' : 'Application rejected.'
      ),
    [currentUser.role, runAction]
  );

  const submitPromotion = useCallback(
    (payload) =>
      runAction(
        () => apiJson('/api/promoter/submissions', { method: 'POST', body: payload }),
        'Promotion proof submitted for review.'
      ),
    [runAction]
  );

  const reviewSubmission = useCallback(
    (id, status, reviewNote = '') =>
      runAction(
        () =>
          apiJson(`/api/admin/submissions/${id}/review`, {
            method: 'POST',
            body: { status, review_note: reviewNote }
          }),
        status === 'APPROVED' ? 'Submission approved and reward settled.' : 'Submission rejected.'
      ),
    [runAction]
  );

  const submitVerification = useCallback(
    async (payload) => {
      const result = await runAction(
        () => apiJson('/api/promoter/verification', { method: 'POST', body: payload }),
        'Verification proof submitted. Awaiting admin review.'
      );
      if (result?.user) updateCurrentUser(result.user);
      await refreshProfile();
      return Boolean(result);
    },
    [refreshProfile, runAction, updateCurrentUser]
  );

  const reviewPromoter = useCallback(
    (id, status, reviewNote = '') =>
      runAction(
        () =>
          apiJson(`/api/admin/promoters/${id}/review`, {
            method: 'POST',
            body: { status, review_note: reviewNote }
          }),
        `Promoter ${status === 'APPROVED' ? 'approved' : 'rejected'}.`
      ),
    [runAction]
  );

  const requestPayout = useCallback(
    (amount, upiId) =>
      runAction(
        () => apiJson('/api/promoter/payouts', { method: 'POST', body: { amount, upi_id: upiId } }),
        'Payout request submitted to the NexusLink admin team.'
      ),
    [runAction]
  );

  const resolvePayout = useCallback(
    (id, action, { transactionReference = '', note = '' } = {}) =>
      runAction(
        () =>
          apiJson(`/api/admin/payouts/${id}/resolve`, {
            method: 'POST',
            body: { action, transaction_reference: transactionReference, admin_note: note }
          }),
        action === 'pay' ? 'Payout marked as paid.' : action === 'reject' ? 'Payout rejected.' : 'Payout approved.'
      ),
    [runAction]
  );

  const uploadImage = useCallback(
    async (fileOrDataUrl, fileName = 'proof') => {
      try {
        const dataUrl = typeof fileOrDataUrl === 'string' ? fileOrDataUrl : await fileToDataUrl(fileOrDataUrl);
        const data = await apiJson('/api/uploads/image', {
          method: 'POST',
          body: { file: dataUrl, fileName }
        });
        return data.image;
      } catch (err) {
        showToast(err.message || 'Image upload failed.');
        return null;
      }
    },
    [showToast]
  );

  const exportLedger = useCallback(async () => {
    try {
      const response = await fetchApi('/api/admin/ledger/export-csv');
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Could not export the financial ledger.');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `nexuslink-ledger-${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      showToast('Financial ledger export downloaded.');
    } catch (err) {
      showToast(err.message || 'Could not export the financial ledger.');
    }
  }, [showToast]);

  return (
    <DataContext.Provider
      value={{
        ...state,
        campaignModalOpen,
        setCampaignModalOpen,
        refreshAll,
        createCampaign,
        fundCampaign,
        updateCampaign,
        updateCampaignStatus,
        applyToCampaign,
        reviewApplication,
        submitPromotion,
        reviewSubmission,
        submitVerification,
        reviewPromoter,
        requestPayout,
        resolvePayout,
        uploadImage,
        exportLedger
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
