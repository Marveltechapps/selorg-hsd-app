export const formatOtpDest = (
  method: 'phone' | 'email',
  mobile: string,
  email: string,
): string => {
  if (method === 'phone') {
    return `+91 ${mobile || '·····'}`;
  }
  return email || 'your email';
};

export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

export const maskMobile = (mobile: string) => {
  const d = mobile.replace(/\D/g, '');
  if (d.length < 4) {
    return mobile;
  }
  return `••••• ${d.slice(-5)}`;
};
