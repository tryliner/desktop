interface EmptyModuleProps {
  title: string;
  message: string;
}

export function EmptyModule({ title, message }: EmptyModuleProps) {
  return (
    <section className="relative isolate flex size-full flex-col gap-2 overflow-hidden rounded-[7px] bg-[rgb(119_119_119/0.05)] p-[13px]">
      <h3 className="m-0 truncate text-[20px] leading-[24px] font-[600] tracking-[-1px] text-white/80">
        {title}
      </h3>
      <p className="m-0 text-[14px] leading-[18px] font-[500] text-white/50">
        {message}
      </p>
    </section>
  );
}
