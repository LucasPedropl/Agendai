/**
 * ASP.NET devolve `errors` em formatos incompatíveis:
 * ModelState → `{ campo: ["msg"] }`
 * Identity (`ConfirmEmailAsync`) → `[{ code, description }]`
 * `Object.entries` + `val.join` no array do Identity explode (`val` é objeto).
 */
export function formatApiErrorPayload(
  errorData: unknown,
  fallback = 'Erro na operação',
): string {
  if (typeof errorData === 'string' && errorData.trim()) {
    return errorData.trim();
  }
  if (!errorData || typeof errorData !== 'object') {
    return fallback;
  }

  const record = errorData as Record<string, unknown>;
  const identityMessage = translateIdentityErrors(record.errors);
  if (identityMessage) return identityMessage;
  const fromErrors = formatErrorsField(record.errors);
  const envelope =
    pickNonEmptyString(record.message) ||
    pickNonEmptyString(record.error) ||
    pickNonEmptyString(record.detail) ||
    pickNonEmptyString(record.title);

  if (fromErrors && isIdentityInvalidToken(fromErrors)) {
    return 'Este link é inválido ou já expirou. Peça um novo e-mail.';
  }

  if (envelope && fromErrors && envelope !== fromErrors) {
    if (envelope === 'Erro ao confirmar e-mail.') {
      return fromErrors;
    }
    return `${envelope} ${fromErrors}`;
  }

  return envelope || fromErrors || fallback;
}

/** Códigos do ASP.NET Identity cuja `description` vem em inglês. */
const IDENTITY_ERROR_MESSAGES: Record<string, string> = {
  PasswordMismatch: 'A senha atual está incorreta.',
  PasswordTooShort: 'A senha precisa ter pelo menos 8 caracteres.',
  PasswordRequiresNonAlphanumeric: 'A senha precisa ter pelo menos um símbolo.',
  PasswordRequiresDigit: 'A senha precisa ter pelo menos um número.',
  PasswordRequiresUpper: 'A senha precisa ter pelo menos uma letra maiúscula.',
  PasswordRequiresLower: 'A senha precisa ter pelo menos uma letra minúscula.',
  DuplicateEmail: 'Este e-mail já está cadastrado.',
};

/**
 * Se todos os itens de `errors` forem códigos do Identity conhecidos, devolve a tradução —
 * mais específica que o envelope genérico ("Senha atual incorreta ou nova senha inválida.").
 */
function translateIdentityErrors(errors: unknown): string {
  if (!Array.isArray(errors) || errors.length === 0) return '';
  const messages: string[] = [];
  for (const item of errors) {
    const code = item && typeof item === 'object' ? (item as { code?: unknown }).code : undefined;
    const message = typeof code === 'string' ? IDENTITY_ERROR_MESSAGES[code] : undefined;
    if (!message) return '';
    if (!messages.includes(message)) messages.push(message);
  }
  return messages.join(' ');
}

function formatErrorsField(errors: unknown): string {
  if (!errors) return '';
  if (Array.isArray(errors)) {
    return errors.map(formatSingleError).filter(Boolean).join(' | ');
  }
  if (typeof errors === 'object') {
    return Object.entries(errors as Record<string, unknown>)
      .map(([key, val]) => {
        const text = formatErrorValue(val);
        return text ? `${key}: ${text}` : key;
      })
      .join(' | ');
  }
  if (typeof errors === 'string') return errors;
  return '';
}

function formatErrorValue(val: unknown): string {
  if (Array.isArray(val)) {
    return val.map(formatSingleError).filter(Boolean).join(', ');
  }
  if (typeof val === 'string') return val;
  return formatSingleError(val);
}

function formatSingleError(item: unknown): string {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return '';
  const record = item as Record<string, unknown>;
  if (typeof record.description === 'string' && record.description.trim()) {
    return record.description.trim();
  }
  if (typeof record.code === 'string' && record.code.trim()) {
    return record.code.trim();
  }
  return '';
}

function pickNonEmptyString(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function isIdentityInvalidToken(text: string): boolean {
  return /invalid\s*token/i.test(text);
}
