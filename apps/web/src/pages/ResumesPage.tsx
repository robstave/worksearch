import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ResumePanel } from '@/components/ResumePanel';

export function ResumesPage() {
  return <section className="space-y-4">
    <PageHeader title="Resumes" description="Review and save resume text for your applications." />
    <Card className="max-w-2xl"><ResumePanel /></Card>
  </section>;
}
