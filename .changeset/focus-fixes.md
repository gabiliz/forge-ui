---
'@gabiliz/forge-react': patch
---

Fixes in popups and forms:

- The Dialog trigger gets the focus on click in Safari, so the focus can return to it.
- A Tooltip stays open while the focus or the pointer remains on its trigger.
- Toast timers stop while the page is in the background.
- When the app dismisses the Toast that has the focus, the focus goes back to where it was.
- A nested Dialog that closes after its trigger was removed leaves the focus in the Dialog around it.
- A disabled `Combobox`, `DatePicker` or `DateRangePicker` no longer submits its value, like a native field.
- The popup of the date pickers fits in short windows and scrolls, so its Clear button can be reached.
