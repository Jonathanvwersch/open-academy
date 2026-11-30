const channel =
  typeof window === 'undefined' || typeof BroadcastChannel === 'undefined'
    ? null
    : new BroadcastChannel('open-academy-learner-changes');

export function notifyLearnerChanged() {
  channel?.postMessage('changed');
}

export function onLearnerChanged(listener: () => void) {
  channel?.addEventListener('message', listener);
  return () => channel?.removeEventListener('message', listener);
}
