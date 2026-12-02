import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeading({ icon: Icon, title, description, children }: {
  icon: LucideIcon; title: string; description: string; children?: ReactNode;
}) {
  return <div className="page-heading">
    <div className="heading-identity">
      <span className="icon-tile heading-icon"><Icon size={23} aria-hidden="true" /></span>
      <div><h1>{title}</h1><p>{description}</p></div>
    </div>
    {children}
  </div>;
}
