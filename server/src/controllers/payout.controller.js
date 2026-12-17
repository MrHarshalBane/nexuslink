const { PayoutRequest, User } = require('../models');
const { computePromoterEarnings } = require('../services/earnings.service');
const { recordEntry } = require('../services/ledger.service');
const { logAudit } = require('../services/audit.service');
const { ensurePositiveAmount, roundMoney } = require('../utils/money');

const UPI_PATTERN = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/;

function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function requestPayout(req, res) {
  if (req.user.role !== 'PROMOTER') throw httpError('Only promoters can request payouts.', 403);

  const amount = ensurePositiveAmount(req.body?.amount, 'Payout amount');
  const user = await User.findById(req.user.id);
  if (!user) throw httpError('Promoter account not found.', 404);

  const upiId = String(req.body?.upi_id || user.upi_id || '').trim();
  if (!upiId) throw httpError('Add your UPI ID before requesting a payout.');
  if (!UPI_PATTERN.test(upiId)) throw httpError('Enter a valid UPI ID (example: name@bank).');

  if (user.upi_id !== upiId) {
    user.upi_id = upiId;
    await user.save();
  }

  const earnings = await computePromoterEarnings(req.user.id);
  if (amount > earnings.availableBalance) {
    throw httpError(`You can request up to INR ${earnings.availableBalance.toFixed(2)} right now.`);
  }

  const payout = await PayoutRequest.create({
    user_id: req.user.id,
    amount,
    upi_id: upiId,
    status: 'REQUESTED'
  });

  // Guard against two concurrent requests consuming the same balance. If the
  // pending total now exceeds approved earnings, roll this request back.
  const after = await computePromoterEarnings(req.user.id);
  if (after.pendingPayouts > after.approvedEarnings + 0.001) {
    await PayoutRequest.deleteOne({ _id: payout._id });
    throw httpError('Your available balance changed while submitting. Please review your balance and try again.', 409);
  }

  await recordEntry({
    type: 'PAYOUT_REQUESTED',
    accountId: req.user.id,
    payoutId: payout._id,
    amount,
    direction: 'RESERVE',
    notes: `Payout requested to UPI ${upiId}`,
    createdBy: req.user.id
  });

  await logAudit({
    actor: req.user,
    action: 'PAYOUT_REQUESTED',
    entityType: 'PayoutRequest',
    entityId: payout._id,
    metadata: { amount, upi_id: upiId },
    req
  });

  res.status(201).json({ payout, earnings: after });
}

async function listMyPayouts(req, res) {
  const [payouts, earnings] = await Promise.all([
    PayoutRequest.find({ user_id: req.user.id }).sort({ created_at: -1 }).lean(),
    computePromoterEarnings(req.user.id)
  ]);

  res.json({ payouts, earnings });
}

async function listAllPayouts(req, res) {
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status).toUpperCase();

  const payouts = await PayoutRequest.find(filter).sort({ created_at: -1 }).lean();
  const users = await User.find({ _id: { $in: payouts.map((payout) => payout.user_id) } })
    .select('name email upi_id phone')
    .lean();
  const userMap = new Map(users.map((user) => [user._id, user]));

  res.json({
    payouts: payouts.map((payout) => ({
      ...payout,
      promoter: userMap.get(payout.user_id) || null
    }))
  });
}

async function resolvePayout(req, res) {
  if (req.user.role !== 'ADMIN') throw httpError('Only NexusLink admins can resolve payouts.', 403);

  const action = String(req.body?.action || '').toLowerCase();
  if (!['approve', 'pay', 'reject'].includes(action)) {
    throw httpError('Invalid payout action.');
  }

  const payout = await PayoutRequest.findById(req.params.id);
  if (!payout) throw httpError('Payout request not found.', 404);

  const note = String(req.body?.admin_note || req.body?.note || '').slice(0, 1000);
  const reference = String(req.body?.transaction_reference || req.body?.reference || '').trim();

  if (action === 'approve') {
    if (payout.status !== 'REQUESTED') throw httpError('Only requested payouts can be approved.');
    payout.status = 'APPROVED';
    payout.reviewed_by = req.user.id;
    payout.reviewed_at = new Date();
    payout.admin_note = note;
    await payout.save();

    await logAudit({
      actor: req.user,
      action: 'PAYOUT_APPROVED',
      entityType: 'PayoutRequest',
      entityId: payout._id,
      metadata: { amount: payout.amount, note },
      req
    });
    return res.json({ payout });
  }

  if (action === 'pay') {
    if (!['REQUESTED', 'APPROVED'].includes(payout.status)) {
      throw httpError('This payout has already been resolved.');
    }
    if (!reference) throw httpError('Enter the UPI transaction reference before marking a payout as paid.');

    payout.status = 'PAID';
    payout.paid_by = req.user.id;
    payout.paid_at = new Date();
    payout.reviewed_by = payout.reviewed_by || req.user.id;
    payout.reviewed_at = payout.reviewed_at || new Date();
    payout.transaction_reference = reference;
    payout.admin_note = note;
    await payout.save();

    await recordEntry({
      type: 'PAYOUT_PAID',
      accountId: payout.user_id,
      payoutId: payout._id,
      amount: payout.amount,
      direction: 'DEBIT',
      notes: `UPI payout completed. Reference: ${reference}`,
      createdBy: req.user.id,
      metadata: { upi_id: payout.upi_id, reference }
    });

    await logAudit({
      actor: req.user,
      action: 'PAYOUT_PAID',
      entityType: 'PayoutRequest',
      entityId: payout._id,
      metadata: { amount: payout.amount, reference, upi_id: payout.upi_id },
      req
    });
    return res.json({ payout });
  }

  if (payout.status === 'PAID') throw httpError('A paid payout cannot be rejected.');
  if (payout.status === 'REJECTED') throw httpError('This payout has already been rejected.');

  payout.status = 'REJECTED';
  payout.reviewed_by = req.user.id;
  payout.reviewed_at = new Date();
  payout.admin_note = note;
  await payout.save();

  await recordEntry({
    type: 'PAYOUT_REJECTED',
    accountId: payout.user_id,
    payoutId: payout._id,
    amount: payout.amount,
    direction: 'RELEASE',
    notes: `Payout rejected.${note ? ` Note: ${note}` : ''}`,
    createdBy: req.user.id
  });

  await logAudit({
    actor: req.user,
    action: 'PAYOUT_REJECTED',
    entityType: 'PayoutRequest',
    entityId: payout._id,
    metadata: { amount: payout.amount, note },
    req
  });

  return res.json({ payout });
}

module.exports = { requestPayout, listMyPayouts, listAllPayouts, resolvePayout };
