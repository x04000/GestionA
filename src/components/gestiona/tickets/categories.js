export const defaultCategories = [
  { id: "cat-food", label: "food", color: "#16a34a" },
  { id: "cat-home", label: "home", color: "#f97316" },
  { id: "cat-tech", label: "tech", color: "#6366f1" },
  { id: "cat-fashion", label: "clothes", color: "#db2777" },
  { id: "cat-health", label: "health", color: "#0891b2" },
  { id: "cat-other", label: "other", color: "#64748b" },
];

/** Built-in categories are translated; custom ones keep the name given. */
export const listCategories = (t, custom) => [
  ...defaultCategories.map((category) => ({
    ...category,
    name: t(`tickets.categories.${category.label}`),
  })),
  ...custom,
];
