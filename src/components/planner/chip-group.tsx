type Option<T> = { value: T; label: string };

type Props<T extends string | number> = {
  legend: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function ChipGroup<T extends string | number>({ legend, options, value, onChange }: Props<T>) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className="h-10 rounded border border-line-strong px-3 text-sm text-fg-2 transition-colors hover:border-fg hover:text-fg aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:font-medium aria-pressed:text-white"
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
