# AskBack

AskBack is a Socratic tutor for wrong answers. It asks one checkpoint question at a time and records where a student got stuck instead of revealing the answer immediately.

## Run it

Open `index.html` directly in a browser with `file://`, or serve this directory from any static web server. There is no build step, package install, CDN, or external API requirement.

## How it works

Choose one of the three hand-written demo questions and submit an attempt. The local rule engine checks answer points and, when the first attempt is incomplete, opens a three-level hint ladder. Each level requires a keyword-group checkpoint before the next level unlocks. A second failed check at the same level advances the ladder so the session cannot trap the student forever. The final assembly checks every answer point. Completed sessions and worked-answer reviews become records in the browser's local mistake book, with rounds, hints, elapsed time, status, and a stuck-point tag.

## Engine modes

The default mode is the local rule engine and needs no API key. The Settings panel can optionally send tutor question text to an OpenAI-compatible endpoint for Socratic rephrasing. The local checkpoints remain authoritative. Endpoint, model, and key are optional, and the key is stored only in this browser's `localStorage`. If the optional request fails, the local question remains in place.

## ForgeHacks build note

All app code in this repository was written during ForgeHacks Dec 20–27 2026. The demo questions and hint ladders were prepared before the event from an existing study app's hand-written demo bank.

## Limitations

The app uses a small, fixed demo bank and keyword matching rather than semantic grading. Records live only in the current browser's `localStorage`, so they do not sync across devices or browsers. Optional rephrasing depends on the configured endpoint's CORS and response format. The demo questions are hand-written examples, not real exam questions.
