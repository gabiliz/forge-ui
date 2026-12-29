import { VisuallyHidden } from '@gabiliz/forge-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

export function SetHeader({
  id,
  name,
  view,
  children,
}: {
  id: string;
  name: string;
  /** Which of the set's pages this is. Both have the set's name as their heading. */
  view: string;
  children?: ReactNode;
}) {
  return (
    <div className="set-header">
      <h1>
        {name}
        <VisuallyHidden>: {view}</VisuallyHidden>
      </h1>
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
