// One solution. Check it with: node labs/1.4/check.mjs solution

export const design = {
  title: 'Encore: container diagram',
  boxes: [
    { id: 'buyer', type: 'person', name: 'Ticket buyer', does: 'Finds events and buys tickets' },
    { id: 'web', type: 'application', name: 'Web application', technology: 'Node.js', does: 'Serves pages, holds seats and takes orders' },
    { id: 'db', type: 'store', name: 'Database', technology: 'PostgreSQL', does: 'Holds events, seats and orders. The only place where a seat is sold' },
    { id: 'files', type: 'store', name: 'File store', technology: 'Object storage', does: 'Keeps event images and ticket PDFs' },
    { id: 'pay', type: 'external', name: 'Payment provider', does: 'Charges cards' },
    { id: 'mail', type: 'external', name: 'Email provider', does: 'Delivers email' },
  ],
  lines: [
    { from: 'buyer', to: 'web', does: 'searches events and buys tickets' },
    { from: 'web', to: 'db', does: 'holds seats and saves orders', how: 'SQL over TLS' },
    { from: 'web', to: 'files', does: 'stores ticket PDFs and images', how: 'HTTPS' },
    { from: 'web', to: 'pay', does: 'asks for a payment', how: 'HTTPS, JSON' },
    { from: 'web', to: 'mail', does: 'sends tickets to buyers', how: 'HTTPS, JSON' },
  ],
};
