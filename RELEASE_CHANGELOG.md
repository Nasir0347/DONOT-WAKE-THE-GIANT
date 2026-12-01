# Local Full Launch candidate

- SDK-connected games read established progress from CrazyGames and write gameplay changes to that store. A meaningful legacy browser-local save is imported when the SDK key is absent. An unreadable SDK record remains untouched.
- Browser tab visibility still pauses local simulation and audio. The CrazyGames gameplay lifecycle now follows actual game screens instead of re-emitting events for tab switches.
- Candidate preserves the campaign, modes, controls, asset designs and save schema. The capture-only Giant Rush footage path runs on the media page.
- Deployment activity for this audit was local. No portal submission, release or public social post occurred.
