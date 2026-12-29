# 0010 — Charts: a separate package, our own SVG, and an accessibility model

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The design system needs charts. They bring math and markup that most apps do not use, and they are hard to make accessible: many libraries draw an image that only a mouse can explore. There are three: `LineChart`, `BarChart` and `Sparkline`.

## Decision

### A separate package

- `@gabiliz/forge-charts` depends on the tokens and the hooks, and not on `@gabiliz/forge-react`. An app that does not install it does not pay for it, and an app can use it alone.
- **It is private for now.** npm trusted publishing only works for a package that already exists, so a new public package would break the next release. Everything else is ready: exports, types, `check:package` and size limits.
- **Its stylesheet does not include the tokens.** `@gabiliz/forge-react/styles.css` already has them, and a second copy, loaded later, would undo the overrides of a custom theme.

### Our own SVG, with `d3-scale`

- `d3-scale` picks round ticks for numbers and dates, which is the part that is easy to get wrong. React draws the rest. `d3-shape` is not needed: a straight line with gaps is a few lines of code.
- **Positions are fractions of the plot, not pixels.** The browser places marks with percentages, and the labels of the y axis set the width of its column. So the server sends the final layout for every width, and nothing moves when JavaScript arrives. The measured width only decides how many ticks and markers fit.
- **One list of rows for all series.** Each series reads its value from the row, as the columns of `Table` do. The table, the tooltip and the arrow keys then all work on the same grid. Series measured at different moments have to be merged into rows first.
- **Dates use UTC unless `timeZone` says otherwise.** `new Date('2027-01-31')` is midnight in UTC, and would show as January 30 in the Americas. It also makes the server and the browser agree.

### Accessibility model

There is no WAI-ARIA APG pattern for charts. We looked at how others do it: Highcharts and MUI X move the focus through the points and give each one a text, and Chartability asks for keyboard access and a table.

- **The plot is a small `role="application"`, named by the caption.** Without it, NVDA and JAWS keep the arrow keys for reading the page. Only the plot is inside. The caption, summary, legend and table are normal content.
- **The focus really moves.** Each step focuses an element with `role="img"` and a text such as "Feb 1, 2026, Online, $45,800, 2 of 12". Moving the focus is what screen readers announce most reliably. `aria-activedescendant` has long had problems in Safari with VoiceOver, and a live region can be cut off or repeated. The ARIA roles for graphics (`graphics-symbol` and others) have uneven support.
- **Two elements take turns with the focus**, whatever the number of points, so 1,000 points do not add 1,000 elements.
- **One tab stop.** Left and right move along the x axis, in the direction of the arrow. Up and down change the series, in the order of the legend. Home and End go to the ends, and Page Up and Page Down move by a tenth. Missing values are part of the grid and are announced, because a gap is information.
- **Escape hides the tooltip and keeps the focus**, with its ring around the point. It does not reach a Dialog around the chart, unless the app keeps the tooltip open: then the key is not for the chart.
- **The tooltip touches the edge of the plot, above or below, at the x of the point.** It never covers the data, and a pointer that moves straight to it stays on the same x, which WCAG 1.4.13 needs. A tooltip next to the pointer would run away from it, or block the points under it. On touch screens it stays after the finger lifts, until a tap elsewhere.
- **The tooltip is hidden from screen readers.** The focused point and the table have the same values, and hearing them twice would be slow.
- **The data table is behind a button that everyone sees.** Swiping on a phone with a screen reader does not use arrow keys, so there the table is the way to read every value.
- **The title of the y axis describes the plot and the table**, because it often has the unit. It is not in the text of each point, where it would repeat on every step.
- **The announced text, the tooltip and the table of a stack include the total.** The height of the stack shows it to everyone who sees the chart. It is the sum of the values, so negative ones count against it.
- **In a stack, up means up.** The first series is at the bottom, so the up arrow goes to the next one, and the tooltip lists the series from top to bottom.
- **Zero is not the same as missing.** A zero says "0" and draws a thin line on the axis, and a missing value says "No data" and draws nothing. In a stack a zero has no place of its own, so only the text says it.
- **The active bar has an outline in the text color, and the focus has a second one around it.** Neither depends on the color of the series. In forced colors the bars have the text color, so the outline uses the color of a selection.
- **`Sparkline` is an image with a text**: first, last, lowest and highest value. It has no tab stop, because ten of them in a table would be ten stops without anything to do. The whole text is in the name, because screen readers often skip the description of an image.
- **In right-to-left pages the x axis starts on the right**, as the text does. The page has to use the `dir` attribute, because CSS mirrors the lines with `:dir()`.

