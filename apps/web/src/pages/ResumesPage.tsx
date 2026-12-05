import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';

export function ResumesPage() {
  return (
    <section className="space-y-4">
      <PageHeader title="Resumes" description="Keep your latest resume handy for your next application." />
      <Card className="max-w-2xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Latest resume</h2>
          <Badge>Coming soon</Badge>
        </div>
        <EmptyState title="No resume added yet" description="This space will hold your latest resume. Uploading and viewing will be added in a future update." />
      </Card>
    </section>
  );
}
