// Builds one provider-aware identity for React, Firestore, and saved-state checks.
export const getEventKey = (event) =>
  `${event?.source || 'unknown'}:${String(event?.id ?? '')}`
