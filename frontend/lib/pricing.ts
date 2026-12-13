// Single source of truth for the price of one HD card download.
// PRICE_* is what Razorpay charges. LIST_* is the regular price, shown struck out while an offer runs.
// To end the offer, set PRICE_PAISE back to LIST_PAISE.
export const LIST_PAISE = 2900;
export const PRICE_PAISE = 1000;

export const LIST_INR = LIST_PAISE / 100;
export const PRICE_INR = PRICE_PAISE / 100;
export const LIST_LABEL = `₹${LIST_INR}`;
export const PRICE_LABEL = `₹${PRICE_INR}`;
export const ON_OFFER = PRICE_PAISE < LIST_PAISE;
