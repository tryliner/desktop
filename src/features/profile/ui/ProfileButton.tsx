import { useRef, useState } from "react";
import { useTranslation } from "@/languages";
import { UserAvatar } from "@/shared/ui";
import { useAuthStore } from "@/features/auth/store/authStore";
import ProfileModal from "./ProfileModal";

const ROUND = { borderRadius: "50%" };

export default function ProfileButton() {
  const { t } = useTranslation();
  const current = useAuthStore((state) => state.user);
  const lastUser = useRef(current);
  if (current) lastUser.current = current;
  const user = current ?? lastUser.current;
  const [open, setOpen] = useState(false);
  if (!user) return null;

  return (
    <>
      <button
        type="button"
        aria-label={t("profile.title")}
        onClick={() => setOpen(true)}
        className="flex size-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-0 bg-transparent p-0 transition-transform duration-100 select-none active:scale-[0.96]"
      >
        <UserAvatar user={user} size={40} style={ROUND} />
      </button>
      <ProfileModal
        open={open}
        onClose={() => setOpen(false)}
        profileRef={user.id}
      />
    </>
  );
}
