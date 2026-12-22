import { ChoiceField, type ChoiceFieldProps } from '../checkbox/choice-field.js';
import styles from './switch.module.css';

export type SwitchProps = ChoiceFieldProps;

/**
 * Turns a setting on or off right away. WAI-ARIA APG pattern: Switch
 * (https://www.w3.org/WAI/ARIA/apg/patterns/switch/), on a native checkbox. Controlled (`checked` +
 * `onChange`) and uncontrolled (`defaultChecked`).
 */
export function Switch(props: SwitchProps) {
  return <ChoiceField {...props} type="checkbox" role="switch" inputClassName={styles.switch} />;
}
