import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type CurrencyCode = 'NGN' | 'USD' | 'GBP' | 'EUR' | 'GHS' | 'KES' | 'ZAR';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  /** Units per 1 NGN */
  rateFromNGN: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira', rateFromNGN: 1 },
  { code: 'USD', symbol: '$', label: 'US Dollar', rateFromNGN: 1 / 1550 },
  { code: 'GBP', symbol: '£', label: 'British Pound', rateFromNGN: 1 / 1960 },
  { code: 'EUR', symbol: '€', label: 'Euro', rateFromNGN: 1 / 1680 },
  { code: 'GHS', symbol: 'GH₵', label: 'Ghanaian Cedi', rateFromNGN: 1 / 102 },
  { code: 'KES', symbol: 'KSh', label: 'Kenyan Shilling', rateFromNGN: 1 / 12 },
  { code: 'ZAR', symbol: 'R', label: 'South African Rand', rateFromNGN: 1 / 86 },
];

const CURRENCY_KEY = 'rhockstar_selected_currency';

interface CurrencyState {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  hydrate: () => Promise<void>;
}

export const useCurrencyStore = create<CurrencyState>((set) => ({
  currency: 'NGN',
  setCurrency: (currency) => {
    set({ currency });
    void AsyncStorage.setItem(CURRENCY_KEY, currency).catch(() => {});
  },
  hydrate: async () => {
    const saved = await AsyncStorage.getItem(CURRENCY_KEY).catch(() => null);
    if (saved && CURRENCIES.some((c) => c.code === saved)) {
      set({ currency: saved as CurrencyCode });
    }
  },
}));

export function formatFromNGN(amountNGN: number, code: CurrencyCode): string {
  const meta = CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
  const converted = amountNGN * meta.rateFromNGN;
  if (code === 'NGN' || code === 'KES') {
    return `${meta.symbol}${Math.round(converted).toLocaleString()}`;
  }
  return `${meta.symbol}${converted.toFixed(2)}`;
}
