import { Accordion, AccordionItem } from '@gabiliz/forge-react';

export default function AccordionBasic() {
  return (
    <Accordion headingLevel={2} defaultValue={['shipping']}>
      <AccordionItem value="shipping" title="How long does shipping take?">
        Three to five business days.
      </AccordionItem>
      <AccordionItem value="returns" title="Can I return an order?">
        Yes, within 30 days of delivery.
      </AccordionItem>
      <AccordionItem value="gifts" title="Do you wrap gifts?">
        Yes. Choose gift wrapping at checkout.
      </AccordionItem>
    </Accordion>
  );
}
