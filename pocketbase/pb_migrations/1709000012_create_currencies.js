/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const collection = new Collection({
    name: 'currencies',
    type: 'base',
    fields: [
      {
        name: 'code',
        type: 'text',
        required: true,
        options: { min: 1, max: 10 },
      },
      {
        name: 'symbol',
        type: 'text',
        required: false,
        options: { max: 5 },
      },
      {
        name: 'name',
        type: 'text',
        required: false,
        options: { max: 100 },
      },
    ],
    listRule:   '',
    viewRule:   '',
    createRule: '',
    updateRule: '',
    deleteRule: '',
  });

  app.saveNoValidate(collection);

  // Pre-seed currencies
  const currencies = app.findCollectionByNameOrId('currencies');
  const seeds = [
    { code: 'USD', symbol: '$',  name: 'US Dollar' },
    { code: 'EUR', symbol: '€',  name: 'Euro' },
    { code: 'GBP', symbol: '£',  name: 'British Pound' },
    { code: 'PLN', symbol: 'zł', name: 'Polish Zloty' },
    { code: 'CAD', symbol: '$',  name: 'Canadian Dollar' },
    { code: 'AUD', symbol: '$',  name: 'Australian Dollar' },
    { code: 'JPY', symbol: '¥',  name: 'Japanese Yen' },
    { code: 'CHF', symbol: 'Fr', name: 'Swiss Franc' },
    { code: 'SEK', symbol: 'kr', name: 'Swedish Krona' },
    { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone' },
    { code: 'DKK', symbol: 'kr', name: 'Danish Krone' },
  ];

  for (const seed of seeds) {
    const record = new Record(currencies);
    record.set('code', seed.code);
    record.set('symbol', seed.symbol);
    record.set('name', seed.name);
    app.save(record);
  }
}, (app) => {
  try {
    const collection = app.findCollectionByNameOrId('currencies');
    return app.delete(collection);
  } catch (e) {
    // already missing → ok
  }
});
