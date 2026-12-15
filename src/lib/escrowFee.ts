export function getEscrowFeeRate(amount: number): number {
  if (amount <= 6000) return 0.07;
  if (amount <= 15000) return 0.06;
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
