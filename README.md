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

Seeded accounts: `alice@example.com` and `bob@example.com` (normal users) and `admin@example.com` (administrator), all with the password from `SEED_PASSWORD`. After `npm run seed-admin` the administrator uses `ADMIN_PASSWORD`.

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
5. `requireAuth` on the prefixes `/api/me`, `/api/books`, `/api/authors` and `/api/stats`: a route added later under a prefix is protected automatically.
6. `requireRole('admin')`: on the route itself, after `requireAuth`, because it needs `req.user`.
7. `validateId`: on every route with an `:id`, so a malformed id is a 400 before the database is touched.
8. 404 fallback, malformed-JSON handler and the four-parameter error middleware: last, so they catch what no route handled.

---

## 4. Testing evidence (curl)

All requests were run in Git Bash against the local server (`npm run dev` in `server/`) after `npm run seed` and `npm run seed-admin`. The variables used in the commands:

```bash
BASE=http://localhost:3000
H='Content-Type: application/json'
ALICE=<token of alice@example.com>   # obtained with POST /api/auth/login
BOB=<token of bob@example.com>
ADMIN=<token of the administrator>
```

### 4.1 201 – registration (the response contains no hash)

```bash
curl --include -s -X POST $BASE/api/auth/register -H "$H" -d '{"email":"student1796658607@example.com","password":"Passw0rd!123"}'
```

```
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 165
ETag: W/"a5-sSGn7HTTKfXZaBWfZMcJ1CdVb9I"
Date: Mon, 07 Dec 2026 15:50:08 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"student1796658607@example.com","role":"user","createdAt":"2026-12-07T15:50:08.294Z","updatedAt":"2026-12-07T15:50:08.294Z","id":"6b16d5b01ceb1195b5b3114c"}
```

The user is created with status 201. The body has id, email, role and the timestamps, but no password and no passwordHash.

### 4.2 201 – registration with an extra "role": "admin" field still creates a normal user

```bash
curl --include -s -X POST $BASE/api/auth/register -H "$H" -d '{"email":"student1796658607-b@example.com","password":"Passw0rd!123","role":"admin"}'
```

```
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 167
ETag: W/"a7-So1+Jua7eBcJ5nZPANalCC+Csy0"
Date: Mon, 07 Dec 2026 15:50:08 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"student1796658607-b@example.com","role":"user","createdAt":"2026-12-07T15:50:08.562Z","updatedAt":"2026-12-07T15:50:08.562Z","id":"6b16d5b01ceb1195b5b3114d"}
```

The unexpected role field is ignored and the response shows role user. Administrators can only be created with npm run seed-admin.

### 4.3 409 – duplicate email

```bash
curl --include -s -X POST $BASE/api/auth/register -H "$H" -d '{"email":"student1796658607@example.com","password":"Passw0rd!123"}'
```

```
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-NOQPYJ3cv7c3StACFp1g1xDrMhw"
Date: Mon, 07 Dec 2026 15:50:08 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"An account with this email already exists"}
```

The 409 comes from the unique index on email (MongoDB error code 11000), not from a search followed by an insert.

### 4.4 400 – invalid email

```bash
curl --include -s -X POST $BASE/api/auth/register -H "$H" -d '{"email":"not-an-email","password":"Passw0rd!123"}'
```

```
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 62
ETag: W/"3e-2OTIjoYQB6wRJuxUEa6so7xokFw"
Date: Mon, 07 Dec 2026 15:50:09 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["email is not valid"]}
```

The email does not match the email rule of the schema, so Mongoose rejects it and the API answers 400 with the details.

### 4.5 400 – password too short

```bash
curl --include -s -X POST $BASE/api/auth/register -H "$H" -d '{"email":"short1796658607@example.com","password":"123"}'
```

```
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 71
ETag: W/"47-UNHpw4rHUJ6248ux4wqKxArHuQY"
Date: Mon, 07 Dec 2026 15:50:09 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Password must be at least 8 characters and at most 72 bytes"}
```

The password must have at least 8 characters and at most 72 bytes.

### 4.6 200 – login

