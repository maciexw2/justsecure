# How JustSecure works

Next.js serves the interface and manages sessions through Auth.js. It forwards authenticated file requests to the Axum API using a backend token signed with HS256. SQLx applies PostgreSQL migrations and reads and writes accounts, files, and shares.

## Upload and download

1. Registration hashes the account password with Argon2id and creates a 2048-bit RSA key pair. PostgreSQL stores the public key. The server stores the private key in its key directory.
2. On upload, Axum generates a random 256-bit AES key and a 16-byte IV. It encrypts the file with AES-256-CBC and PKCS#7 padding, then wraps the AES key with the recipient’s RSA public key using PKCS#1 v1.5.
3. PostgreSQL stores the ciphertext, wrapped key, IV, and HMAC-SHA-256 tag alongside a share record with the recipient, expiration time, and Argon2id hash of the share password. The file and share are written in one transaction.
4. To download, the recipient signs in and enters the share password. Axum checks the recipient, password, and expiration, then verifies the integrity tag before decrypting. An hourly job deletes expired file records and their shares.

Encryption and decryption happen on the server. The server can read file contents during upload and download. A restore needs the database, the private key directory, and the original `FILE_AUTH_KEY`. The default private key directory is `backend/private_keys/`. The `JWT_MAXAGE` setting uses minutes.

## Run locally

Use stable Rust on macOS or Linux, Node.js 22 or newer, and PostgreSQL. The commands below start a local PostgreSQL 17 instance with Docker. If you already have PostgreSQL running, create a database and set `DATABASE_URL` to match it. The migration role needs permission to install `uuid-ossp`.

From the repository root, start PostgreSQL.

```sh
docker volume create secureshare-pg
docker run --name secureshare-postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=file_share \
  -p 127.0.0.1:5432:5432 \
  -v secureshare-pg:/var/lib/postgresql/data \
  -d postgres:17
docker exec secureshare-postgres pg_isready -U postgres -d file_share
```

If you use the default Homebrew PostgreSQL 17 cluster on macOS, start it and create the database with these commands.

```sh
pg_bin="$(brew --prefix postgresql@17)/bin"
"$pg_bin/pg_ctl" -D "$(brew --prefix)/var/postgresql@17" \
  -l "$(brew --prefix)/var/postgresql@17/server.log" start
"$pg_bin/createdb" -h 127.0.0.1 file_share
```

With the default Homebrew database role, set `export DATABASE_URL="postgres://$(id -un)@127.0.0.1:5432/file_share"` in the backend terminal. Keep that setting for backend commands below.

Wait for PostgreSQL to accept connections. In a terminal at the repository root, create the backend environment file once, apply the migrations, and start Axum.

```sh
cd backend
if [ ! -e .env ]; then
  (
    umask 077
    {
      grep -vE '^(JWT_SECRET_KEY|FILE_AUTH_KEY)=$' .env.example
      printf 'JWT_SECRET_KEY=%s\n' "$(openssl rand -hex 32)"
      printf 'FILE_AUTH_KEY=%s\n' "$(openssl rand -base64 32)"
    } > .env
  )
fi
cargo run --locked -- --migrate-only
cargo run --locked --release
```

In a second terminal at the repository root, create the frontend environment file and start Next.js.

```sh
cd frontend
if [ ! -e .env.local ]; then
  (
    umask 077
    {
      grep -v '^AUTH_SECRET=$' .env.example
      printf 'AUTH_SECRET=%s\n' "$(openssl rand -base64 32)"
    } > .env.local
  )
fi
npm ci
npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000](http://localhost:3000). Create two accounts and sign in to each in a separate browser profile. Send a file from **Upload**, then open **Receive** as the other account and enter the file password.

## Verify the build

```sh
(cd backend && cargo fmt --check && cargo check --locked)
(cd frontend && npm run typecheck && npm run build)
```
