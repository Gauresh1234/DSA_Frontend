/* Has the customer changed anything since the form opened? */
export function hasChangedAnswers(form, start) {
  return Object.keys(start).some(key => String(form[key]) !== String(start[key]))
}
