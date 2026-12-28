import { categoryOrder, eventCategories, isEventCategory, legacyCategories } from "../app/data/eventCategories";

test("o catálogo possui Rolê e todas as categorias previstas com apresentação completa", () => {
  const added = ["role", "gastronomia", "natureza", "cultura", "cinema", "danca", "viagem", "outros", "mulheres"] as const;
  expect(eventCategories.role.label).toBe("Rolê");
  expect(new Set(categoryOrder).size).toBe(14);
  for (const category of [...legacyCategories, ...added]) {
    expect(isEventCategory(category)).toBe(true);
    expect(eventCategories[category]).toEqual(expect.objectContaining({ label: expect.any(String), icon: expect.any(String), color: expect.any(String), cover: expect.stringMatching(/^https:/) }));
  }
  expect(isEventCategory("nao-existe")).toBe(false);
});
