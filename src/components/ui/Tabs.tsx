import "./Tabs.css";

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  value: T;
  options: TabOption<T>[];
  onChange: (value: T) => void;
}

/** Onglets « pilule » pour filtrer une liste. */
export function Tabs<T extends string>({ value, options, onChange }: TabsProps<T>) {
  return (
    <div className="tabs" role="tablist">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={opt.value === value}
          className={`tabs__tab ${opt.value === value ? "tabs__tab--active" : ""}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
          {opt.count !== undefined && <span className="tabs__count">{opt.count}</span>}
        </button>
      ))}
    </div>
  );
}
