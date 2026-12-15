export class BackendNotAvailableError extends Error {
  constructor(feature, missingMethod) {
    const detail = missingMethod ? ` Missing backend method: ${missingMethod}.` : ''
    super(`${feature} is not available in the current backend adapter.${detail}`)
    this.name = 'BackendNotAvailableError'
    this.code = 'BACKEND_NOT_AVAILABLE'
    this.feature = feature
    this.missingMethod = missingMethod || ''
  }
}
