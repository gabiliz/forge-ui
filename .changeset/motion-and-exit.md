---
'@gabiliz/forge-react': minor
---

Dialog, Popover, Tooltip and Toast now also animate when they close, and can turn around halfway. Closing still takes effect at once: the focus returns and the page is usable while the content fades. With reduced motion they only fade.

- A Popover and a Tooltip grow from the side of their trigger, also when they flip.
- While a Tooltip is open, or just after it closes, the ones next to it show without the delay.
- The Toasts that remain move to their new place instead of jumping.
- Buttons shrink a little while pressed, the Switch thumb moves, and hover styles no longer stay on after a tap on a touch screen.
