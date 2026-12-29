import { expect, test } from 'bun:test';
import { convenioReceiptHtml } from './convenio-receipt';

test('recibo do convênio contém o colaborador e protege o conteúdo dos itens', () => {
  const html = convenioReceiptHtml({
    employeeName: 'Maria <Silva>',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    pendingCents: 1500,
    entries: [{ orderNumber: 42, createdAt: '2026-12-10T15:00:00Z', amountCents: 1500, status: 'pending', items: [{ item_name: 'Prato <especial>', quantity: 1 }] }],
  });
  expect(html).toContain('Maria &lt;Silva&gt;');
  expect(html).toContain('Prato &lt;especial&gt;');
  expect(html).toContain('Total pendente no período');
  expect(html).not.toContain('Maria <Silva>');
});
