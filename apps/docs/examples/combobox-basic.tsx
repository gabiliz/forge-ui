import { Combobox } from '@gabiliz/forge-react';

const cities = ['Belém', 'Brasília', 'Curitiba', 'Florianópolis', 'Recife', 'São Paulo'].map(
  (label) => ({ value: label, label }),
);

export default function ComboboxBasic() {
  return (
    <div className="narrow">
      <Combobox label="City" items={cities} description="Accents are optional: try “sao”." />
    </div>
  );
}
