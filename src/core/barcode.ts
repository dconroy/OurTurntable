export type BarcodeKind = "upc_a" | "ean_13" | "ean_8" | "upc_e";

export type NormalizedBarcode = {
  raw: string;
  digits: string;
  gtin14: string;
  upcA: string | null;
  ean13: string | null;
};

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function checkDigit(body: string): number {
  let sum = 0;
  const reversed = body.split("").reverse();
  for (let i = 0; i < reversed.length; i += 1) {
    const n = Number(reversed[i]);
    sum += i % 2 === 0 ? n * 3 : n;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidGtin(digits: string): boolean {
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(digits)) return false;
  const body = digits.slice(0, -1);
  const expected = checkDigit(body);
  return expected === Number(digits.slice(-1));
}

export function expandUpcE(upcE: string): string | null {
  const d = digitsOnly(upcE);
  if (d.length !== 8 && d.length !== 7) return null;
  const body = d.length === 8 ? d.slice(0, 7) : d;
  if (body.length !== 7) return null;
  const ns = body[0];
  const mfr = body.slice(1, 6);
  const last = body[6];
  let upcABody: string;
  if (last === "0" || last === "1" || last === "2") {
    upcABody = `${ns}${mfr.slice(0, 2)}${last}0000${mfr.slice(2)}`;
  } else if (last === "3") {
    upcABody = `${ns}${mfr.slice(0, 3)}00000${mfr.slice(3)}`;
  } else if (last === "4") {
    upcABody = `${ns}${mfr.slice(0, 4)}00000${mfr.slice(4)}`;
  } else {
    upcABody = `${ns}${mfr}0000${last}`;
  }
  const check = checkDigit(upcABody);
  return `${upcABody}${check}`;
}

export function normalizeBarcode(input: string): NormalizedBarcode | null {
  const raw = input.trim();
  let digits = digitsOnly(raw);
  if (digits.length === 7 || digits.length === 8) {
    const expanded = expandUpcE(digits);
    if (expanded && isValidGtin(expanded)) digits = expanded;
  }
  if (!isValidGtin(digits)) return null;

  let upcA: string | null = null;
  let ean13: string | null = null;
  if (digits.length === 12) {
    upcA = digits;
    ean13 = `0${digits}`;
  } else if (digits.length === 13) {
    ean13 = digits;
    if (digits.startsWith("0")) upcA = digits.slice(1);
  } else if (digits.length === 14 && digits.startsWith("00")) {
    upcA = digits.slice(2);
    ean13 = digits.slice(1);
  } else if (digits.length === 14 && digits.startsWith("0")) {
    ean13 = digits.slice(1);
  }

  const gtin14 = digits.padStart(14, "0");
  return { raw, digits, gtin14, upcA, ean13 };
}

export function equivalentBarcodes(a: string, b: string): boolean {
  const left = normalizeBarcode(a);
  const right = normalizeBarcode(b);
  if (!left || !right) return false;
  return left.gtin14 === right.gtin14;
}
