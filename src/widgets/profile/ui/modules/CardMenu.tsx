import DropdownMenu, { type DropdownMenuItem } from "@/shared/ui/DropdownMenu";

interface CardMenuProps {
  items: DropdownMenuItem[];
  position: { x: number; y: number } | null;
  onClose: () => void;
}

export function CardMenu({ items, position, onClose }: CardMenuProps) {
  if (items.length === 0) return null;

  return (
    <DropdownMenu
      trigger={<span />}
      items={items}
      open={position !== null}
      onOpenChange={(open) => (open ? undefined : onClose())}
      position={position}
      solid
    />
  );
}
