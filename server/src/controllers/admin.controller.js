const { User, FinancialLedger } = require('../models');

function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function getLedger(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can view the financial ledger.', 403);
  const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit || '200', 10) || 200));
  const filter = {};
  if (req.query.transaction_type) filter.transaction_type = String(req.query.transaction_type);
  const entries = await FinancialLedger.find(filter).sort({ timestamp: -1 }).limit(limit).lean();
  const users = await User.find({ _id: { $in: entries.map((entry) => entry.account_id).filter(Boolean) } })
    .select('name email')
    .lean();
  const userMap = new Map(users.map((user) => [user._id, user]));

  res.json(
    entries.map((entry) => ({
      ...entry,
      id: entry._id,
      account_email: userMap.get(entry.account_id)?.email || '',
      account_name: userMap.get(entry.account_id)?.name || ''
    }))
  );
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

async function exportLedgerCsv(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can export the financial ledger.', 403);
  const entries = await FinancialLedger.find().sort({ timestamp: -1 }).limit(5000).lean();
  const users = await User.find({ _id: { $in: entries.map((entry) => entry.account_id).filter(Boolean) } })
    .select('name email')
    .lean();
  const userMap = new Map(users.map((user) => [user._id, user]));

  const header = ['Timestamp', 'Type', 'Amount (INR)', 'Direction', 'Account', 'Campaign', 'Notes'];
  const lines = [header.map(csvEscape).join(',')];
  entries.forEach((entry) => {
    lines.push(
      [
        entry.timestamp ? new Date(entry.timestamp).toISOString() : '',
        entry.transaction_type,
        Number(entry.amount || 0).toFixed(2),
        entry.direction || '',
        userMap.get(entry.account_id)?.email || '',
        entry.campaign_id || '',
        entry.notes || ''
      ]
        .map(csvEscape)
        .join(',')
    );
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="nexuslink-ledger-${Date.now()}.csv"`);
  res.send(lines.join('\r\n'));
}

module.exports = { getLedger, exportLedgerCsv };