```bash
curl --include -s -X POST $BASE/api/auth/login -H "$H" -d '{"email":"student1796658607@example.com","password":"Passw0rd!123"}'
```

```
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 376
ETag: W/"178-K5nCqVJdpvjZLlI4rc8VkPn4iqc"
Date: Mon, 07 Dec 2026 15:50:09 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjE2ZDViMDFjZWIxMTk1YjViMzExNGMiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NjY1ODYwOSwiZXhwIjoxNzk2NjYyMjA5fQ.qA-VLI1uSNSAXDvp3uJFxpKeuCJV25_H-5jEpfRRGZc","user":{"email":"student1796658607@example.com","role":"user","createdAt":"2026-12-07T15:50:08.294Z","updatedAt":"2026-12-07T15:50:08.294Z","id":"6b16d5b01ceb1195b5b3114c"}}
```

The response contains a signed token and the user (again without a hash).

### 4.7 401 – wrong password

```bash
curl --include -s -X POST $BASE/api/auth/login -H "$H" -d '{"email":"student1796658607@example.com","password":"wrong-password"}'
```

```
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-mRYQ6Yx/raK/ssDeWseqQCiH0yM"
Date: Mon, 07 Dec 2026 15:50:09 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid credentials"}
```

Status 401, the generic message Invalid credentials and the WWW-Authenticate: Bearer header.

### 4.8 401 – unknown email (identical to 4.7)

```bash
curl --include -s -X POST $BASE/api/auth/login -H "$H" -d '{"email":"nobody1796658607@example.com","password":"wrong-password"}'
```

```
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 31
ETag: W/"1f-mRYQ6Yx/raK/ssDeWseqQCiH0yM"
Date: Mon, 07 Dec 2026 15:50:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid credentials"}
```

Same status, same message and same WWW-Authenticate header as 4.7, so the response does not reveal whether an email is registered.

### 4.9 200 – GET /api/me with a token

```bash
curl --include -s $BASE/api/me -H "Authorization: Bearer $ALICE"
```

```
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-6jGae5WLFeKbmjUuYpOZt2jTB90"
Date: Mon, 07 Dec 2026 15:50:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:34:49.852Z","updatedAt":"2026-12-07T15:34:49.852Z","id":"6b16d219b342605d10c54671"}
```

The authenticated user is returned without any hash.

### 4.10 401 – GET /api/me without a token

```bash
curl --include -s $BASE/api/me
```

```
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:50:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

No Authorization header, so requireAuth answers 401 with WWW-Authenticate: Bearer.

### 4.11 401 – tampered token

```bash
curl --include -s $BASE/api/me -H "Authorization: Bearer $TAMPERED"
```

```
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:50:10 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

The signature no longer matches the changed payload, so jwt.verify rejects the token.

How the tampered token was produced: I took a valid token, decoded its payload, changed the role to admin and put the payload back **without changing the signature**:

```bash
TAMPERED=$(node -e "const t=process.argv[1].split('.');const p=JSON.parse(Buffer.from(t[1],'base64url'));p.role='admin';t[1]=Buffer.from(JSON.stringify(p)).toString('base64url');console.log(t.join('.'))" "$ALICE")
```

### 4.12 401 – expired token

```bash
curl --include -s $BASE/api/me -H "Authorization: Bearer $EXPIRED"
```

