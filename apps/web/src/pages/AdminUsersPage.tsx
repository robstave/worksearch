import { useEffect, useState } from 'react';
import { adminApi, type AdminUser } from '@/api';
import { useAuth } from '@/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RowActions, RowAction } from '@/components/ui/row-actions';
import { PencilIcon, TrashIcon } from '@/components/ui/icons';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useConfirmDialog } from '@/components/ui/use-confirm-dialog';
import { useToast } from '@/components/ui/use-toast';
import { UserEditor, type Editor } from './AdminUsersPage/UserEditor';

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { requestConfirmation, confirmationDialog } = useConfirmDialog();
  const toast = useToast();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    let active = true;
    adminApi.listUsers()
      .then(result => { if (active) setUsers(result); })
      .catch(cause => {
        if (!active) return;
        const message = cause instanceof Error ? cause.message : 'Failed to load users';
        setLoadError(message);
        toast(message, 'destructive');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [toast]);

  async function clearData(user: AdminUser) {
    if (!await requestConfirmation({
      title: `Clear data for ${user.email}?`,
      description: `Permanently delete ${user.companiesCount} companies, ${user.applicationsCount} applications, and all job boards, tags, and transitions. The user account will be kept.`,
      confirmLabel: 'Clear All Data',
    })) return;
    try {
      await adminApi.clearUserData(user.id);
      setUsers(previous => previous.map(item => item.id === user.id
        ? { ...item, companiesCount: 0, applicationsCount: 0, jobBoardsCount: 0 } : item));
      toast(`All data cleared for ${user.email}`, 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'Failed to clear user data', 'destructive');
    }
  }

  async function deleteUser(user: AdminUser) {
    if (user.id === currentUser?.id) return;
    if (!await requestConfirmation({ title: `Delete user "${user.email}"?`, description: 'This will permanently delete the user and ALL their data.' })) return;
    try {
      await adminApi.deleteUser(user.id);
      setUsers(previous => previous.filter(item => item.id !== user.id));
      toast('User deleted successfully', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'Failed to delete user', 'destructive');
    }
  }

  function actions(user: AdminUser) {
    return <RowActions label={`Actions for ${user.email}`}>
      <RowAction onSelect={() => setEditor({ mode: 'edit', user })}><PencilIcon />Edit user</RowAction>
      <RowAction onSelect={() => setEditor({ mode: 'password', user })}><span aria-hidden="true">⚿</span>Set password</RowAction>
      <RowAction destructive onSelect={() => clearData(user)}><TrashIcon />Clear data</RowAction>
      <RowAction destructive disabled={user.id === currentUser?.id} onSelect={() => deleteUser(user)}><TrashIcon />Delete user</RowAction>
    </RowActions>;
  }

  const roleBadge = (user: AdminUser) => <Badge variant={user.role === 'admin' ? 'destructive' : user.role === 'aiuser' ? 'info' : 'secondary'}>{user.role}</Badge>;
  const emailLabel = (user: AdminUser) => <span className="break-all">{user.email}{user.id === currentUser?.id && ' (you)'}</span>;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <PageHeader title="User Administration" />
      <Button className="min-h-10" onClick={() => setEditor({ mode: 'add' })}>+ Add User</Button>
    </div>
    {loading ? <div role="status" aria-label="Loading users"><Skeleton className="h-24" /></div>
      : loadError ? <p role="alert">{loadError}</p>
      : users.length === 0 ? <EmptyState title="No users found" />
      : <>
        <div className="space-y-3 lg:hidden">{users.map(user =>
          <Card key={user.id} className="space-y-2">
            <div className="font-medium">{emailLabel(user)}</div>{roleBadge(user)}
            <p className="text-sm text-muted-foreground">{user.companiesCount} companies · {user.applicationsCount} applications</p>
            <p className="text-sm text-muted-foreground">Created {new Date(user.createdAt).toLocaleDateString()}</p>
            {actions(user)}
          </Card>)}</div>
        <div className="hidden overflow-x-auto rounded-lg border lg:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted"><tr>{['Email', 'Role', 'Companies', 'Applications', 'Created', 'Actions'].map(title =>
              <th key={title} scope="col" className="p-3">{title}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{users.map(user => <tr key={user.id}>
              <td className="p-3">{emailLabel(user)}</td><td className="p-3">{roleBadge(user)}</td>
              <td className="p-3">{user.companiesCount}</td><td className="p-3">{user.applicationsCount}</td>
              <td className="p-3">{new Date(user.createdAt).toLocaleDateString()}</td><td className="p-3">{actions(user)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}
    {confirmationDialog}
    {editor && <UserEditor editor={editor} onClose={() => setEditor(null)} onSaved={saved =>
      setUsers(previous => editor.mode === 'add' ? [...previous, saved] : previous.map(user => user.id === saved.id ? saved : user))} />}
  </section>;
}
