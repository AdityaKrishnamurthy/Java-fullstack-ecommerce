// Small registry so signing out can clear every user-scoped store without
// creating circular imports between authStore, cartStore and wishlistStore.
const resetHandlers = new Set();

export function onSessionReset(handler) {
  resetHandlers.add(handler);
  return () => resetHandlers.delete(handler);
}

export function resetSessionState() {
  resetHandlers.forEach((handler) => {
    try {
      handler();
    } catch {
      // A failing reset handler must not prevent the rest from clearing.
    }
  });
}
