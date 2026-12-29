# Guest flashcards

Public MCP browsing needs no storage. A deck write starts or reuses the browser demo through the same guest resolver, expiry and creation limits as the web app. Keep the HTTP-only demo cookie for subsequent requests and open Google sign-in in that browser. Clients without cookie persistence should use the study connection and choose **Connect as guest** before starting. Neither an IP address nor a tool argument identifies a learner.

A newly issued cookie cannot distinguish a first visit from a client that drops cookies. Warn on creation and in public discovery hints. Only an accepted returning cookie can open or grade a card or add cards to an existing deck. Missing sessions fail without creating another guest or writing a review.

Public tools only open and grade deck cards. Private lessons and standalone reviews stay on the study connection. Anki export requires a signed-in study connection because it can return an entire deck, including locked cards.

## Google sign-in

A first sign-in or successful first-lesson save promotes the guest in place and revokes guest study grants. Reconnect to study as the account. Signing into an existing profile moves only deck progress inside the login transaction. A first-lesson save conflict returns 409 without moving cards or consuming the challenge. Choosing to open the existing profile retries the same challenge with `signin`, which runs the same merge before issuing the session. Expired or missing guest identities transfer nothing.

Match catalog decks by slug and custom decks by normalized title. Keep the account's deck selection and current level. Combine unlocked cards and recompute the catalog count. On the same catalog card ID, keep the account's schedule, FSRS state and mastery and attach both histories to that card. Custom cards have independent IDs and are never deduplicated by prompt. Other cards move intact with their schedules and logs. Links to the guest's private diagnostics are cleared.
