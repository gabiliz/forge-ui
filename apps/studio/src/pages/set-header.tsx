import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

export function SetHeader({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children?: ReactNode;
}) {
  return (
    <div className="set-header">
      <h1>{name}</h1>
      <nav aria-label="Token set">
        <NavLink to={`/sets/${id}`} end>
          Edit
        </NavLink>
        <NavLink to={`/sets/${id}/history`}>History and releases</NavLink>
      </nav>
      <div className="row">{children}</div>
    </div>
  );
}
