let sessionExpiredHandled = false;

export function isSessionExpiredHandled() {
  return sessionExpiredHandled;
}

export function markSessionExpiredHandled() {
  sessionExpiredHandled = true;
}

export function resetSessionExpiredGuard() {
  sessionExpiredHandled = false;
}
