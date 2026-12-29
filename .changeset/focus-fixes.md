---
'@gabiliz/forge-react': patch
---

Fix the focus and the timing of popups:

- The Dialog trigger gets the focus on click in Safari, so the focus can return to it.
- A Tooltip stays open while the focus or the pointer remains on its trigger.
- Toast timers stop while the page is in the background.
