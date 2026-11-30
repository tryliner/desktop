import { useState, type ReactNode } from "react";
import { EyeCloseLine, EyeLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import DropdownMenu from "@/shared/ui/DropdownMenu";

export function SidebarVisibilityMenu({
  shown,
  onChange,
  children,
}: {
  shown: boolean;
  onChange: (shown: boolean) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    null,
  );

  return (
    <div
      className="relative"
      onContextMenu={(event) => {
        event.preventDefault();
        setPosition({ x: event.clientX, y: event.clientY });
      }}
    >
      {children}
      {/* out of the flow: the inline anchor would otherwise add a text line under the card */}
      <div className="absolute left-0 top-0 h-0 w-0">
        <DropdownMenu
          trigger={<span />}
          items={[
            {
              id: "sidebar-visibility",
              label: t(shown ? "library.sidebar.hide" : "library.sidebar.show"),
              icon: shown ? <EyeCloseLine size={15} /> : <EyeLine size={15} />,
              onClick: () => onChange(!shown),
            },
          ]}
          open={position !== null}
          onOpenChange={(open) => (open ? undefined : setPosition(null))}
          position={position}
        />
      </div>
    </div>
  );
}
