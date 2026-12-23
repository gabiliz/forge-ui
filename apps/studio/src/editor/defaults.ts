import { styleOptions, type TokenDocument } from '@gabiliz/forge-shared';
import color from '@gabiliz/forge-tokens/json/core/color.json';
import dimension from '@gabiliz/forge-tokens/json/core/dimension.json';
import shadow from '@gabiliz/forge-tokens/json/core/shadow.json';
import typography from '@gabiliz/forge-tokens/json/core/typography.json';
import dark from '@gabiliz/forge-tokens/json/themes/dark.json';
import highContrast from '@gabiliz/forge-tokens/json/themes/high-contrast.json';
import light from '@gabiliz/forge-tokens/json/themes/light.json';

/** What an app gets from Forge UI without a theme of its own. */
export const DEFAULTS: TokenDocument = {
  'core/color.json': color,
  'core/dimension.json': dimension,
  'core/typography.json': typography,
  'core/shadow.json': shadow,
  'themes/light.json': light,
  'themes/dark.json': dark,
  'themes/high-contrast.json': highContrast,
};

export const STYLE = styleOptions(DEFAULTS);
