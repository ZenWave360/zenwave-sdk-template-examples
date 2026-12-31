# exact-spa-customer: a SPA in Exact/Contract, behaviour apart from views

Experiment of 2026-12-31, kept in the branch `experiment/2026-12-31-exact-contract-spa-customer-behavior-apart-from-views`. It is not in `main`.

## What we were trying to find out

ZenWave generates backends from a ZDL model. We want full-stack apps that can be made fast, so that a product owner can try the model on a real screen, and thrown away or generated again when the model changes. The questions were:

1. **Can we generate how a SPA behaves without touching how it looks?** Then the model can change and the screens that somebody designed stay. **Yes.**
2. **Is Contract a good language for it?** It is new, strictly typed, and a language of today should work well with coding agents. **Promising.** The compiler found real mistakes and the app is tested without a browser. It is still version 0.1.0.

Only the SPA is here. The REST API is a mock made from the OpenAPI of the model.

**Next step, when Exact is more stable:** a ZenWave template set that writes `behavior/` from the model. [DECISIONS.md](DECISIONS.md) has what could be generated, what was hard, and what to look at again.

## What it is

A hand-written single-page app for the model [customer](../../models/customer), with the user interface in Contract, the language of [Exact](https://github.com/expo/exact) (by Expo). It is a reference to judge whether ZenWave could generate such a frontend. It is not a template set. What we learned is in [DECISIONS.md](DECISIONS.md).

It has a customer list (search, pages, table or cards), a detail page, one form to create and edit (1 to 5 addresses, up to 3 payment methods), and delete with confirmation. There is no backend here. The API is a mock that Prism makes from `models/customer/openapi.yml`.

The project is in `reference/` and not in `showcase/`, because `./clean.sh showcase` deletes every project there and this one cannot be generated again.

## Folders

| Path | Who changes it |
|---|---|
| `app.contract`, `app.ts`, `behavior/`, `app.test.contract`, `tests/`, `mock/` | A generator could write them. No visual decisions. |
| `views/`, `app.forma` | The project. How it looks. No HTTP and no rules. |

Every file is hand-written today, except `behavior/openapi-types.ts` (`npm run gen:types`).

## Versions

The only tag of Exact (`exact2-final`) is of its previous generation, so we pin a commit: `expo/exact` `d5c604989562967559e73cfab9a3b2094f4d3c0c` (2026-12-31, `exact 0.1.0`). It needs Rust 1.100.1, Bun 1.4.5, and esbuild 0.28.2 with TypeScript 7.0.2. On Windows it also needs clang (we used LLVM 23.1.7) and the C++ tools of Visual Studio. The npm packages are pinned in `package-lock.json`. Prism brings `@scarf/scarf`, which sends usage data when it is installed. `package.json` and `.npmrc` turn that off.

## Exact, already built (the owner's computer)

Exact has no Windows binaries, so we built it. The build, with all it needs except the C++ tools of Visual Studio, is packed in:

`C:/Users/ivangsa/workspace/bin/exact-toolchain/exact-0.1.0-d5c6049-windows-x64.tar.zst` (1.1 GB)

It is only on that computer, not in git. To use it again (Git Bash):

```bash
cd C:/Users/ivangsa/workspace/bin/exact-toolchain
/c/Windows/System32/tar.exe -xf exact-0.1.0-d5c6049-windows-x64.tar.zst     # the tar of Windows, not the one of Git Bash
source env.sh                                                               # in each new shell
exact --version
```

The folder can be moved: `env.sh` finds its own place. On another computer, build it as below.

## Build Exact from source (Git Bash, Windows)

Everything goes in one folder, `X`. Nothing is installed globally. The first build took about 45 minutes on a busy machine.

1. Put `rustup-init.exe`, Bun 1.4.5 (`bun-windows-x64`) and LLVM 23.1.7 (`clang+llvm-...-windows-msvc`) in `X`, from their official pages, and verify their checksums.
2. Run:

```bash
export X=C:/tools/exact XU=$(cygpath -u C:/tools/exact)
export RUSTUP_HOME=$X/rustup CARGO_HOME=$X/cargo CC_x86_64_pc_windows_msvc=clang-cl
export EXACT_ROOT=$X/exact EXACT_TS_TOOLS_DIR=$X/ts-tools
export PATH="$XU/llvm/bin:$XU/cargo/bin:$XU/bin/bin:$XU/bun/bun-windows-x64:$PATH"

$X/rustup-init.exe -y --no-modify-path --default-toolchain none --profile minimal
git clone -c core.autocrlf=false https://github.com/expo/exact $X/exact
cd $X/exact && git checkout d5c604989562967559e73cfab9a3b2094f4d3c0c
rustup toolchain install
bun install --frozen-lockfile
cargo install --locked --path cli --root $X/bin

mkdir -p $X/ts-tools/esbuild-0.28.2-tsc-7.0.2 && cd $X/ts-tools/esbuild-0.28.2-tsc-7.0.2
echo '{}' > package.json
npm install --ignore-scripts --save-exact @esbuild/win32-x64@0.28.2 @typescript/typescript-win32-x64@7.0.2
mkdir bin && cp node_modules/@esbuild/win32-x64/esbuild.exe bin/
cp -r node_modules/@typescript/typescript-win32-x64/lib lib
```

Keep the clone: the builds read files from it. Set the `export` lines in each new shell.

## Run

```bash
npm ci
npm run mock                                       # shell 1: the API, http://127.0.0.1:4010
export API_BASE_URL=http://127.0.0.1:4010          # shell 2
npm run build && npm run serve                     # http://127.0.0.1:8081
```

`API_BASE_URL` is read when the app is built. Without it the app calls `/api` on its own server. `dist/` is plain files. The server must answer `index.html` for unknown paths, so that a bookmarked page opens. `exact dev web` builds again on each change, on port 8765.

## Test

```bash
export API_BASE_URL=http://127.0.0.1:4010
npm run check          # Contract and TypeScript
npm test               # validations, and the app with no browser (exact test)
npm run build
BROWSER_PATH="C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe" npm run test:browser
```

The browser tests start the mock and the web server themselves, so stop yours first.

## What the mock cannot show

Prism keeps no state. It checks each request against the contract and answers an example:

- A customer that you create, edit or delete does not change in the list. You always see the same four customers.
- Search and paging send the right request, but the answer is always the same page.
- After a create you go to customer 1, the example.

The browser tests check the requests that the app sends. For errors they ask Prism for a status (`Prefer: code=409`).

The OpenAPI file has no examples and no error answers, and it asks for credentials. `mock/overlay.yml` adds the first two and removes the third in a copy, `target/openapi.mock.yml`. The original is not changed.
