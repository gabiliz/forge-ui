---
'@gabiliz/forge-hooks': minor
---

`useFocusTrap` keeps the focus in more cases:

- Notifications (`data-forge-live`) are in its Tab cycle, after the content.
- It takes the focus back when the focused element is removed, disabled, or hidden by an attribute such as `hidden`, `style` or `class`.
- When a nested trap ends and the element that had the focus is gone, the trap around it takes the focus.
- A radio group counts as one stop, and elements hidden with CSS or in a closed `<details>` are skipped.
