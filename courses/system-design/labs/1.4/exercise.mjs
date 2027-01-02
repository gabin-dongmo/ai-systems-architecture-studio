// Exercise: this design has eight faults. Repair it until a stranger could read it.
// Check your work with: node labs/1.4/check.mjs
//
// Box types: person, application, store, external. Applications and stores need a technology.
// A line says what happens (`does`) and, unless a person is involved, over which protocol (`how`).

export const design = {
  title: 'Encore architecture',
  boxes: [
    { id: 'buyer', type: 'person', name: 'Ticket buyer', does: 'Finds events and buys tickets' },
    { id: 'web', type: 'application', name: 'Web application', technology: '', does: 'Serves pages, holds seats and takes orders' },
    { id: 'db', type: 'store', name: 'Database', technology: 'PostgreSQL', does: '' },
    { id: 'files', type: 'store', name: 'File store', technology: 'Object storage', does: 'Keeps event images and ticket PDFs' },
    { id: 'pay', type: 'service', name: 'Payment provider', does: 'Charges cards' },
    { id: 'mail', type: 'external', name: 'Email provider', does: 'Delivers email' },
  ],
  lines: [
    { from: 'buyer', to: 'web', does: 'searches events and buys tickets' },
    { from: 'web', to: 'db', does: 'uses', how: 'SQL over TLS' },
    { from: 'web', to: 'files', does: 'stores ticket PDFs and images', how: 'HTTPS' },
    { from: 'web', to: 'pay', does: 'asks for a payment' },
    { from: 'web', to: 'cache', does: 'reads event pages', how: 'Redis protocol' },
  ],
};
