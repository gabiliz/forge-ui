import { cssValue, type Token } from '@gabiliz/forge-shared';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** `color.bg.canvas` in a theme file is the "bg.canvas" color to a person. */
export const tokenLabel = (path: string) => path.replace(/^color\./, '');

export const formatValue = ({ type, value }: Pick<Token, 'type' | 'value'>): string => {
  if (value === undefined) return 'None';
  const reference = typeof value === 'string' ? value.match(/^\{color\.(.+)\}$/)?.[1] : undefined;
  return reference ?? cssValue({ type, value });
};
