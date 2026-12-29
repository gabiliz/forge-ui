---
'@gabiliz/forge-hooks': minor
---

`useFocusTrap` now includes notifications (`data-forge-live`) in its Tab cycle, after the content, and takes the focus back when the focused element is removed, hidden or disabled. A radio group counts as one stop, and elements hidden with CSS or in a closed `<details>` are skipped.
