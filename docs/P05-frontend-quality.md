# P05 — Frontend quality, accessibility and route splitting

Keep the existing Arabic RTL design and React stack. Avoid an unnecessary library migration.

- Shared latest-request guard prevents old admin list/detail requests overwriting newer state; clear errors separately from empty states, retry and handle the last page after deletion. Admin course detail fetches independent data concurrently and remounts by route ID.
- Student detail now uses the real API, with a link from the students table; removed dummy data and non-functional placeholder buttons. Existing management actions remain on the students list.
- Keyboard focus management for existing form/confirmation/enrollment/credentials overlays; Escape, Tab wrapping and focus restoration. Improved field labels, mobile menu state, student links/progress semantics, and clipboard failure feedback.
- Lazy-loaded private routes, a shared error boundary and stable toast IDs/timer cleanup. No new application dependencies.
- Two new frontend unit cases plus browser scenarios for real student detail, confirmation keyboard behavior, and mobile navigation.
- This is focused improvement, not a formal WCAG audit or visual design replacement. Remaining component decomposition may be done incrementally where feature complexity warrants it.

CI must pass on committed code. No main merge.
