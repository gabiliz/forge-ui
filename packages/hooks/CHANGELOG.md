# @gabiliz/forge-hooks

## 0.2.0

### Minor Changes

- [#24](https://github.com/gabiliz/forge-ui/pull/24) [`9544563`](https://github.com/gabiliz/forge-ui/commit/9544563052ecffa2e2dd2632ffaab77f911c8244) Thanks [@gabiliz](https://github.com/gabiliz)! - `useFocusTrap` keeps the focus in more cases:
  - Notifications (`data-forge-live`) are in its Tab cycle, after the content.
  - It takes the focus back when the focused element is removed, disabled, or hidden by an attribute such as `hidden`, `style` or `class`.
  - When a nested trap ends and the element that had the focus is gone, the trap around it takes the focus.
  - A radio group counts as one stop, and elements hidden with CSS or in a closed `<details>` are skipped.

## 0.1.0

### Minor Changes

- [#3](https://github.com/gabiliz/forge-ui/pull/3) [`87039ec`](https://github.com/gabiliz/forge-ui/commit/87039ec4ba58ac04b3fc38b47a0cad8cdea90edb) Thanks [@gabiliz](https://github.com/gabiliz)! - First public release: design tokens with light, dark and high-contrast themes, headless hooks, and 19 accessible components: Accordion, Button, Calendar, Checkbox, Combobox, DatePicker, Dialog, DropdownMenu, Pagination, Popover, RadioGroup, Select, Stack, Switch, Table, Tabs, TextField, Toast and Tooltip.
