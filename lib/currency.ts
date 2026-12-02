import { money } from './types';

export const currencies = ['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'GHS', 'KES', 'ZAR'] as const;
export type CurrencyCode = (typeof currencies)[number];
export type CurrencyPreference = CurrencyCode | 'auto';
export type CurrencyDisplay = { preferred: CurrencyCode; currency: CurrencyCode; rate: number; preference: CurrencyPreference };
export const currencyCookie = 'tentoes_currency';

const localCurrencies: Readonly<Record<string, CurrencyCode>> = {
  NG: 'NGN', US: 'USD', GB: 'GBP', CA: 'CAD', GH: 'GHS', KE: 'KES', ZA: 'ZAR'
};
const euroCountries = new Set([
  'AD', 'AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU',
  'LV', 'MC', 'ME', 'MT', 'NL', 'PT', 'SI', 'SK', 'SM', 'VA', 'XK'
]);

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && currencies.some(code => code === value);
}

export function currencyForCountry(country: string | undefined): CurrencyCode {
  if (!country || !/^[A-Z]{2}$/.test(country)) return 'NGN';
  return euroCountries.has(country) ? 'EUR' : localCurrencies[country] ?? 'NGN';
}

const formatter = Object.fromEntries(currencies.map(currency => [currency, new Intl.NumberFormat('en', {
  style: 'currency', currency, currencyDisplay: 'code'
})])) as Record<CurrencyCode, Intl.NumberFormat>;

export function displayMoney(kobo: number, { currency, rate }: Pick<CurrencyDisplay, 'currency' | 'rate'>) {
  if (currency === 'NGN') return money(kobo);
  const converted = kobo / 100 * rate;
  return converted > 0 && converted < .005
    ? '< ' + formatter[currency].format(.01)
    : '≈ ' + formatter[currency].format(converted);
}
