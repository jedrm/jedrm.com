# jedrm.com

The source of my personal website.

## Run every check

```bash
docker build --output dist .
```

This type-checks, builds and tests the site in a container. The built site is
written to `dist/` only if everything passes.
