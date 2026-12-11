# Threadline

Threadline is a clothing storefront with a React/Vite client, an Express API and MongoDB storage through Mongoose.

## Run locally

Use Node.js 22.12 or later and a MongoDB replica set. The included Compose service starts a single-node replica set for local development. The replica set enables transactions for checkout and wishlist-to-cart moves.

```powershell
npm install
Copy-Item .env.example .env
docker compose up -d --wait
npm run seed
npm run dev
```

Open http://localhost:5173. The Vite proxy sends API requests to http://127.0.0.1:4000. If you change the API port, update the Vite proxy target too. To use an existing MongoDB replica set, set `MONGODB_URI` in `.env` and skip the Docker command. Set `JWT_SECRET` to a long random value for anything beyond local development.

`npm run seed` creates these demo accounts with the `SEED_PASSWORD` from `.env`. It also supplies an example store and four products.

| Role | Email |
| --- | --- |
| Customer | customer@threadline.test |
| Store manager | manager@threadline.test |
| Admin | admin@threadline.test |

## Project structure

```text
Store/
├── .env.example
├── compose.yml
├── package.json
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js
│       ├── ui.jsx
│       ├── styles.css
│       └── pages/         # Catalog, customer flows and staff dashboards
└── server/
    ├── src/
    │   ├── index.js       # Database connection and startup
    │   ├── app.js         # Express configuration
    │   ├── models/        # Mongoose schemas and indexes
    │   ├── middleware/    # Authentication, inputs and HTTP errors
    │   ├── routes/        # Accounts, catalog and shopping APIs
    │   ├── services/      # Account creation, cart totals and checkout
    │   └── seed.js        # Local demo data
    └── test/              # API integration test
```

## Demo walkthrough

1. Sign in as admin to monitor accounts, create a manager or add a named cart to a customer.
2. Sign in as a manager to add a store and its address and Maps URL. Add a category and product, change stock or remove products from the catalog.
3. Register a customer or sign in with the demo account. Save an item to the wishlist, then move it into a selected cart. You can also add it to a cart directly from the product page.
4. Update the shipping address in Account. From the shopping bag, try both simulated payment outcomes or place a cash-on-delivery order. Follow the result in Orders.
5. Use the Help desk for the shopping walkthrough and demo support contact. Configure a real contact before publishing.

Cart totals use live prices in integer paise. Orders retain their own prices, product names and shipping address. An order belongs to its original cart, and repeated checkout requests return the same order. Customer catalog visits and product views/clicks are stored in MongoDB for future recommendations. Product share links use the URL of the running storefront, so recipients need access to that host.

The storefront currently uses external images and fonts. Images fall back to product placeholders if unavailable.

## Build and test

- `npm run build` creates the production bundle in `dist/`.
- `npm start` serves the production bundle and API on the same local port.
- `npm test` runs the API integration test against a temporary MongoDB replica set. It may download a MongoDB binary on first use. To use an existing compatible binary, set `MONGOMS_SYSTEM_BINARY` to its full path.
- `GET /api/health` checks that the API is reachable. API failures appear in the client, and unexpected server errors are logged with the request method and path.
