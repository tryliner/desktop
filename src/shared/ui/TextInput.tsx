import { forwardRef } from "react";
import { cn } from "@/shared/lib";

export interface TextInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "size"
> {
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  size?: "default" | "sm";
  variant?: "default" | "transparent";
  hasError?: boolean;
}

const sizeClasses: Record<NonNullable<TextInputProps["size"]>, string> = {
  default: "h-[44px] px-[14px] text-label",
  sm: "h-[36px] px-[12px] text-body",
};

const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  (
    {
      icon,
      rightSlot,
      size = "default",
      variant = "default",
      hasError = false,
      className = "",
      disabled,
      ...props
    },
    ref,
  ) => {
    const isTransparent = variant === "transparent";
    const bgClass = hasError
      ? "!bg-red-500/[0.12]"
      : isTransparent
        ? "bg-transparent"
        : "bg-fill";

    const borderClass = hasError
      ? "!border-red-500/50"
      : isTransparent
        ? "border-black/15 dark:border-white/20 hover:border-black/25 dark:hover:border-white/35 focus-within:border-black/25 dark:focus-within:border-white/30"
        : "border-transparent";

    return (
      <div
        className={cn(
          "group flex items-center gap-[10px] rounded-item border transition-[background-color,border-color,box-shadow] duration-200",
          bgClass,
          borderClass,
          disabled && "opacity-50 pointer-events-none",
          sizeClasses[size],
          className,
        )}
      >
        {icon && <span className="shrink-0 text-text-secondary">{icon}</span>}
        <input
          ref={ref}
          disabled={disabled}
          className="w-full bg-transparent border-none p-0 text-[inherit] font-[400] text-text-primary placeholder:text-text-tertiary outline-none disabled:cursor-not-allowed [&::-ms-reveal]:hidden [&::-ms-clear]:hidden [&:-webkit-autofill]:shadow-[0_0_0_1000px_var(--bg-primary)_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:var(--text-primary)]"
          style={{
            letterSpacing: "0",
            lineHeight: "normal",
          }}
          {...props}
        />
        {rightSlot && (
          <div className="shrink-0 flex items-center">{rightSlot}</div>
        )}
      </div>
    );
  },
);

TextInput.displayName = "TextInput";

export default TextInput;
