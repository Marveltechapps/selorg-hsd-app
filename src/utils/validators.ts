export const digitsOnly = (v: string) => v.replace(/\D/g, '');

/** 10-digit Indian mobile starting 6–9 — same rule as PickerApp / HHD API. */
export const isValidMobile = (mobile: string) => {
  const d = digitsOnly(mobile).slice(-10);
  return /^[6-9]\d{9}$/.test(d) && !/^0+$/.test(d);
};

/** prototype: /.+@.+\..+/.test(email) */
export const isValidEmail = (email: string) => /.+@.+\..+/.test(email);

export const isOtpComplete = (otp: string) => otp.length >= 4;

export const isValidOtp = (otp: string) => /^\d{4}$/.test(otp);

export const isValidName = (name: string) => {
  const t = name.trim();
  return t.length >= 2 && t.length <= 80;
};

export const isOptionalEmail = (email: string) => {
  const t = email.trim();
  return t.length === 0 || (t.length <= 60 && isValidEmail(t));
};

export const isValidProfileMobile = (mobile: string) => {
  const d = digitsOnly(mobile).slice(-10);
  return /^[6-9]\d{9}$/.test(d);
};

export function validateProfileFields(fields: {
  name: string;
  email: string;
  mobile: string;
  warehouse: string;
  darkstore: string;
  deviceId: string;
}): string | null {
  if (!isValidName(fields.name)) {
    return 'Enter a name between 2 and 80 characters.';
  }
  if (!isOptionalEmail(fields.email)) {
    return 'Enter a valid email address.';
  }
  if (fields.mobile.trim() && !isValidProfileMobile(fields.mobile)) {
    return 'Enter a valid 10-digit mobile number starting with 6–9.';
  }
  if (fields.warehouse.length > 128) {
    return 'Warehouse must be 128 characters or fewer.';
  }
  if (fields.darkstore.length > 128) {
    return 'Darkstore must be 128 characters or fewer.';
  }
  if (fields.deviceId.length > 128) {
    return 'Device ID must be 128 characters or fewer.';
  }
  return null;
}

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
  if (!fields.binId.trim()) {
    return 'Bin is required.';
  }
  if (!PICK_ISSUE_TYPES.some(t => t.value === fields.issueType)) {
    return 'Select a valid issue type.';
  }
  if (fields.notes.length > 500) {
    return 'Notes must be 500 characters or fewer.';
  }
  return null;
}
