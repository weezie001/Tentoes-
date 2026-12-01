import type { CartEntry } from './types';

export class InputError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
export function uuid(input: unknown, label: string) {
  if (typeof input !== 'string' || !uuidPattern.test(input)) throw new InputError(label + ' is invalid.');
  return input.toLowerCase();
}

export function text(input: unknown, label: string, max: number, min = 1) {
  const value = typeof input === 'string' ? input.trim() : '';
  if (value.length < min || value.length > max || value.includes('\0')) throw new InputError(label + ' must be ' + min + ' to ' + max + ' characters.');
  return value;
}

export function email(input: unknown) {
  const value = text(input, 'Email', 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new InputError('Enter a valid email address.');
  return value;
}

export function integer(input: unknown, label: string, min: number, max: number) {
  const value = typeof input === 'number' ? input : typeof input === 'string' && /^\d+$/.test(input.trim()) ? Number(input) : NaN;
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new InputError(label + ' must be between ' + min + ' and ' + max + '.');
  return value;
}

export function entries(input: unknown, allowEmpty = false): CartEntry[] {
  if (!Array.isArray(input) || (!allowEmpty && input.length === 0) || input.length > 20) throw new InputError('Your bag must contain between 1 and 20 items.');
  const seen = new Set<string>();
  return input.map(entry => {
    const variantId = uuid(entry?.variantId, 'Product option');
    if (seen.has(variantId)) throw new InputError('Duplicate bag item.');
    seen.add(variantId);
    return { variantId, quantity: integer(entry?.quantity, 'Quantity', 1, 10) };
  }).sort((a, b) => a.variantId.localeCompare(b.variantId));
}