```
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:50:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

The token was valid for one second and was used two seconds after it was signed, so jwt.verify throws TokenExpiredError and the API answers 401.

How the expired token was produced: I signed a token with the jsonwebtoken package that expires after one second (`expiresIn: '1s'`) and waited two seconds before using it:

```bash
cd server
EXPIRED=$(node --env-file=.env -p "require('jsonwebtoken').sign({sub:'<user id>',role:'user'}, process.env.JWT_SECRET, {expiresIn:'1s'})")
cd ..
sleep 2
```

### 4.13 201 – the owner is the authenticated user, even if the body contains another owner

```bash
curl --include -s -X POST $BASE/api/books -H "$H" -H "Authorization: Bearer $ALICE" -d '{"title":"Owner Test 1796658607","author":"6b16d219b342605d10c54677","year":2020,"owner":"6b16d219b342605d10c54672"}'
```

```
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b16d5b51ceb1195b5b31150
Content-Type: application/json; charset=utf-8
Content-Length: 306
ETag: W/"132-mMycbfFvBiNo5dIwaDHBZ4rJvvM"
Date: Mon, 07 Dec 2026 15:50:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Owner Test 1796658607","author":{"name":"Carl Sagan","id":"6b16d219b342605d10c54677"},"owner":"6b16d219b342605d10c54671","year":2020,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:50:13.337Z","updatedAt":"2026-12-07T15:50:13.337Z","id":"6b16d5b51ceb1195b5b31150"}
```

The body contained the id of another user as owner, but the response shows the id of the authenticated user (alice). The owner is set by the server from the token and the owner in the request body is ignored.

### 4.14 404 – a book that belongs to another user

```bash
curl --include -s $BASE/api/books/6b16d5b51ceb1195b5b31150 -H "Authorization: Bearer $BOB"
```

```
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 15:50:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

Bob asks for the book of alice and gets the same 404 as for a book that does not exist, so he cannot tell that the book exists.

### 4.15 403 – a normal user deletes an author

```bash
curl --include -s -X DELETE $BASE/api/authors/6b16d219b342605d10c54677 -H "Authorization: Bearer $ALICE"
```

```
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-TLNzmZqKxaTuFdX/dVWWPBu44/c"
Date: Mon, 07 Dec 2026 15:50:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Forbidden"}
```

The user is authenticated, but the role user is not allowed to delete authors.

### 4.16 409 – the administrator deletes an author who still has books

```bash
curl --include -s -X DELETE $BASE/api/authors/6b16d219b342605d10c54677 -H "Authorization: Bearer $ADMIN"
```

```
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 56
ETag: W/"38-ZeMRESJt50gS4aHuq3UD1nOrYos"
Date: Mon, 07 Dec 2026 15:50:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Author still has books and cannot be deleted"}
```

The administrator is allowed to delete authors, but this author still has books (of any user), so the API answers 409.

### 4.17 204 – the administrator deletes an author without books

```bash
curl --include -s -X DELETE $BASE/api/authors/6b16d5b51ceb1195b5b31151 -H "Authorization: Bearer $ADMIN"
```

```
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 07 Dec 2026 15:50:14 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

An author without books can be deleted by the administrator. The response has no body.

### 4.18a GET /api/stats for the first user (alice)

```bash
curl --include -s $BASE/api/stats -H "Authorization: Bearer $ALICE"
```

```
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 85
ETag: W/"55-lGv74g3VPpgJ7pEfvIfVxaAZ7Oo"
Date: Mon, 07 Dec 2026 15:50:14 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":5,"read":3,"unread":2,"averageRating":4.7,"byGenre":{"other":1,"fiction":4}}
```

The statistics are computed only from the books of the caller.

### 4.18b GET /api/stats for a second user (bob)

```bash
curl --include -s $BASE/api/stats -H "Authorization: Bearer $BOB"
```

```
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-7snOMuM5SKpthQD8Wq5jsDSr9Cc"
Date: Mon, 07 Dec 2026 15:50:14 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":1,"unread":3,"averageRating":4,"byGenre":{"fantasy":2,"fiction":1,"science":1}}
```

Bob sees different numbers than alice, because only his own books are counted.

---

## 5. Testing evidence (mongosh)

Commands run inside the MongoDB container:

### 5.1 db.users.findOne()

```bash
docker compose exec -T mongo mongosh readinglist --quiet --eval "db.users.findOne()"
```

```
{
  _id: ObjectId('6b16d219b342605d10c54671'),
  email: 'alice@example.com',
  passwordHash: '$2b$12$ukyDj1pqq8XXLkaFJUG4D.TE3v3ZgeVCPhec7HnQ1KPuNG22OCXWS',
  role: 'user',
  createdAt: ISODate('2026-12-07T15:34:49.852Z'),
  updatedAt: ISODate('2026-12-07T15:34:49.852Z'),
  __v: 0
}
```

What is stored: the email in lower case, a passwordHash that starts with $2b$12$ (a bcrypt hash with cost factor 12), the role and the timestamps. What is not stored: the plain password. There is no password field anywhere in the database.

### 5.2 db.books.findOne()

```bash
docker compose exec -T mongo mongosh readinglist --quiet --eval "db.books.findOne()"
```

```
{
  _id: ObjectId('6b16d219b342605d10c54678'),
  title: '1984',
  author: ObjectId('6b16d219b342605d10c54674'),
  owner: ObjectId('6b16d219b342605d10c54671'),
  year: 1949,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'classic', 'dystopia' ],
  createdAt: ISODate('2026-12-07T15:34:49.862Z'),
  updatedAt: ISODate('2026-12-07T15:34:49.862Z'),
  __v: 0
}
```

How the owner and the author are stored: both are ObjectId references (to a document in the users and the authors collection). The book does not contain the data of the user or of the author itself.

---

## 6. Testing evidence (CORS preflight)

When the React client at `http://localhost:5173` calls the API at `http://localhost:3000` with an `Authorization` header, the browser first sends an `OPTIONS` preflight request, because the origin is different and `Authorization` is not a simple header.

