# jedrm.com

The source of my personal website.

## Run every check

```bash
docker build --output dist .
```

This lints, type-checks, builds and tests the site in a container. The built
site is written to `dist/` only if everything passes.

## Code review

Claude comments on every pull request opened from this repository. Its comments
are advice and never block merging.

It signs in with the `CLAUDE_CODE_OAUTH_TOKEN` secret, which lasts one year. To
renew it:

```bash
claude setup-token
gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo jedrm/jedrm.com
```