### Colors

- **Six colors, `color.series.1` to `color.series.6`, for the three themes.** They point to a palette of their own, `color.data`, so a new brand color does not change them. `vars` has the six and not the palette behind them.
- **Any two can be told apart**, not only neighbors, because lines cross. A test simulates protanopia, deuteranopia and tritanopia at full severity (Machado, Oliveira and Fernandes, 2009) and measures the distance in OKLab, times 100: at least 8 for every pair and 12 for neighbors, and 15 without a deficiency. A difference of about 2 is just visible. The values came from a search over lightness and chroma inside a range for each hue, and the test keeps them valid.
- **At least 3:1 against `bg.canvas` and `bg.surface`** (WCAG 1.4.11), in the same test.
- **Color is never the only difference.** Each color has a marker shape. In forced colors, where the system replaces the colors, each also has its own dash.
- **After six, the colors repeat** with dashed lines and hollow markers, and a warning in development suggests grouping. A chart with that many lines is hard to read in any color.
- **They stay out of the Token Studio**, like motion (ADR 0009). They are in `core/data-color.json` and `themes/series/`, which are not in `TOKEN_FILES`, so saved sets stay valid. The Studio could not check them yet either: its rules look at one pair of colors at a time.

### Bars

- **Vertical bars over categories, side by side or stacked.** The y axis always has zero, also with `yMin` and `yMax`, because the length of a bar is its value. Dates and numbers become categories with the same distance between them, with a warning in development.
- **Positive and negative values of a stack grow apart from zero**, so that none hides another.
- **Each color has a pattern**, always visible and not only in forced colors. A marker, as in the line chart, does not fit in a small segment of a stack, and a pattern works at any height. The patterns are thin lines and dots in the color of the canvas, and never horizontal lines, which would look like the grid. In forced colors they are all that is left, and they are enough.
- **Two pixels separate the bars of a category and the segments of a stack.** The gap is on the side of zero, so the other end is exactly at the value.
- **After six series, the pattern is inverted and the bar has an outline**, like the hollow markers.
- **Bars are at most 40 pixels wide, and get thinner when there is no room.** The labels of the axis thin out first. The gap shrinks with the bar, down to a quarter of its place. In bars of less than about 8 pixels the pattern is hard to see. The order in the category, the tooltip, the keyboard and the table still tell the series apart. There is no horizontal scroll.
- **The band behind the active category is `bg.surface` with a border.** All series colors have 3:1 against that background, and four of them do not against `bg.subtle`. The border is there because the surface is close to the canvas, and the same in high contrast.
- **When not even two names fit on the axis, each one is cut to its part of it**, also in a line chart. The tooltip and the table have the whole name.

## Alternatives considered

- **Charts in `@gabiliz/forge-react`.** One package less, but every app would download the dependency.
- **Recharts, Visx, Chart.js or Highcharts.** Faster to start. They bring their own styles, tooltip and accessibility, or none, and the keyboard and table would still be ours to write. Chart.js draws on a canvas, which has no elements to focus, and Highcharts needs a license for commercial use.
- **An `<img>` role with a long description.** Simple and reliable, but nobody can explore the values with it.
- **A focusable element for each point.** With 1,000 points it is slow, and so is getting past them in a screen reader.
- **A curve between points.** It shows values that were never measured.
- **Series colors in the theme files.** The Studio would show them, but every saved set would be refused as outdated.

## Consequences

- `d3-scale` is about half of the size of a line or bar chart, because it also brings color and date formatting code that we do not use. `Sparkline` does not need it.
- We own the drawing code, and each new kind of chart is work. A chart with axes only brings its scale rules, its marks and where the pointer and the focus go (`ChartKind`). The rest is shared.
- `useLocale` is copied from `@gabiliz/forge-react`, which does not export it.
- `role="application"` turns off the reading commands of the screen reader inside the plot. That is why nothing else may go in there.
- The automated tests cover roles, names, focus and colors. They do not replace listening to the chart in NVDA, JAWS and VoiceOver, which is still to be done.
- When someone changes the canvas or surface color in the Studio, the contrast with the series colors is checked in CI, and not in the Studio.
