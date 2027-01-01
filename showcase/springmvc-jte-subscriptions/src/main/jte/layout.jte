@import com.example.subscriptions.adapters.ui.LayoutModel
@import gg.jte.Content
@param LayoutModel layout
@param String title
@param Content content
<!DOCTYPE html>
<html lang="en" data-theme="nord">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="htmx-config" content='{"includeIndicatorStyles": false, "allowEval": false, "allowScriptTags": false, "responseHandling": [{"code": "204", "swap": false}, {"code": "[23]..", "swap": true}, {"code": "[45]..", "swap": true, "error": true}]}' />
    <title>${title}</title>
    <link rel="stylesheet" href="/css/app.css" />
    <script src="/webjars/htmx.org/dist/htmx.min.js" defer></script>
  </head>
  <body class="min-h-screen bg-base-200" hx-boost="true" hx-disabled-elt="find button[type='submit']" hx-headers="${layout.hxHeaders()}">
    <header class="navbar bg-base-100 shadow-sm">
      <nav aria-label="Main" class="flex-1">
        <ul class="menu menu-horizontal">
          @for(var link : layout.nav())
            <li><a href="${link.path()}">${link.label()}</a></li>
          @endfor
        </ul>
      </nav>
      <form action="/logout" method="post">
        @template.components.csrf(layout = layout)
        <button type="submit" class="btn btn-ghost btn-sm">Log out</button>
      </form>
    </header>
    <div class="mx-auto max-w-5xl p-6">
      @if(layout.message() != null)
        <div role="status" class="alert alert-success mb-4">${layout.message()}</div>
      @endif
      @if(layout.error() != null)
        <div role="alert" class="alert alert-error mb-4">${layout.error()}</div>
      @endif
      <main id="main">${content}</main>
    </div>
  </body>
</html>
