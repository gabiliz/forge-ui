---
'@gabiliz/forge-react': minor
---

New in forms and dates:

- `Button` has a `loading` prop that ignores clicks and keeps the focus.
- `Calendar` and the date pickers have a list of years.
- `DatePicker` and `DateRangePicker` have a Clear button when they are not required. **`onChange` can now receive `null`.**
- **An empty `Select`, `DatePicker` or `DateRangePicker` with `required` now stops its form from submitting.** Before, the form was sent without a value.
- `Combobox` and the date pickers have `labels` for the text that was only in English.
