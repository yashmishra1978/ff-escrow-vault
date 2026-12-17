export function getEscrowFeeRate(amount: number): number {
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
  if (safe < 10000) return 0.07;
  if (safe <= 30000) return 0.06;
  return 0.05;
}

export function calculateEscrowAmounts(amount: number) {
  const safeAmount = Math.max(0, Number(amount) || 0);
  const rate = getEscrowFeeRate(safeAmount);
  const buyerFee = Math.round(safeAmount * rate);
  const sellerFee = Math.round(safeAmount * rate);
  const buyerTotal = safeAmount + buyerFee;
  const sellerPayout = safeAmount - sellerFee;
  const adminCommission = buyerTotal - sellerPayout;

  return {
    rate,
    ratePercent: Math.round(rate * 100),
    buyerFee,
    sellerFee,
    buyerTotal,
    sellerPayout,
    adminCommission,
  };
}
