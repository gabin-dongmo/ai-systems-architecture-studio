// The world the agent investigates. In a real system these would be calls
// to your logging, deployment and status services.

export const incidents = {
  deploy: {
    question: 'Why is checkout failing?',
    errors: ['14:02 checkout: missing setting PAYMENT_URL (312 times)'],
    deploys: ['13:58 release 412: renamed PAYMENT_URL to PAYMENTS_BASE_URL'],
    status: 'All providers are operating normally.',
    cause: 'release 412',
  },
  provider: {
    question: 'Why is checkout failing?',
    errors: ['09:11 checkout: timeout calling the card provider (97 times)'],
    deploys: ['Yesterday 16:20 release 411: updated footer links'],
    status: 'Card provider: major outage since 09:08.',
    cause: 'card provider outage',
  },
};

// Each tool has two halves. The model sees name, description and input_schema.
// Only your code ever sees run().
export function investigationTools(incident) {
  const service = {
    type: 'object',
    properties: { service: { type: 'string', description: 'Service name, such as checkout' } },
    required: ['service'],
    additionalProperties: false,
  };
  return [
    {
      name: 'get_recent_errors',
      description: 'List errors from the last hour for one service, grouped by message.',
      input_schema: service,
      run: async ({ service }) => service === 'checkout' ? incident.errors.join('\n') : 'No errors in the last hour.',
    },
    {
      name: 'get_recent_deploys',
      description: 'List the latest releases of one service with their time and summary.',
      input_schema: service,
      run: async ({ service }) => service === 'checkout' ? incident.deploys.join('\n') : 'No releases this week.',
    },
    {
      name: 'get_provider_status',
      description: 'Read the public status of the external providers we depend on.',
      input_schema: { type: 'object', properties: {}, additionalProperties: false },
      run: async () => incident.status,
    },
  ];
}
