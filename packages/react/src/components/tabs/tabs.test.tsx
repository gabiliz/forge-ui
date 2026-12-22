import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../../test/axe.js';
import { Tab, TabList, TabPanel, Tabs } from './tabs.js';

const example = (props: { orientation?: 'vertical'; onValueChange?: (value: string) => void }) => (
  <Tabs defaultValue="my account" {...props}>
    <TabList aria-label="Settings">
      <Tab value="my account">Account</Tab>
      <Tab value="billing" disabled>
        Billing
      </Tab>
      <Tab value="team">Team</Tab>
    </TabList>
    <TabPanel value="my account">Account settings</TabPanel>
    <TabPanel value="billing">Billing settings</TabPanel>
    <TabPanel value="team" keepMounted>
      Team settings
    </TabPanel>
  </Tabs>
);
const selected = () => screen.getByRole('tab', { selected: true });

describe('Tabs', () => {
  it('links the selected tab and its panel', async () => {
    const { container } = render(example({}));
    const panel = screen.getByRole('tabpanel', { name: 'Account' });
    expect(selected()).toHaveAttribute('aria-controls', panel.id);
    expect(panel.id).not.toContain(' ');
    expect(screen.queryByText('Billing settings')).toBeNull();
    expect(screen.getByText('Team settings')).not.toBeVisible();
    await expectNoAxeViolations(container);
  });

  it('is one tab stop, and the arrows select while skipping disabled tabs', async () => {
    const onValueChange = vi.fn();
    render(example({ onValueChange }));
    await userEvent.tab();
    expect(selected()).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(selected()).toHaveTextContent('Team');
    expect(selected()).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(selected()).toHaveTextContent('Account');
    await userEvent.keyboard('{End}');
    expect(onValueChange.mock.calls).toEqual([['team'], ['my account'], ['team']]);
    await userEvent.tab();
    expect(screen.getByRole('tabpanel')).toHaveFocus();
  });

  it('uses the vertical arrows when vertical, and mirrored ones in RTL', async () => {
    const { unmount } = render(example({ orientation: 'vertical' }));
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(selected()).toHaveTextContent('Account');
    await userEvent.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('Team');
    unmount();

    render(<div style={{ direction: 'rtl' }}>{example({})}</div>);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}');
    expect(selected()).toHaveTextContent('Team');
  });
});
