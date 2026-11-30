export const validAuraColor = (value?: string) =>
  typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : undefined;
