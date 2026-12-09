/** Stored as the ZDL values: VISA(1), MASTERCARD(2). */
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
  return Object.values(PaymentMethodType).includes(value as PaymentMethodType);
}

export function paymentMethodTypeFromName(name: string): PaymentMethodType | undefined {
  if (Object.hasOwn(PaymentMethodType, name)) {
    return PaymentMethodType[name as PaymentMethodTypeName];
  }
  return undefined;
}

export function paymentMethodTypeName(value: PaymentMethodType): PaymentMethodTypeName {
  return namesByValue[value];
}
