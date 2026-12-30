import type { Product } from "./store";

export const departments = [
  {
    name: "Plataformas",
    icon: "streaming",
    categories: ["Streaming", "Música"],
    all: "Ver todas",
  },
  { name: "Cursos", icon: "cursos", categories: ["Cursos"], all: "Ver todos" },
  {
    name: "Herramientas",
    icon: "inteligencia-artificial",
    categories: ["IA", "Edición y diseño"],
    all: "Ver todas",
  },
  {
    name: "Recursos",
    icon: "recursos",
    categories: ["Recursos"],
    all: "Ver todos",
  },
] as const;

export type Department = (typeof departments)[number];

export function departmentFor(category: string) {
  return departments.find(
    (group) =>
      group.name === category || group.categories.some((c) => c === category),
  );
}

export function belongsTo(product: Product, filter: string) {
  return (
    filter === "Todos" ||
    product.category === filter ||
    departmentFor(product.category)?.name === filter
  );
}
