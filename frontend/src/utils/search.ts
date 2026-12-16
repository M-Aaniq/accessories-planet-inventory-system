export const matchesSearchTerms = (query: string, ...values: Array<string | null | undefined>) => {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  return values.some(value => {
    const searchable = value?.toLowerCase() || '';
    return terms.every(term => searchable.includes(term));
  });
};
