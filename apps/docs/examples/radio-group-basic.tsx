import { Radio, RadioGroup } from '@gabiliz/forge-react';

export default function RadioGroupBasic() {
  return (
    <RadioGroup label="Plan" description="You can change it later." name="plan" defaultValue="free">
      <Radio value="free" label="Free" description="One project." />
      <Radio value="pro" label="Pro" description="Unlimited projects." />
      <Radio value="enterprise" label="Enterprise" disabled />
    </RadioGroup>
  );
}