![Network tab with the OPTIONS preflight request](docs/preflight.png)

- The preflight request announces the real call: `Access-Control-Request-Headers: authorization` and `Access-Control-Request-Method: GET`.
- The response headers that allowed it: `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Headers: authorization` and `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`.
- This works because `cors` and `express.json()` are registered before `requireAuth`, so the preflight never needs a token.

---

## 7. Reasoning questions

> Answers are based on the experiments I ran. Numbers are my own measurements.

### 1. Order

**Experiment:** I moved `app.use(cors(...))` below the line with `requireAuth`, logged in on the client and opened the books page. The browser console showed: Access to fetch at 'http://localhost:3000/api/auth/login' from origin 'http://localhost:5173' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
request.js:24  POST http://localhost:3000/api/auth/login net::ERR_FAILED 401 (Unauthorized).

**Answer:** The first request that failed was the `OPTIONS` preflight request. The browser sends it without the `Authorization` header, so `requireAuth` answered 401, and this response had no CORS headers. Because the preflight failed, the browser never sent the real `GET` request. `cors` has to be registered first so that it can answer the preflight.

### 2. Hashing

**Experiment:** In a scratch script I hashed the same password with cost 10 and cost 14. It took 45 ms with cost 10 and 716 ms with cost 14, which is about 16 times slower, exactly what the factor 2 per cost step predicts.

**Answer:** SHA-256 is very fast, so an attacker who steals the hashes can try billions of guesses per second, and it has no salt. bcrypt is slow on purpose and includes a random salt. Every +1 of the cost factor doubles the time, so cost 14 is about 16 times slower than cost 10. For an attacker this makes every guess more expensive, but for my login route every login also uses more CPU, so a very high cost would make it easy to overload the server.

### 3. Tampering

**Experiment:** I took a valid token, changed the `role` in its payload to `admin` without changing the signature and sent it (see 4.11). The server answered 401.

**Answer:** `jwt.verify` recalculates the signature and sees that it does not match the changed payload, so the token is rejected. `jwt.decode` only decodes the base64 payload and does not check the signature, so it would have accepted the forged `role: admin`. That is why `jwt.decode` is unsafe for decisions.

### 4. Status codes

**Answer:** 401 example: `GET /api/me` without a token (4.10). 403 example: a normal user deletes an author (4.15). 404 example: bob asks for the book of alice (4.14). A 403 instead of the 401 would be wrong because the server does not know who the user is; a 401 instead of the 403 would be wrong because the user is known, he just may not do it; and a 403 instead of the 404 would tell bob that the book exists, which is why the API answers 404 for both a missing book and the book of another user.

### 5. Login messages

**Experiment:** I sent the login request five times with a wrong password and five times with an unknown email and measured the time with `curl -w "%{time_total}"`. Wrong password: 0.203, 0.201, 0.191, 0.183, 0.207 seconds. Unknown email: 0.191, 0.184, 0.204, 0.182, 0.184 seconds.

