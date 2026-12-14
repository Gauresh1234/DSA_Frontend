const API_BASE = 'https://www.fast2sms.com/dev/otp';
const REQUEST_TIMEOUT_MS = 10_000;

async function callFast2Sms(path, payload) {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) throw new Error('FAST2SMS_API_KEY is not configured.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE}/${path}`, {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('Fast2SMS returned an unreadable response.');
    }

    if (!response.ok || data.return !== true) {
      const message = Array.isArray(data.message) ? data.message.join(' ') : data.message;
      const error = new Error(message || `Fast2SMS request failed (${response.status}).`);
      error.providerStatus = response.status;
      error.providerCode = data.status_code;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function validateMobile(mobile) {
  if (!/^\d{10}$/.test(String(mobile))) {
    throw new Error('Fast2SMS requires a 10-digit Indian mobile number.');
  }
}

async function sendOtp(mobile) {
  validateMobile(mobile);
  const otpId = process.env.FAST2SMS_OTP_ID;
  if (!otpId) throw new Error('FAST2SMS_OTP_ID is not configured.');
  return callFast2Sms('send', { mobile, otp_id: otpId, otp_expiry: 5, otp_length: 6 });
}

async function verifyOtp(mobile, otp) {
  validateMobile(mobile);
  if (!/^\d{6}$/.test(String(otp))) return false;
  try {
    await callFast2Sms('verify', { mobile, otp: String(otp) });
    return true;
  } catch (error) {
    if ([400, 404].includes(error.providerStatus) || [400, 404].includes(Number(error.providerCode))) return false;
    throw error;
  }
}

async function resendOtp(mobile) {
  validateMobile(mobile);
  return callFast2Sms('resend', { mobile });
}

module.exports = { sendOtp, verifyOtp, resendOtp };
