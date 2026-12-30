import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  Check,
  ChevronDown,
  Moon,
  Sun,
  ArrowDownWideNarrow,
} from "lucide-react";
import { SectionIcon } from "./icons";
import { useShop } from "./store";
export function ShopMenu() {
  const { go, toggleTheme, theme } = useShop();
  const links = [
    ["Mis compras", "/mis-compras"],
    ["Billetera", "/billetera"],
    ["Favoritos", "/favoritos"],
    ["Soporte", "/soporte"],
    ["Centro de ayuda", "/ayuda"],
  ] as const;
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger>
        Más
        <ChevronDown size={15} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="floating"
          align="start"
          sideOffset={4}
          collisionPadding={12}
        >
          {links.map(([name, url]) => (
            <Menu.Item key={name} onSelect={() => go(url)}>
              <SectionIcon path={url} />
              {name}
            </Menu.Item>
          ))}
          <Menu.Separator />
          <Menu.Item onSelect={toggleTheme}>
            {theme === "dark" ? <Sun /> : <Moon />}Tema{" "}
            {theme === "dark" ? "claro" : "oscuro"}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
export function OrderMenu({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        className={"order-trigger" + (value !== "Destacados" ? " on" : "")}
        title={"Ordenar productos por " + value}
        aria-label={"Ordenar productos por " + value}
      >
        <ArrowDownWideNarrow />
        <span>{value}</span>
        <ChevronDown />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          className="floating"
          sideOffset={9}
          align="end"
          collisionPadding={14}
        >
          <Menu.Label>Ordenar por</Menu.Label>
          <Menu.RadioGroup value={value} onValueChange={onChange}>
            {[
              "Destacados",
              "Más vendidos",
              "Precio de menor a mayor",
              "Precio de mayor a menor",
            ].map((s) => (
              <Menu.RadioItem value={s} key={s}>
                {s}
                <Menu.ItemIndicator>
                  <Check />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
