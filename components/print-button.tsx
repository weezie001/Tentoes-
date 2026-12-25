'use client';

export function PrintButton({ label = 'Print packing slip' }: { label?: string }) {
  return <button type="button" className="button dark small no-print" onClick={() => window.print()}>{label}</button>;
}
