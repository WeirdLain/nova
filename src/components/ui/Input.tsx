import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";
import "./Input.css";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: IconName;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, icon, hint, className = "", id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={`field ${className}`}>
      {label && (
        <label className="field__label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className={`field__control ${icon ? "field__control--icon" : ""}`}>
        {icon && <Icon name={icon} size={16} className="field__icon" />}
        <input ref={ref} id={inputId} className="field__input" {...rest} />
      </div>
      {hint && <p className="field__hint">{hint}</p>}
    </div>
  );
});
