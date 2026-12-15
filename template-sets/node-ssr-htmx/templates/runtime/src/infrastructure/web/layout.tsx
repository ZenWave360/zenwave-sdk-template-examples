import type { ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';
import { navigation } from '../../navigation.js';
import { assetVersion } from './assets.js';
import { FlashContext } from './html.js';

/**
 * htmx swaps 2xx only by default. Validation (422) and version conflict (409) responses
 * carry the re-rendered form, and other errors an error panel (retargeted to `main`),
 * so they are swapped too.
 * Indicator styles come from app.css, so htmx injects no inline style (CSP).
 */
const htmxConfig = JSON.stringify({
  includeIndicatorStyles: false,
  allowEval: false,
  allowScriptTags: false,
  responseHandling: [
    { code: '204', swap: false },
    { code: '[23]..', swap: true },
    { code: '409', swap: true, error: false },
    { code: '422', swap: true, error: false },
    { code: '[45]..', swap: true, error: true },
  ],
});

export function Layout(props: { title: string; children: ComponentChildren }) {
  const flash = useContext(FlashContext);
  return (
    <html lang="en" data-theme="corporate">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="htmx-config" content={htmxConfig} />
        <title>{props.title}</title>
        <link rel="stylesheet" href={`/assets/app.css?v=${assetVersion}`} />
        <script src={`/assets/htmx.min.js?v=${assetVersion}`} defer></script>
      </head>
      <body class="min-h-screen bg-base-200" hx-disabled-elt="find button[type='submit']">
        <header class="navbar bg-base-100 shadow-sm">
          <nav aria-label="Main">
            <ul class="menu menu-horizontal">
              {navigation.map((item) => (
                <li>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <main id="main" class="mx-auto max-w-5xl p-6">
          {flash && (
            <div
              role={flash.kind === 'error' ? 'alert' : 'status'}
              class={flash.kind === 'error' ? 'alert alert-error mb-4' : 'alert alert-success mb-4'}
            >
              {flash.message}
            </div>
          )}
          {props.children}
        </main>
      </body>
    </html>
  );
}
