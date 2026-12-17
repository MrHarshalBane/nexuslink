export const ROLES = {
  BRAND: 'BRAND',
  PROMOTER: 'PROMOTER',
  ADMIN: 'ADMIN',
  GUEST: 'guest'
};

export function normalizeRole(role) {
  if (!role) return ROLES.GUEST;
  const value = String(role).trim().toUpperCase();
  if (value === 'GUEST') return ROLES.GUEST;
  // The frozen landing view still opens signup with its historical "client" value.
  if (value === 'CLIENT') return ROLES.BRAND;
  return ROLES[value] || ROLES.GUEST;
}

export function isAdmin(role) {
  return normalizeRole(role) === ROLES.ADMIN;
}

export function isBrand(role) {
  return normalizeRole(role) === ROLES.BRAND;
}

export function isPromoter(role) {
  return normalizeRole(role) === ROLES.PROMOTER;
}

export function roleLabel(role) {
  switch (normalizeRole(role)) {
    case ROLES.BRAND:
      return 'Brand';
    case ROLES.PROMOTER:
      return 'Promoter';
    case ROLES.ADMIN:
      return 'Admin';
    default:
      return 'Guest';
  }
}
