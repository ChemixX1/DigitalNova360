// Corre antes de pintar: con el tema oscuro la entrada no empieza con un destello blanco
try {
  document.documentElement.dataset.theme =
    localStorage.getItem("n360:tema") || "light";
} catch {
  // Sin permiso para guardar queda el claro
}
