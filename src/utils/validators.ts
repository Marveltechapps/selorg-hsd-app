export const digitsOnly = (v: string) => v.replace(/\D/g, '');

/** prototype: mobile.replace(/\D/g,'').length >= 10 */
export const isValidMobile = (mobile: string) => digitsOnly(mobile).length >= 10;

/** prototype: /.+@.+\..+/.test(email) */
export const isValidEmail = (email: string) => /.+@.+\..+/.test(email);

export const isOtpComplete = (otp: string) => otp.length >= 4;
