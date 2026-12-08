/** Stored as the ZDL ordinal values: VISA(1), MASTERCARD(2). */
export const PaymentMethodType = {
  VISA: 1,
  MASTERCARD: 2,
} as const;

export type PaymentMethodType = (typeof PaymentMethodType)[keyof typeof PaymentMethodType];

export type PaymentMethodTypeName = keyof typeof PaymentMethodType;

const namesByValue: Record<PaymentMethodType, PaymentMethodTypeName> = {
  [PaymentMethodType.VISA]: 'VISA',
  [PaymentMethodType.MASTERCARD]: 'MASTERCARD',
};

export function isPaymentMethodType(value: unknown): value is PaymentMethodType {
  return value === PaymentMethodType.VISA || value === PaymentMethodType.MASTERCARD;
}

export function paymentMethodTypeFromName(name: string): PaymentMethodType | undefined {
  if (name === 'VISA' || name === 'MASTERCARD') {
    return PaymentMethodType[name];
  }
  return undefined;
}

export function paymentMethodTypeName(value: PaymentMethodType): PaymentMethodTypeName {
  return namesByValue[value];
}
