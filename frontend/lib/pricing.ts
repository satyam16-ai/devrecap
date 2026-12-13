// Single source of truth for the price of one HD card download.
// Launch offer: the first LAUNCH_CUSTOMERS paying customers pay LAUNCH_PAISE for every card they buy.
// After that everyone pays LIST_PAISE. The server decides which price applies (lib/payments/offer.ts).
export const LIST_PAISE = 4900;
export const LAUNCH_PAISE = 1000;
export const LAUNCH_CUSTOMERS = 50;

export const rupeeLabel = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN');
export const LIST_LABEL = rupeeLabel(LIST_PAISE);
export const LAUNCH_LABEL = rupeeLabel(LAUNCH_PAISE);

export type Offer = {
    price: number; // what this visitor pays now, in paise
    list: number;
    launch: number;
    total: number; // launch places in all
    left: number; // launch places still open
    yours: boolean; // this account already has a launch place
};
