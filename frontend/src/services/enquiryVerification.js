export function normalizeMobile(value) {
  return String(value || '').replace(/\D/g, '')
}

export function isVerifiedForMobile({ phoneVerified, mobile, verifiedMobile }) {
  const normalized = normalizeMobile(mobile)
  return Boolean(phoneVerified) && /^\d{10}$/.test(normalized) && normalized === normalizeMobile(verifiedMobile)
}

export function resolveStep0NextAction({ phoneVerified, mobile, verifiedMobile, consent }) {
  if (!isVerifiedForMobile({ phoneVerified, mobile, verifiedMobile })) {
    return { action: 'send_otp', nextStep: 1, buttonLabel: 'Send OTP' }
  }
  return {
    action: 'continue',
    nextStep: consent ? 2 : 1,
    buttonLabel: 'Continue',
  }
}

export function resolveStep1State({ phoneVerified, mobile, verifiedMobile, otpSent }) {
  if (isVerifiedForMobile({ phoneVerified, mobile, verifiedMobile })) {
    return {
      mode: 'verified',
      showCodeField: false,
      showResendButton: false,
      buttonLabel: 'Continue',
      notice: 'Mobile number verified.',
    }
  }
  if (otpSent) {
    return {
      mode: 'otp_sent',
      showCodeField: true,
      showResendButton: true,
      buttonLabel: 'Verify code and continue',
      notice: `A six-digit code was sent to ${mobile}. Enter it below to verify this number.`,
    }
  }
  return {
    mode: 'needs_otp',
    showCodeField: false,
    showResendButton: false,
    buttonLabel: 'Send OTP',
    notice: `No verification code has been sent to ${mobile || 'your mobile number'} yet. Request a code to continue.`,
  }
}
