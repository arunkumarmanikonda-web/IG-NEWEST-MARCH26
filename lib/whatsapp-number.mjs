export function paymentDestination(channel, value) {
  const digits = String(value ?? '').replace(/[ ()-]/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return '+91' + digits;
  if (/^\+91[6-9]\d{9}$/.test(digits)) return digits;
  if (channel === 'whatsapp' && !digits.startsWith('+91') && /^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  throw new Error(channel === 'sms' ? 'Enter one Indian mobile number.' : 'Enter one mobile number with its country code.');
}
