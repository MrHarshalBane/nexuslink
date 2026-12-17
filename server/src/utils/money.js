function toPaise(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) throw new Error('Invalid money amount');
  return Math.round(n * 100);
}

function fromPaise(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

function roundMoney(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  return Number(n.toFixed(2));
}

function formatINR(amount) {
  return `INR ${Number(amount || 0).toFixed(2)}`;
}

function ensurePositiveAmount(amount, label = 'Amount') {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) {
    const err = new Error(`${label} must be greater than zero`);
    err.status = 400;
    throw err;
  }
  return roundMoney(value);
}

function ensureNonNegativeAmount(amount, label = 'Amount') {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0) {
    const err = new Error(`${label} must be zero or greater`);
    err.status = 400;
    throw err;
  }
  return roundMoney(value);
}

module.exports = { toPaise, fromPaise, roundMoney, formatINR, ensurePositiveAmount, ensureNonNegativeAmount };
