// Match common North American numbers with an area code, including optional extensions.
const phone = /(?<![\w.+-])(?:\+?1[ .-]?)?(?:\([2-9]\d{2}\)[ ]?|[2-9]\d{2}[ .-]?)[2-9]\d{2}[ .-]?\d{4}(?:[ ]*(?:ext\.?|x)[ ]*\d{1,6})?(?![\w-]|\.\d)/gi;
const email = /[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}\b/gi;

export function scrubResume(text: string) {
  return text.replace(email, '[email]').replace(phone, '[phone]');
}
