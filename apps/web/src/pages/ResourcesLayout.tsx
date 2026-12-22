import { NavLink, Outlet } from 'react-router-dom';

import { PageHeader } from '@/components/ui/page-header';

export function ResourcesLayout() {
  return (
    <div>
      <PageHeader title="Resources" className="mb-4" />
      <nav aria-label="Resources" className="flex flex-wrap gap-2 border-b border-border pb-4 mb-6">
        {[
          { to: '/job-boards', label: 'Job Boards' },
          { to: '/resources/resumes', label: 'Resumes' },
          { to: '/resources/notes', label: 'Notes' },
          { to: '/resources/interviews', label: 'Interviews' },
        ].map((tab) => <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) => `inline-flex min-h-10 items-center px-3 py-2 focus-visible:outline-ring rounded-md text-sm font-medium transition-colors ${
            isActive
              ? 'bg-secondary text-secondary-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          }`}
        >
          {tab.label}
        </NavLink>)}
      </nav>
      <Outlet />
    </div>
  );
}
