const channel =
  typeof window === 'undefined' || typeof BroadcastChannel === 'undefined'
    ? null
    : new BroadcastChannel('open-academy-learner-changes');

export type LearnerChange = 'changed' | 'account';

export function notifyLearnerChanged(change: LearnerChange) {
  channel?.postMessage(change);
}

export function onLearnerChanged(listener: (change: LearnerChange) => void) {
  const receive = (event: MessageEvent<LearnerChange>) => listener(event.data);
  channel?.addEventListener('message', receive);
  return () => channel?.removeEventListener('message', receive);
}
