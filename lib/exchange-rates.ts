import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { cookies } from 'next/headers';
import { currencies, currencyCookie, currencyForCountry, isCurrencyCode, type CurrencyCode, type CurrencyDisplay } from './currency';

type Rates = Partial<Record<CurrencyCode, number>>;
const quotes = currencies.filter(code => code !== 'NGN').join(',');
const ratesUrl = 'https://api.frankfurter.dev/v2/rates?base=NGN&quotes=' + quotes;
const day = 24 * 60 * 60 * 1000;
let cache: { until: number; rates: Rates } | undefined;

async function exchangeRates(): Promise<Rates> {
  const now = Date.now();
  if (cache && now < cache.until) return cache.rates;
  try {
    const options = { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 3600, '400-599': 0 } }, signal: AbortSignal.timeout(2300), cache: 'no-store' } satisfies RequestInit & { cf: unknown };
    const response = await fetch(ratesUrl, options);
    if (!response.ok) throw new Error('Exchange rates are unavailable');
    const rows: unknown = await response.json();
    const rates: Rates = {};
    if (Array.isArray(rows)) for (const row of rows as unknown[]) {
      if (!row || typeof row !== 'object') continue;
      const { base, quote, rate, date } = row as Record<string, unknown>;
      if (base !== 'NGN' || !isCurrencyCode(quote) || quote === 'NGN') continue;
      const timestamp = typeof date === 'string' ? Date.parse(date) : NaN;
      if (timestamp >= now - 7 * day && timestamp <= now + day && typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
        rates[quote] = rate;
      }
    }
    cache = { rates, until: now + (Object.keys(rates).length ? 15 * 60_000 : 60_000) };
    return rates;
  } catch {
    cache = { rates: {}, until: now + 60_000 };
    return cache.rates;
  }
}

function edgeCountry(): string | undefined {
  try {
    const { cf } = getCloudflareContext();
    return typeof cf?.country === 'string' ? cf.country : undefined;
  } catch {
    return undefined;
  }
}

export async function storefrontCurrency(): Promise<CurrencyDisplay> {
  const saved = (await cookies()).get(currencyCookie)?.value;
  const preference = isCurrencyCode(saved) ? saved : 'auto';
  const preferred = preference === 'auto' ? currencyForCountry(edgeCountry()) : preference;
  if (preferred === 'NGN') return { preference, preferred, currency: 'NGN', rate: 1 };
  const rate = (await exchangeRates())[preferred];
  return { preference, preferred, currency: rate === undefined ? 'NGN' : preferred, rate: rate ?? 1 };
}
