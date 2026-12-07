# Mimar examples

Small applications built with [Mimar](https://github.com/mimarjs/framework), each with its own tests. They show a feature at work in a complete application, and their tests check the framework end to end.

| Example                | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [hello](hello)         | A JSON API: routing, middleware, configuration, a service provider, a console command                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| [guestbook](guestbook) | Server-rendered forms: validation, sessions, flash messages, uploads, CSRF, rate limiting                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| [blog](blog)           | A database application with accounts: models and relationships, migrations, factories and seeders, pagination, database sessions, a Kysely report; registration, sign-in, password reset, email verification, policies on posts and comments, API tokens; pages and a JSON API; a queued job that mails a post's author about a comment, a cached post list, a nightly scheduled command, an onboarding workflow that waits for the verification link and mails a new user three days later, tested on SQLite, PostgreSQL and MySQL |

## Running them

Until Mimar's first release the examples run against the framework's `main` branch, checked out in `framework/` (git-ignored):

```bash
git clone https://github.com/mimarjs/examples.git
cd examples
git clone https://github.com/mimarjs/framework.git framework
pnpm --dir framework install
pnpm install
pnpm test
```

If you already have a framework checkout, link it instead of cloning a second one: `ln -s ../framework framework`.

Then run one example:

```bash
cd hello
cp .env.example .env
node --conditions=mimar-source main.ts key:generate
node --conditions=mimar-source main.ts serve
```

The blog needs its tables first, and some posts to show:

```bash
cd blog
cp .env.example .env
node --conditions=mimar-source main.ts key:generate
node --conditions=mimar-source main.ts migrate
node --conditions=mimar-source main.ts db:seed
node --conditions=mimar-source main.ts serve
```

Sign in as `ada@example.com` with the password `password`, or register: the verification link, like the password reset link, is written to the log until you set a mailer. A comment's mail to the post's author waits in the database for a worker: run `main.ts queue:work` beside the server, or `main.ts dev` instead of `serve`, which runs both. `main.ts schedule:work` runs the nightly pruning of old drafts. It uses SQLite in `database/database.sqlite`. For PostgreSQL or MySQL, set `DATABASE_URL` in `.env`. Its tests run on SQLite in memory; with `DATABASE_URL` set they run on that server, in copies of the database named `<database>_1`, `<database>_2`, …:

```bash
DATABASE_URL=postgres://user:password@127.0.0.1:5432/blog_test pnpm --dir blog test
```

`pnpm check` runs Biome and type-checks every example.

## License

MIT. See [LICENSE](LICENSE).
