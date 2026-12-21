'use client';

import { TextField } from '@gabiliz/forge-react';
import { useState } from 'react';

export default function TextFieldStates() {
  const [email, setEmail] = useState('');
  const invalid = email !== '' && !email.includes('@');
  return (
    <div className="narrow">
      <TextField
        label="Email"
        type="email"
        description="Used only for receipts."
        error={invalid ? 'Enter an email with an @.' : undefined}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
    </div>
  );
}
