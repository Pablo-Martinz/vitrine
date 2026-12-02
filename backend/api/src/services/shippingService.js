const roundMoney = value => Math.round((value + Number.EPSILON) * 100) / 100;

export function calculateShipping({ postalCode, weightKg, subtotal }) {
  const freeLimit = Number(process.env.FREE_SHIPPING_THRESHOLD || 299);
  if (subtotal >= freeLimit) return 0;
  const prefix = Number(String(postalCode).replace(/\D/g, '').charAt(0));
  const regionalBase = prefix >= 0 && prefix <= 3 ? 15.9 : prefix <= 6 ? 21.9 : 26.9;
  return roundMoney(regionalBase + Math.max(0, weightKg) * 2.4);
}