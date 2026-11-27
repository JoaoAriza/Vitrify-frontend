/** Mesmas regras do backend (PasswordPolicy.java). */
export const PASSWORD_MIN_LENGTH = 12

/** Limite do BCrypt: só os primeiros 72 bytes contam. Em UTF-8, acento vale 2. */
export const PASSWORD_MAX_BYTES = 72

/** Conta caracteres de verdade (emoji = 1), não unidades UTF-16. */
export function charCount(value: string): number {
  return [...value].length
}

export function utf8Bytes(value: string): number {
  return new TextEncoder().encode(value).length
}
