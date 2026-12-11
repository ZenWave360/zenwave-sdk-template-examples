/** Field messages keyed by issue path (`name`, `addresses.0.street`). */
export type FieldErrors = Readonly<Record<string, string>>;

export const noErrors: FieldErrors = {};

export function fieldErrors(issues: ReadonlyArray<{ path: string; message: string }>): FieldErrors {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    errors[issue.path] ??= issue.message;
  }
  return errors;
}

/** Element id for a field name: `addresses.0.street` -> `addresses-0-street`. */
export function fieldId(name: string): string {
  return name.replaceAll('.', '-');
}

/** `paymentMethods.1.cardNumber` -> `Payment methods 2 card number`. */
export function pathLabel(path: string): string {
  const words = path
    .split('.')
    .map((segment) => (/^\d+$/.test(segment) ? String(Number(segment) + 1) : segment))
    .join(' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type FieldProps = {
  name: string;
  label: string;
  value: string;
  errors: FieldErrors;
  required?: boolean;
  disabled?: boolean;
};

/** `type`: `text` (default), `date` or `number`. */
export function TextField(
  props: FieldProps & { maxLength?: number; pattern?: string; type?: 'text' | 'date' | 'number' },
) {
  const id = fieldId(props.name);
  const error = props.errors[props.name];
  return (
    <div class="mb-3">
      <label class="label mb-1" for={id}>
        {props.label}
      </label>
      <input
        id={id}
        name={props.name}
        // Preact types `type` as a union of attribute sets; the cast keeps one input element
        type={(props.type ?? 'text') as 'text'}
        value={props.value}
        required={props.required}
        disabled={props.disabled}
        maxLength={props.maxLength}
        pattern={props.pattern}
        class={error ? 'input input-error w-full' : 'input w-full'}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} class="mt-1 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function SelectField(
  props: FieldProps & { options: ReadonlyArray<{ value: string; label: string }> },
) {
  const id = fieldId(props.name);
  const error = props.errors[props.name];
  return (
    <div class="mb-3">
      <label class="label mb-1" for={id}>
        {props.label}
      </label>
      <select
        id={id}
        name={props.name}
        required={props.required}
        disabled={props.disabled}
        class={error ? 'select select-error w-full' : 'select w-full'}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        <option value="">Choose…</option>
        {props.options.map((option) => (
          <option value={option.value} selected={option.value === props.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${id}-error`} class="mt-1 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextAreaField(props: FieldProps & { maxLength?: number }) {
  const id = fieldId(props.name);
  const error = props.errors[props.name];
  return (
    <div class="mb-3">
      <label class="label mb-1" for={id}>
        {props.label}
      </label>
      <textarea
        id={id}
        name={props.name}
        required={props.required}
        disabled={props.disabled}
        maxLength={props.maxLength}
        rows={4}
        class={error ? 'textarea textarea-error w-full' : 'textarea w-full'}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        {props.value}
      </textarea>
      {error && (
        <p id={`${id}-error`} class="mt-1 text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** `PENDING_PAYMENT` -> `Pending payment`. */
export function stateLabel(state: string): string {
  const words = state.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The @lifecycle state of an aggregate. */
export function StatusBadge(props: { state: string }) {
  return (
    <span class="badge badge-primary badge-lg" data-testid="status">
      {stateLabel(props.state)}
    </span>
  );
}

/** Announced summary of every issue, each linking to its field when there is one. */
export function ErrorSummary(props: { errors: FieldErrors; message?: string }) {
  const entries = Object.entries(props.errors);
  if (entries.length === 0 && !props.message) {
    return null;
  }
  return (
    <div role="alert" class="alert alert-error mb-4">
      <div>
        {props.message && <p class="font-bold">{props.message}</p>}
        {entries.length > 0 && (
          <ul class="list-disc pl-5">
            {entries.map(([path, message]) => (
              <li>
                <a class="link" href={`#${fieldId(path)}`}>
                  {pathLabel(path)}: {message}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export type SortState = { field: string; direction: 'asc' | 'desc' } | undefined;

/** Column header that toggles sorting by `field`; `href` builds the list URL for a sort. */
export function SortableHeader(props: {
  label: string;
  field: string;
  sort: SortState;
  href: (sort: string) => string;
  target: string;
}) {
  const active = props.sort?.field === props.field ? props.sort.direction : undefined;
  const next = active === 'asc' ? 'desc' : 'asc';
  const url = props.href(`${props.field},${next}`);
  return (
    <th
      scope="col"
      aria-sort={active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : undefined}
    >
      <a
        class="link link-hover"
        href={url}
        hx-get={url}
        hx-target={props.target}
        hx-push-url="true"
      >
        {props.label}
        {active === 'asc' ? ' ▲' : active === 'desc' ? ' ▼' : ''}
      </a>
    </th>
  );
}

/** Previous/next links and "Page n of m". `number` is zero-based. */
export function Pager(props: {
  number: number;
  totalPages: number;
  href: (page: number) => string;
  target: string;
}) {
  const last = Math.max(props.totalPages, 1);
  const link = (page: number, label: string, rel: string) => {
    if (page < 0 || page >= props.totalPages) {
      return (
        <span class="join-item btn btn-disabled" aria-disabled="true">
          {label}
        </span>
      );
    }
    const url = props.href(page);
    return (
      <a
        class="join-item btn"
        rel={rel}
        href={url}
        hx-get={url}
        hx-target={props.target}
        hx-push-url="true"
      >
        {label}
      </a>
    );
  };
  return (
    <nav aria-label="Pagination" class="join mt-4">
      {link(props.number - 1, 'Previous', 'prev')}
      <span class="join-item btn btn-ghost pointer-events-none">
        Page {props.number + 1} of {last}
      </span>
      {link(props.number + 1, 'Next', 'next')}
    </nav>
  );
}
