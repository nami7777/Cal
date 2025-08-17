
export const normalizeToEan13 = (code: string): string => {
  // Normalize UPC-A (12 digits) to EAN-13 by left-padding with a 0
  if (code.length === 12) {
    return `0${code}`;
  }
  return code;
};
