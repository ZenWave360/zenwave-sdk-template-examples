// REGENERABLE. From the validations of zenwave-model.zdl. Do not edit.
// In TypeScript because of `pattern`: Contract has no regular expressions.
type Violation = { field: string; code: string };
type Text = { required?: boolean; maxlength?: number; pattern?: RegExp };
type Draft = {
  name: string;
  email: string;
  addresses: { street: string; city: string }[];
  paymentMethods: { type: string; cardNumber: string }[];
};

function text(field: string, value: string, rule: Text): Violation[] {
  if (value.trim() === "") return rule.required ? [{ field, code: "required" }] : [];
  if (rule.maxlength !== undefined && value.length > rule.maxlength) return [{ field, code: "maxlength" }];
  if (rule.pattern !== undefined && !rule.pattern.test(value)) return [{ field, code: "pattern" }];
  return [];
}

function size(field: string, length: number, min: number, max: number): Violation[] {
  if (length < min) return [{ field, code: "minlength" }];
  return length > max ? [{ field, code: "maxlength" }] : [];
}

export function validateCustomer(customer: Draft): Violation[] {
  return [
    ...text("name", customer.name, { required: true, maxlength: 254 }),
    ...text("email", customer.email, { required: true, maxlength: 254, pattern: /^[^@]+@[^\s@]+\.[^\s@]+$/ }),
    ...size("addresses", customer.addresses.length, 1, 5),
    ...customer.addresses.flatMap((address, i) => [
      ...text(`addresses[${i}].street`, address.street, { required: true, maxlength: 254 }),
      ...text(`addresses[${i}].city`, address.city, { required: true, maxlength: 254 }),
    ]),
    ...size("paymentMethods", customer.paymentMethods.length, 0, 3),
    ...customer.paymentMethods.flatMap((method, i) =>
      text(`paymentMethods[${i}].cardNumber`, method.cardNumber, { required: true }),
    ),
  ];
}
