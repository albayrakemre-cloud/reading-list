# Reading List – Assignment 11 (Authentication and Authorization)

Express 5 + Mongoose + MongoDB (Docker Compose) API with JWT authentication and a React (Vite) client.

## 1. Install and run

Requirements: Node.js 20.6+, Docker Desktop, Git.

### Database
```bash
docker compose up -d      # MongoDB 8 on 127.0.0.1:27017, data in the named volume "mongo-data"
```

### Server (port 3000)
```bash
cd server
cp .env.example .env      # then fill in the values (see the table below)
npm install
npm run seed              # empties users, authors and books; creates 2 users, 1 admin, 4 authors, 8 books
npm run seed-admin        # creates (or replaces) the single administrator from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev               # or: npm start
```

Generate a strong secret for `JWT_SECRET` (at least 32 characters):
```bash
node -p "require('node:crypto').randomBytes(48).toString('hex')"
```

### Client (port 5173)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

### Environment variables

| File | Variable | Meaning |
|---|---|---|
| `server/.env` | `PORT` | server port (default `3000`) |
| `server/.env` | `CLIENT_ORIGIN` | the single allowed CORS origin (default `http://localhost:5173`) |
| `server/.env` | `MONGODB_URI` | MongoDB connection string |
| `server/.env` | `JWT_SECRET` | signing secret, at least 32 characters; the server refuses to start without it |
| `server/.env` | `JWT_EXPIRES_IN` | token lifetime, for example `1h` |
| `server/.env` | `SEED_PASSWORD` | password of the users created by `npm run seed` |
| `server/.env` | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the administrator created by `npm run seed-admin` |
| `client/.env` | `VITE_API_URL` | API base URL (default `http://localhost:3000/api`) |

`.env` files are never committed; the `.env.example` files document every variable with placeholder values.

Seeded accounts: `alice@example.com`, `bob@example.com` (normal users) and `admin@example.com` (administrator), all with the password from `SEED_PASSWORD`. After `npm run seed-admin` the administrator uses `ADMIN_PASSWORD`.

## 2. File organization

```
reading-list/
├── compose.yaml
├── server/
│   ├── server.js              app setup and routes
│   ├── errors.js              translates database errors into HTTP status codes
│   ├── listQuery.js           query options of GET /api/books
│   ├── seed.js                npm run seed
│   ├── seed-admin.js          npm run seed-admin
│   ├── models/                Author.js, Book.js, User.js, toJSON.js
│   ├── middleware/            logger.js, validateId.js, auth.js (requireAuth, requireRole)
│   └── .env.example
└── client/
    ├── src/
    │   ├── api/               request.js, books.js, authors.js, auth.js
    │   ├── components/        Filters, BookList, BookForm, AuthorsPanel, Pagination, StatsPanel, UserBar, ErrorMessage
    │   ├── pages/             LoginPage.jsx, BooksPage.jsx
    │   ├── AuthContext.jsx
    │   ├── ProtectedRoute.jsx
    │   ├── App.jsx
    │   └── main.jsx
    └── .env.example
```

## 3. Middleware order

1. `requestLogger`: first, so every request is logged, including rejected ones; it never logs a body or an `Authorization` header.
2. `cors`: before `requireAuth`, because the browser sends the preflight `OPTIONS` request without a token.
3. `express.json()`: before every route that reads a body.
4. Public routes (`register`, `login`): registered before the protected prefixes.
5. `requireAuth` on the prefixes `/api/me`, `/api/books`, `/api/authors`, `/api/stats`: a route added later under a prefix is protected automatically.
6. `requireRole('admin')`: on the route itself, after `requireAuth`, because it needs `req.user`.
7. `validateId`: on every route with an `:id`, so a malformed id is a 400 before the database is touched.
8. 404 fallback, malformed-JSON handler and the four-parameter error middleware: last, so they catch what no route handled.