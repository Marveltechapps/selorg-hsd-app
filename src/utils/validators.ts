export const digitsOnly = (v: string) => v.replace(/\D/g, '');

/** 10-digit Indian mobile starting 6–9 — same rule as PickerApp / HHD API. */
export const isValidMobile = (mobile: string) => {
  const d = digitsOnly(mobile).slice(-10);
  return /^[6-9]\d{9}$/.test(d) && !/^0+$/.test(d);
};

/** Matches HHD auth controller email check loosely; requires @ and domain. */
export const isValidEmail = (email: string) => {
  const t = email.trim().toLowerCase();
  return t.length > 0 && t.length <= 60 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

export const isOtpComplete = (otp: string) => otp.length >= 4;

/** Backend Zod: OTP must be exactly 4 digits. */
export const isValidOtp = (otp: string) => /^\d{4}$/.test(otp);

export const isValidName = (name: string) => {
  const t = name.trim();
  // Reject email-shaped input — name must be a person name, not login email.
  if (/@[^\s@]+\.[^\s@]+/.test(t)) {
    return false;
  }
  return t.length >= 2 && t.length <= 80;
};

export const isOptionalEmail = (email: string) => {
  const t = email.trim();
  return t.length === 0 || isValidEmail(t);
};

export const isValidProfileMobile = (mobile: string) => {
  const d = digitsOnly(mobile).slice(-10);
  return /^[6-9]\d{9}$/.test(d) && !/^0+$/.test(d);
};

/** Max barcode/QR length accepted by HHD scanned-items / scan schemas. */
export const MANUAL_CODE_MAX_LENGTH = 128;

export function validateLoginIdentity(fields: {
  method: 'phone' | 'email';
  mobile: string;
  email: string;
}): {mobile?: string; email?: string; form?: string} | null {
  if (fields.method === 'phone') {
    const d = digitsOnly(fields.mobile);
    if (!d) {
      return {mobile: 'Mobile number is required.'};
    }
    if (d.length < 10) {
      return {mobile: 'Enter a 10-digit mobile number.'};
    }
    if (!isValidMobile(fields.mobile)) {
      return {mobile: 'Enter a valid 10-digit mobile starting with 6–9.'};
    }
    return null;
  }
  const email = fields.email.trim();
  if (!email) {
    return {email: 'Email address is required.'};
  }
  if (!isValidEmail(email)) {
    return {email: 'Enter a valid email address.'};
  }
  return null;
}

/** HSD-editable profile fields. Name / email / mobile belong to the Picker account (read-only). */
export interface EditableProfileFields {
  warehouse: string;
  darkstore: string;
  deviceId: string;
}

export function validateProfileFields(fields: EditableProfileFields): string | null {
  const fieldErrors = validateProfileFieldErrors(fields);
  return fieldErrors.warehouse || fieldErrors.darkstore || fieldErrors.deviceId || null;
}

export function validateProfileFieldErrors(
  fields: EditableProfileFields,
): Partial<Record<keyof EditableProfileFields, string>> {
  const errors: Partial<Record<keyof EditableProfileFields, string>> = {};

  if (fields.warehouse.trim().length > 128) {
    errors.warehouse = 'Warehouse must be 128 characters or fewer.';
  }
  if (fields.darkstore.trim().length > 128) {
    errors.darkstore = 'Darkstore must be 128 characters or fewer.';
  }
  if (fields.deviceId.trim().length > 128) {
    errors.deviceId = 'Device ID must be 128 characters or fewer.';
  }

  return errors;
}

// Scanner engines can append CR/LF/GS terminators or NUL padding to decoded payloads.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

/**
 * Single normalisation step for every scan source (camera decode and manual entry).
 * Case is preserved: backends match item codes case-insensitively, but rack QR
 * rider names are stored exactly as sent.
 */
export function normalizeScanCode(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(CONTROL_CHARS, '')
    .trim();
}

/** Shared client-side guard for scanned and typed codes; backend validation always follows. */
export function validateScanCode(value: string): string | null {
  const t = normalizeScanCode(value);
  if (!t) {
    return 'Code is required.';
  }
  if (t.length > MANUAL_CODE_MAX_LENGTH) {
    return `Code must be ${MANUAL_CODE_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export const validateManualCode = validateScanCode;

export const PICK_ISSUE_TYPES = [
  {value: 'ITEM_DAMAGED', label: 'Item damaged'},
  {value: 'ITEM_MISSING', label: 'Item missing'},
  {value: 'ITEM_EXPIRED', label: 'Item expired'},
  {value: 'WRONG_ITEM', label: 'Wrong item'},
] as const;

export type PickIssueTypeValue = (typeof PICK_ISSUE_TYPES)[number]['value'];

export function validatePickIssue(fields: {
  orderId: string;
  sku: string;
  binId: string;
  issueType: string;
  notes: string;
}): string | null {
  if (!fields.orderId.trim()) {
    return 'Order is required.';
  }
  if (!fields.sku.trim()) {
    return 'SKU is required.';
  }
  if (fields.binId.trim().length > 128) {
    return 'Bin must be 128 characters or fewer.';
  }
  if (!PICK_ISSUE_TYPES.some(t => t.value === fields.issueType)) {
    return 'Select a valid issue type.';
  }
  if (fields.notes.length > 500) {
    return 'Notes must be 500 characters or fewer.';
  }
  return null;
}
