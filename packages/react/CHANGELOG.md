# @gabiliz/forge-react

## 0.2.0

### Minor Changes

- [#24](https://github.com/gabiliz/forge-ui/pull/24) [`9544563`](https://github.com/gabiliz/forge-ui/commit/9544563052ecffa2e2dd2632ffaab77f911c8244) Thanks [@gabiliz](https://github.com/gabiliz)! - New in forms and dates:
  - `Button` has a `loading` prop that ignores clicks and keeps the focus.
  - `Calendar` and the date pickers have a list of years.
  - `DatePicker` and `DateRangePicker` have a Clear button when they are not required. **`onChange` can now receive `null`.**
  - **An empty `Select`, `DatePicker` or `DateRangePicker` with `required` now stops its form from submitting.** Before, the form was sent without a value.
  - `Combobox` and the date pickers have `labels` for the text that was only in English.

- [#24](https://github.com/gabiliz/forge-ui/pull/24) [`9544563`](https://github.com/gabiliz/forge-ui/commit/9544563052ecffa2e2dd2632ffaab77f911c8244) Thanks [@gabiliz](https://github.com/gabiliz)! - Dialog, Popover, Tooltip and Toast now also animate when they close, and can turn around halfway. Closing still takes effect at once: the focus returns and the page is usable while the content fades. With reduced motion they only fade.
  - A Popover and a Tooltip grow from the side of their trigger, also when they flip.
  - While a Tooltip is open, or just after it closes, the ones next to it show without the delay.
  - The Toasts that remain move to their new place instead of jumping.
  - Buttons shrink a little while pressed, the Switch thumb moves, and hover styles no longer stay on after a tap on a touch screen.

### Patch Changes

- [#24](https://github.com/gabiliz/forge-ui/pull/24) [`9544563`](https://github.com/gabiliz/forge-ui/commit/9544563052ecffa2e2dd2632ffaab77f911c8244) Thanks [@gabiliz](https://github.com/gabiliz)! - Fixes in popups and forms:
  - The Dialog trigger gets the focus on click in Safari, so the focus can return to it.
  - A Tooltip stays open while the focus or the pointer remains on its trigger.
  - Toast timers stop while the page is in the background.
  - When the app dismisses the Toast that has the focus, the focus goes back to where it was.
  - A nested Dialog that closes after its trigger was removed leaves the focus in the Dialog around it.
  - A disabled `Combobox`, `DatePicker` or `DateRangePicker` no longer submits its value, like a native field.
  - The popup of the date pickers fits in short windows and scrolls, so its Clear button can be reached.
- Updated dependencies [[`9544563`](https://github.com/gabiliz/forge-ui/commit/9544563052ecffa2e2dd2632ffaab77f911c8244), [`9544563`](https://github.com/gabiliz/forge-ui/commit/9544563052ecffa2e2dd2632ffaab77f911c8244)]:
  - @gabiliz/forge-hooks@0.2.0
  - @gabiliz/forge-tokens@0.3.0

## 0.1.2

### Patch Changes

- [#20](https://github.com/gabiliz/forge-ui/pull/20) [`01e5d9e`](https://github.com/gabiliz/forge-ui/commit/01e5d9efe7449fd7c5d04ba0f54d2b38e1728e39) Thanks [@gabiliz](https://github.com/gabiliz)! - Fix Dialog losing keyboard focus on close. Focus now returns to the element that opened it.

## 0.1.1

### Patch Changes

- Updated dependencies [[`a3319cb`](https://github.com/gabiliz/forge-ui/commit/a3319cbdefd308b5253dd149684c2adad0c0b61f)]:
  - @gabiliz/forge-tokens@0.2.0

## 0.1.0

### Minor Changes

- [#3](https://github.com/gabiliz/forge-ui/pull/3) [`87039ec`](https://github.com/gabiliz/forge-ui/commit/87039ec4ba58ac04b3fc38b47a0cad8cdea90edb) Thanks [@gabiliz](https://github.com/gabiliz)! - First public release: design tokens with light, dark and high-contrast themes, headless hooks, and 19 accessible components: Accordion, Button, Calendar, Checkbox, Combobox, DatePicker, Dialog, DropdownMenu, Pagination, Popover, RadioGroup, Select, Stack, Switch, Table, Tabs, TextField, Toast and Tooltip.

### Patch Changes

- Updated dependencies [[`87039ec`](https://github.com/gabiliz/forge-ui/commit/87039ec4ba58ac04b3fc38b47a0cad8cdea90edb)]:
  - @gabiliz/forge-tokens@0.1.0
  - @gabiliz/forge-hooks@0.1.0
