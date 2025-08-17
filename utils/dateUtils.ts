
export const toYYYYMMDD = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export const getTodayYYYYMMDD = (): string => {
  return toYYYYMMDD(new Date());
};

export const addDays = (dateStr: string, days: number): string => {
  const date = new Date(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return toYYYYMMDD(date);
};