**Answer:** The status (401), the message (Invalid credentials) and the `WWW-Authenticate: Bearer` header are identical. What could still leak which emails exist is the response time, if the server skipped bcrypt for unknown emails (I prevent this with a dummy hash), and the registration route, whose 409 tells that an email is already registered.

### 6. Logout

**Experiment:** I logged in on the client, copied the token from the local storage, logged out in the client and sent the old token with curl to `GET /api/me`. The answer was 200 OK.

**Answer:** The old token still works, because a JWT is stateless: the server does not remember it and only checks the signature and the expiry time. To really invalidate it the server would need a denylist of token ids, a token version stored on the user, or very short-lived access tokens combined with refresh tokens.

### 7. Token storage

**Answer:** The client keeps the token in `localStorage`, so any JavaScript that runs on the page can read it. An XSS attack could steal it. If the token were stored in an `httpOnly` cookie, JavaScript could not read it, but a new problem would appear: the browser sends the cookie automatically with every request, which makes CSRF attacks possible.

---

## 8. Self-study notes

- **Why bcrypt only uses the first 72 bytes, and how it is enforced.** bcrypt reads at most 72 bytes of a password and silently ignores the rest, so two long passwords that share the first 72 bytes would give matching hashes. The registration route rejects passwords longer than 72 **bytes** (`Buffer.byteLength(password, 'utf8') > 72`), not 72 characters, because characters such as `ç`, `ş` or emojis take several bytes.
- **Removing the timing difference between an unknown email and a wrong password.** If the user does not exist, the server would skip the slow bcrypt comparison and answer much faster. At start-up the server creates a dummy hash, and the login route always calls `bcrypt.compare`, against the dummy hash when the user is not found.
- **Strong random secret with Node's `crypto` module.** `crypto.randomBytes(48).toString('hex')` produces 96 random hexadecimal characters. The server refuses to start if `JWT_SECRET` is missing or shorter than 32 characters.
- **Options and error classes of `jwt.verify`.** I pin the algorithm with `{ algorithms: ['HS256'] }`, so tokens with `alg: none` or another algorithm are rejected. `TokenExpiredError` and `NotBeforeError` extend `JsonWebTokenError`; all of them are client errors and become a 401. Any other error, for example a database error while loading the user, is passed on with `next(err)` and becomes a 500.
- **The `WWW-Authenticate` header.** A 401 response must tell the client which authentication scheme is expected, so every 401 of the API contains `WWW-Authenticate: Bearer`.
- **Producing an expired token for the tests.** I signed a token with `expiresIn: '1s'` and waited two seconds (see 4.12).
- **Refresh tokens (explained only, not implemented).** A short-lived access token (for example 15 minutes) is combined with a long-lived refresh token that is stored on the server and can be revoked. When the access token expires, the client exchanges the refresh token for a new access token. A stolen access token is then useful only for a short time, and logout becomes possible.

---

## 9. Challenges

- **`git init` in the wrong folder.** I ran `git init` inside `server/`, so Git only saw the server files and ignored the `.gitignore` of the project root. I deleted the `.git` folder in `server/` and ran `git init` again in the root folder.
- **A duplicated `"type"` field in `package.json`.** `npm init` had added `"type": "commonjs"`, which overrode my `"type": "module"` and would have broken the `import` statements. I removed the second field.
- **"Failed to fetch" in the client.** The browser console showed `ERR_CONNECTION_REFUSED`, because the server was not running. The server must run in its own terminal while the client is used.
- **A rejected push.** `git push` was rejected because the remote repository contained a commit that I did not have locally. I solved it with `git pull --rebase origin main` and did not use `--force`.
- **`route` used before it was defined.** The registration route was written above the `route` helper in `server.js`, which caused "Cannot access 'route' before initialization". I moved the public routes below the helper functions.
- **A broken `errors.js`.** After editing the 409 messages, a misplaced brace left `next(err)` outside the function (`next is not defined`). I rewrote the file.
