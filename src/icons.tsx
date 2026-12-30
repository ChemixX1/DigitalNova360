import type { Department } from "./catalog";

const sections = {
  "/": "tienda",
  "/billetera": "billetera",
  "/mis-compras": "pedidos",
  "/comunidad": "comunidad",
  "/foro": "foro",
  "/soporte": "soporte",
  "/ayuda": "ayuda",
  "/panel": "avisos",
  "/favoritos": "favoritos",
  avisos: "avisos",
} as const;

type IconName =
  | "edicion"
  | "musica"
  | Department["icon"]
  | (typeof sections)[keyof typeof sections];

export function NovaIcon({
  name,
  className = "",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <img
      className={"nova-icon " + className}
      src={"/iconos/" + name + ".svg"}
      width="48"
      height="48"
      alt=""
      aria-hidden="true"
      draggable="false"
    />
  );
}

export function SectionIcon({ path }: { path: string }) {
  const name = Object.hasOwn(sections, path)
    ? sections[path as keyof typeof sections]
    : "tienda";
  return <NovaIcon name={name} />;
}
