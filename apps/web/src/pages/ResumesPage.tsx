import { JobProfileEditor } from '@/components/JobProfileEditor';
import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import { ResumePanel } from '@/components/ResumePanel';
import { resumesApi, type ResumeListItem } from '@/api';

export function ResumesPage() {
  const toast = useToast();
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    resumesApi.list()
      .then(items => { if (active) setResumes(items); })
      .catch(error => {
        if (active) toast(error instanceof Error ? error.message : 'Could not load saved resumes.', 'destructive');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey, toast]);

  return <section className="space-y-4">
    <PageHeader title="Resumes" description="Review and save resume text for your applications." />
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Saved resumes</h2>
      {loading ? (
        <div role="status" aria-label="Loading saved resumes" className="space-y-3">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : resumes.length === 0 ? (
        <EmptyState title="No resumes saved yet." description="Saved resumes and their linked application counts will appear here." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[28rem] text-left text-sm" aria-label="Saved resumes and linked application counts">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Resume</th>
                <th scope="col" className="w-56 px-4 py-3 text-right font-medium">Linked applications</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {resumes.map(resume => (
                <tr key={resume.id}>
                  <th scope="row" className="break-words px-4 py-3 font-medium">{resume.key}</th>
                  <td className="px-4 py-3 text-right tabular-nums">{resume.applicationCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
    <Card className="max-w-2xl"><ResumePanel onSaved={() => { setLoading(true); setRefreshKey(key => key + 1); }} /></Card>
    <JobProfileEditor />
  </section>;
}
