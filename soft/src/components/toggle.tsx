/** 入・切を切り替えるスイッチ。入っているときは朱色の地にして、つまみを右に寄せる。 */
export function Toggle({
  checked,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  /** 読み上げ用の名前。 */
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-[1.5em] w-[2.9em] shrink-0 cursor-pointer rounded-full border-[0.12em] border-ink transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-40 ${checked ? "bg-accent" : "bg-shade"}`}
    >
      <span
        className="absolute top-1/2 left-[0.14em] size-[1em] rounded-full border-[0.1em] border-ink bg-white shadow-[0_0.08em_0_var(--color-ink)] transition-transform duration-200"
        style={{ transform: `translate(${checked ? "1.38em" : "0"}, -50%)` }}
      />
    </button>
  );
}
