# Reading List – Assignment 10

Express 5 + Mongoose + MongoDB (Docker Compose) API with a React (Vite) client.

## 1. Install and run

Requirements: Node.js 20.6+, Docker Desktop, Git.

### Database
```bash
docker compose up -d      # MongoDB 8 on 127.0.0.1:27017, data in the named volume "mongo-data"
```

### Server (port 3000)
```bash
cd server
cp .env.example .env      # then edit values if needed
npm install
npm run seed              # empties both collections and inserts 4 authors and 8 books
npm run dev               # or: npm start
```

### Client (port 5173)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

### Environment variables

| File | Variable | Meaning | Default |
|---|---|---|---|
| `server/.env` | `PORT` | server port | `3000` |
| `server/.env` | `CLIENT_ORIGIN` | the single allowed CORS origin | `http://localhost:5173` |
| `server/.env` | `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/readinglist` |
| `client/.env` | `VITE_API_URL` | API base URL | `http://localhost:3000/api` |

`.env` files are never committed; the `.env.example` files document the variables.

## 2. File organization

```
reading-list/
├── compose.yaml            MongoDB service (image mongo:8, named volume)
├── .gitignore
├── README.md
├── server/
│   ├── server.js           app setup, routes, error middleware
│   ├── errors.js           one helper that translates database errors to HTTP status codes
│   ├── listQuery.js        parsing and validation of the GET /api/books query options
│   ├── seed.js             npm run seed
│   ├── models/
│   │   ├── Author.js
│   │   ├── Book.js
│   │   └── toJSON.js       shared toJSON transform (_id -> id, no __v)
│   └── .env.example
└── client/
    ├── src/
    │   ├── api/            request.js (shared helper), books.js, authors.js
    │   ├── components/     Filters, BookList, BookForm, AuthorsPanel, Pagination, StatsPanel, ErrorMessage
    │   ├── App.jsx
    │   ├── constants.js
    │   └── main.jsx
    └── .env.example
```

## 3. Sorting by rating

When sorting by `rating`, books **without a rating** (`null`) appear ... (fill in after testing, see below).