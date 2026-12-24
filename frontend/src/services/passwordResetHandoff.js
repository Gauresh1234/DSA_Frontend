/*
 * Carries a signed-in customer from "Change password" on the profile page to the
 * code step of the reset page. Held in memory only: not in the URL or storage,
 * and read once, so a later visit to the reset page starts from the beginning.
 */
let pending = null

export async function startSignedInPasswordReset({ email, requestReset, router }) {
  const response = await requestReset({ email })
  if (response?.success === false) return response

  pending = { email, message: response?.message }
  await router.push({ name: 'ForgotPassword' })
  return response
}

export function takePasswordResetHandoff() {
  const handoff = pending
  pending = null
  return handoff
}
