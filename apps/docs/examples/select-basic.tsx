import { Select } from '@gabiliz/forge-react';

const roles = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'editor', label: 'Editor' },
  { value: 'admin', label: 'Admin' },
  { value: 'owner', label: 'Owner', disabled: true },
];

export default function SelectBasic() {
  return (
    <Select
      label="Role"
      description="Decides what this person can change."
      items={roles}
      placeholder="Choose a role"
      name="role"
    />
  );
}
