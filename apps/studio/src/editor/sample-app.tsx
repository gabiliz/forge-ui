import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Stack,
  Table,
  type TableColumn,
  Text,
  TextField,
} from '@gabiliz/forge-react';
import type { AnchorHTMLAttributes } from 'react';

interface Order {
  id: string;
  customer: string;
  status: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  total: string;
}

const ORDERS: Order[] = [
  { id: '1042', customer: 'Ada Lovelace', status: 'Delivered', tone: 'success', total: '$84' },
  { id: '1041', customer: 'Alan Turing', status: 'On hold', tone: 'warning', total: '$126' },
  { id: '1040', customer: 'Grace Hopper', status: 'Refused', tone: 'danger', total: '$32' },
  { id: '1039', customer: 'Katherine Johnson', status: 'Draft', tone: 'neutral', total: '$57' },
];

const COLUMNS: TableColumn<Order>[] = [
  { key: 'customer', header: 'Customer', cell: ({ customer }) => customer, rowHeader: true },
  { key: 'id', header: 'Order', cell: ({ id }) => <code>{id}</code> },
  {
    key: 'status',
    header: 'Status',
    cell: ({ status, tone }) => <Badge tone={tone}>{status}</Badge>,
  },
  { key: 'total', header: 'Total', cell: ({ total }) => total, align: 'end' },
];

const DeadLink = (props: AnchorHTMLAttributes<HTMLAnchorElement>) => (
  // biome-ignore lint/a11y/useValidAnchor: it has to look and work like a link, without leaving the Studio.
  <a {...props} href="#sample" onClick={(event) => event.preventDefault()} />
);

/**
 * A small made-up app with the published components. It works, so people can try hover, focus and
 * typing, but its links and forms go nowhere.
 */
export function SampleApp() {
  return (
    <div className="app">
      <div className="app-bar">
        <Text weight="bold" size="lg">
          Corner Bakery
        </Text>
        <nav aria-label="Sample app" className="app-nav">
          <DeadLink aria-current="true">Orders</DeadLink>
          <DeadLink>Products</DeadLink>
          <DeadLink>Customers</DeadLink>
        </nav>
      </div>
      <div className="app-body">
        <div className="app-head">
          <Stack gap={1}>
            <Text as="h3" size="2xl" weight="bold">
              Orders
            </Text>
            <Text as="p" tone="muted">
              Four orders came in today. <DeadLink>See last week</DeadLink>
            </Text>
          </Stack>
          <Stack direction="row" gap={2} wrap>
            <Button variant="outline">Export</Button>
            <Button>New order</Button>
          </Stack>
        </div>
        <Alert tone="success" title="Order 1042 was delivered">
          We sent the receipt to Ada.
        </Alert>
        <div className="app-columns">
          <Stack gap={4}>
            <Table
              caption="Recent orders"
              captionHidden
              columns={COLUMNS}
              rows={ORDERS}
              getRowId={({ id }) => id}
            />
            <Card variant="elevated">
              <Stack gap={2} align="start">
                <Text as="h4" size="lg" weight="semibold">
                  Weekend special
                </Text>
                <Text as="p" tone="muted">
                  Sourdough and jam sold twice as much as last week.
                </Text>
                <Button variant="ghost" size="sm">
                  Plan the next one
                </Button>
              </Stack>
            </Card>
            <Alert tone="warning" title="Flour is running low">
              Enough for two more days.
            </Alert>
          </Stack>
          <Card>
            <form noValidate onSubmit={(event) => event.preventDefault()}>
              <Stack gap={4}>
                <Text as="h4" size="lg" weight="semibold">
                  New customer
                </Text>
                <TextField
                  label="Name"
                  description="As it should be on the box."
                  defaultValue="Ada Lovelace"
                  autoComplete="off"
                />
                <TextField
                  label="Email"
                  error="Add the part after the @."
                  defaultValue="ada@"
                  autoComplete="off"
                />
                <TextField label="Customer number" defaultValue="C-2093" disabled />
                <Checkbox label="Send a receipt" defaultChecked />
                <Stack direction="row" gap={2} wrap>
                  <Button type="submit">Add customer</Button>
                  <Button variant="outline">Clear</Button>
                </Stack>
              </Stack>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
