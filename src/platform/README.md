# Platform files

What differs between the browser build and the Node build. `#platform/<name>` (package.json "imports") is
`platform/browser/<name>.ts` in browsers and `platform/node/<name>.ts` in Node, so each build only contains its own
platform's code, and its type declarations only that platform's API. Each pair exports the same names.

One file per place in the SDK that differs, importing what that place needs, so modules load in the same order as
they would without the split.
