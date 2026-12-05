import './sign-in-illustration.css';

export function SignInIllustration() {
  return (
    <div className="relative min-w-0 overflow-hidden bg-primary">
      <svg
        role="img"
        aria-label="The Open Academy turtle at the academy door"
        viewBox="40 50 525 480"
        className="absolute inset-0 size-full"
      >
        <use className="sign-in-door-light" href="/connector/academy-door.svg#light" />
        <use href="/connector/academy-door.svg#frame" />
        <use className="sign-in-door" href="/connector/academy-door.svg#door" />
        <use className="sign-in-turtle" href="/connector/academy-door.svg#turtle" />
      </svg>
    </div>
  );
}
