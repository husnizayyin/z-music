export function SectionDividerTicks() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex w-full max-w-[1200px] items-center justify-between border-x border-[var(--p-rail)]"
    >
      <span className="absolute -left-[4px] h-[7px] w-[7px] before:absolute before:top-[3px] before:left-0 before:h-px before:w-[7px] before:bg-[var(--p-muted)]/45 after:absolute after:top-0 after:left-[3px] after:h-[7px] after:w-px after:bg-[var(--p-muted)]/45" />
      <div className="h-px w-full bg-[var(--p-border)]" />
      <span className="absolute -right-[4px] h-[7px] w-[7px] before:absolute before:top-[3px] before:left-0 before:h-px before:w-[7px] before:bg-[var(--p-muted)]/45 after:absolute after:top-0 after:left-[3px] after:h-[7px] after:w-px after:bg-[var(--p-muted)]/45" />
    </div>
  );
}
