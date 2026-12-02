'use client';

import { createContext, useContext, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { currencies, currencyCookie, displayMoney, isCurrencyCode, type CurrencyDisplay } from '@/lib/currency';
import { money } from '@/lib/types';

const Currency = createContext<CurrencyDisplay>({ preference: 'auto', preferred: 'NGN', currency: 'NGN', rate: 1 });

export function StoreCurrency({ display, children }: { display: CurrencyDisplay; children: ReactNode }) {
  return <Currency.Provider value={display}>{children}</Currency.Provider>;
}

export function CurrencyPicker() {
  const { preference, preferred, currency } = useContext(Currency);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function update(value: string) {
    if (value !== 'auto' && !isCurrencyCode(value)) return;
    const age = value === 'auto' ? 0 : 365 * 24 * 60 * 60;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${currencyCookie}=${value}; Max-Age=${age}; Path=/; SameSite=Lax${secure}`;
    startTransition(() => router.refresh());
  }
  const names = new Intl.DisplayNames(['en'], { type: 'currency' });
  return <div className="currency-picker">
    <select aria-label="Display currency" value={preference} disabled={pending} onChange={event => update(event.target.value)}>
      <option value="auto">Auto ({currency})</option>
      {currencies.map(code => <option value={code} key={code}>{code} · {names.of(code)}</option>)}
    </select>
    {currency !== preferred && <span role="status" className="currency-status">{preferred} rate unavailable. Showing NGN.</span>}
  </div>;
}

export function DisplayPrice({ kobo }: { kobo: number }) {
  return <>{displayMoney(kobo, useContext(Currency))}</>;
}

export function NairaCharge({ kobo, rehearsal }: { kobo: number; rehearsal: boolean }) {
  const { currency } = useContext(Currency);
  if (currency === 'NGN') return null;
  return <p className="fine-print">{rehearsal ? 'Test order total in NGN' : 'Paystack charge in NGN'} <strong>{money(kobo)}</strong></p>;
}
