export function guestAuthoringMessage(origin?: string) {
  const signUpUrl = origin ? new URL('/login', origin).href : '/login';
  return [
    'Sign in or create an account to edit courses.',
    `Open ${signUpUrl} and sign in with Google. A first sign-in creates an account.`,
    origin ? 'Then reconnect this app so the connection uses your account.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function guestPublishMessage(origin?: string) {
  const signUpUrl = origin ? new URL('/login', origin).href : '/login';
  return [
    'Your course draft is saved.',
    'Sign in or create an account to publish it.',
    `Open ${signUpUrl} and sign in with Google.`,
    'A first sign-in keeps this guest profile, including saved drafts.',
    origin ? 'Then reconnect this app so the connection uses your account.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}
