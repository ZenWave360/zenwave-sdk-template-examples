# UI conventions for ZDL template sets

What a server-rendered or client UI can derive from a ZDL model, and a naming convention that works across frameworks. Read this before writing a UI template set for a new stack.

This is a middle-of-the-road convention, not a rule. Each section says what the examples in this repo do (**our choice**) and what other teams may reasonably choose instead. A set that follows the identifiers and the file-ownership split gets the rest (i18n, tests, Figma handoff) almost for free. Status: the identifiers, i18n bundles, generated UI tests and the `views` option are proposals; the sets here do not implement them yet.

## 1. What the model gives you

No UI-specific syntax is needed. Everything comes from what the ZDL already says:

| ZDL | UI |
|---|---|
| entity / aggregate root | list page (search, paging) and detail page |
| service method with an input (`createX(XInput)`, `updateX(id, XInput)`) | form |
| method with `id` and an input that is not the entity (`cancelOrder(id, CancelInput)`) | action on the detail page: button, plus a form if the input has fields |
| method with `id` and no input | action button with confirmation |
| `@transition(from: ..., to: ...)` on a method or aggregate command | action button shown only when the current state is one of `from` |
| `@paginated`, `Page`/list return types | pager |
| field type, enum | control kind (text, number, date, checkbox, select) |
| validations (`required`, `min/max`, `minlength/maxlength`, `pattern`) | constraint attributes, error messages, negative test cases |
| array of embedded/value object fields | repeatable rows (fieldset), bounds from validations |
| `@naturalId` | URL key instead of the technical id |

The server stays the authority: the UI hides actions the state does not allow, the service still rejects them.

## 2. Identifiers

Every form, control, collection and action gets an id derived from the model. Ids are far more stable than labels: they survive translations, copy changes and a full page redesign.

Grammar (kebab-case segments, joined by `.`):

| Element | Id | Example |
|---|---|---|
| form of a method | `<service>.<method>` | `customer-service.create-customer` |
| control | `<method>.<field>` | `create-customer.email` |
| nested / collection row | `<method>.<field>[<i>].<field>` | `create-customer.addresses[0].street` |
| control error | `<control id>.error` | `create-customer.email.error` |
| action (non-CRUD method) | `<service>.<method>` | `order-service.cancel-order` |
| transition button | `<entity>.transition.<method>` | `order.transition.cancel-order` |
| list page / row | `<entity>.list`, `<entity>.row[<id>]` | `customer.list` |
| list column / search field | `<entity>.list.<field>`, `<entity>.search.<field>` | `customer.search.name` |

**Our choice:** render the id as `data-testid` (Playwright's `getByTestId` default; Testing Library and Cypress have equivalents). The HTML `id`/`name` attributes keep following the framework's binding rules (`addresses[0].street` for Spring, etc.).

Alternatives: a project-specific attribute (`data-zw`), or only HTML `id`s. Whatever the attribute, keep the grammar.

## 3. Labels and i18n

**Our choice:** no labels in the ZDL. The default text is the humanized name (`paymentMethodType` → "Payment method type"). Translations live in message bundles, keyed by the ids of section 2:

```properties
create-customer.email=Email
create-customer.email.error.required=Email is required
order-service.cancel-order=Cancel order
order-service.cancel-order.confirm=Cancel this order?
```

Two bundles per locale:

- **generated** (`messages_generated.properties`, `en.generated.json`...): regenerated on every run, contains every key with the humanized text. New fields appear here automatically.
- **team** (`messages.properties`, `en.json`...): written by people, never touched by the generator, wins over the generated one (Spring `MessageSource` basenames in that order, i18next/Intl fallbacks, etc.).

So a renamed field shows up as a missing translation in the team bundle, not as a broken page.

Alternative: `@label("...")` annotations on fields and methods, for teams that want the default text in the model. The keys stay the same.

## 4. File ownership

Three kinds of UI files, and the generator treats each differently:

| Kind | Examples | Regenerated? |
|---|---|---|
| **contract** | form objects / view models, mappers, generated i18n bundle, id constants, generated UI tests | always (`overwrite: true`) |
| **scaffold** | pages (list, form, detail), layout | once (`overwrite: false`), then owned by the team or the agent |
| **runtime** | components (input, select, field error, pager), CSS, static assets | raw copies, `overwrite: false` |

`overwrite: false` only checks the target path. Once the team, the agent or a Figma handoff moves or renames a page, the generator would scaffold a fresh copy at the old path. To say "the UI pages are ours now", a set exposes an option:

```yaml
# zenwave options of the project
views: scaffold   # default: scaffold missing pages
# views: off      # never generate pages or layout; contracts, bundles and tests still regenerate
```

Every scaffolded file starts with a header comment saying it was generated once and is owned by the project, and how to turn scaffolding off. Contract files say "regenerated, do not edit".

Alternative: an opt-out per entity or service (`@ui(skip)`, or a list in the options) for mixed projects.

## 5. Generated UI tests

Generated from the model, regenerated every run, so they check whatever the agent or the designer did to the pages:

- locate by id (section 2), never by CSS structure or text;
- check accessibility explicitly, since id lookup no longer does: the control has an accessible name (`toHaveAccessibleName()`), errors are linked with `aria-describedby`, actions are buttons;
- cases derived from the model:
  - create with valid data, then the detail shows the values;
  - one negative case per validation, with the error on its field;
  - collection bounds (add/remove rows);
  - per transition: the button exists only in the `from` states and leads to the `to` state;
  - search and paging.

They do not cover visual layout, flows the model does not describe, or micro-interactions.

## 6. Design (Figma) handoff

Order:

1. **Design system first** (tokens and components), independent of the model. Map tokens to the theme (Tailwind/daisyUI, CSS variables) and Figma components to the set's runtime components, once.
2. **ZDL generates the pages**, already using those components, with the ids of section 2.
3. **Page frames last**: the agent restyles and rearranges each page to match its Figma frame, keeping ids and bindings. Naming Figma layers with the same ids makes the mapping mechanical. The generated tests catch what the redesign breaks. Then switch `views: off` (section 4).

For product discovery, Figma may come before the model: what it finds (commands, states, transitions) goes into the ZDL, and from there the order above applies.

## 7. Checklist for a new UI set

- [ ] Derivations of section 1 that apply to the stack.
- [ ] Ids of section 2 on every form, control, error, action and list.
- [ ] Generated i18n bundle keyed by id, team bundle wins.
- [ ] Contract / scaffold / runtime split, scaffold headers, `views` option.
- [ ] Generated UI tests located by id, with accessibility checks.
- [ ] Record any deviation from this convention in the example's `DECISIONS.md`.
