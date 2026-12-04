# Mimar examples

Small applications built with [Mimar](https://github.com/mimarjs/framework), each with its own tests. They show a feature at work in a complete application, and their tests check the framework end to end.

| Example                | Shows                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| [hello](hello)         | A JSON API: routing, middleware, configuration, a service provider, a console command     |
| [guestbook](guestbook) | Server-rendered forms: validation, sessions, flash messages, uploads, CSRF, rate limiting |

## Running them

Until Mimar's first release the examples run against the framework's `main` branch, checked out in `framework/` (git-ignored):

```bash
git clone https://github.com/mimarjs/examples.git
cd examples
git clone https://github.com/mimarjs/framework.git framework
pnpm --dir framework install --ignore-workspace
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

`pnpm check` runs Biome and type-checks every example.

## License

MIT. See [LICENSE](LICENSE).
