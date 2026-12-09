/** Máscaras de exibição/digitação. Todas são idempotentes e toleram null/undefined. */

type MaybeText = string | null | undefined;

export function digitsOnly(value: MaybeText): string {
  return (value ?? '').replace(/\D/g, '');
}

export function formatCnpj(value: MaybeText): string {
  return digitsOnly(value)
    .slice(0, 14)
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})/, '$1-$2');
}

export function formatCpf(value: MaybeText): string {
  return digitsOnly(value)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})/, '$1-$2');
}

/** Para digitação: limita a 11 dígitos e mascara progressivamente. */
export function formatTelefone(value: MaybeText): string {
  const digits = digitsOnly(value).slice(0, 11);
  if (digits.length <= 10) {
    return digits
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }
  return digits
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2');
}

/**
 * Para exibição de valores vindos da API: remove o DDI 55 quando o número tem
 * 12/13 dígitos (E.164) antes de mascarar. Não usar na digitação, pois 55 também é DDD.
 */
export function formatTelefoneDisplay(value: MaybeText): string {
  const digits = digitsOnly(value);
  const national =
    (digits.length === 12 || digits.length === 13) && digits.startsWith('55')
      ? digits.slice(2)
      : digits;
  return formatTelefone(national);
}

export function formatCep(value: MaybeText): string {
  const digits = digitsOnly(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export type PixKeyType = 'CPF' | 'CNPJ' | 'Email' | 'Telefone' | 'Aleatoria';

/**
 * Formata uma chave PIX conforme o tipo. `isTyping` evita remover o 55 inicial
 * enquanto o usuário digita (55 também é um DDD válido).
 */
export function formatPixKey(
  value: MaybeText,
  type: PixKeyType | null | undefined,
  isTyping = false,
): string {
  const text = (value ?? '').trim();
  switch (type) {
    case 'CPF':
      return formatCpf(text);
    case 'CNPJ':
      return formatCnpj(text);
    case 'Telefone':
      return isTyping ? formatTelefone(text) : formatTelefoneDisplay(text);
    default:
      return text;
  }
}
