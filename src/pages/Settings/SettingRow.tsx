import type { ReactNode } from "react";

interface SettingRowProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

/** Une ligne de réglage : intitulé + explication à gauche, contrôle à droite. */
export function SettingRow({ title, description, children }: SettingRowProps) {
  return (
    <div className="setting-line">
      <div className="setting-line__label">
        <p className="setting-line__title">{title}</p>
        {description && <p className="setting-line__desc">{description}</p>}
      </div>
      {children !== undefined && <div className="setting-line__control">{children}</div>}
    </div>
  );
}

/** Regroupe plusieurs réglages sous un intitulé. */
export function SettingGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="setting-group">
      <h3 className="setting-group__title">{title}</h3>
      {children}
    </section>
  );
}
