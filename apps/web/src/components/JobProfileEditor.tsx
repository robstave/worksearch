import { useEffect, useState } from 'react';
import { matchApi, type JobProfile } from '@/api';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { PrivateMarkdown } from './PrivateMarkdown';
import { Skeleton } from './ui/skeleton';
import { useToast } from './ui/use-toast';

export function JobProfileEditor() {
  const toast = useToast();
  const [profile, setProfile] = useState<JobProfile>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    matchApi.profile().then(data => { if (active) setProfile(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (!profile) return;
    setBusy(true);
    try {
      setProfile(await matchApi.save(profile));
      toast('Job Profile saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save Job Profile.', 'destructive');
    } finally { setBusy(false); }
  }

  return <Card className="space-y-3">
    <h2 className="text-lg font-semibold">Job Profile</h2>
    <p className="text-sm text-muted-foreground">Describe your skills, gaps, target roles and preferences in Markdown.
      This optional profile is shared across your resumes. You can review and mask it before each match.</p>
    {failed ? <p role="alert">Could not load Job Profile. Reload to try again.</p> : !profile ?
      <Skeleton className="h-32" /> : <>
      <PrivateMarkdown id="job-profile" label="Job Profile" disabled={busy} value={profile.jobProfileMd}
        change={jobProfileMd => setProfile({ ...profile, jobProfileMd })} />
      <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save Job Profile'}</Button>
    </>}
  </Card>;
}
