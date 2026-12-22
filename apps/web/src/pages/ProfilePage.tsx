import { JobProfileEditor } from '@/components/JobProfileEditor';
import { useAuth } from '../auth';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export function ProfilePage() {
  const { user } = useAuth();
  return (
    <section className="space-y-4">
      <PageHeader title="Profile" />
      <Card>
        <dl className="space-y-4">
          <div><dt className="text-sm text-muted-foreground">Email</dt><dd className="break-all">{user?.email}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Role</dt><dd className="capitalize">{user?.role}</dd></div>
          <div><dt className="text-sm text-muted-foreground">Timezone</dt><dd>{user?.timezone || 'Not set'}</dd></div>
        </dl>
      </Card>
      <JobProfileEditor />
    </section>
  );
}
