import { useState, type FormEvent } from 'react';
import { adminApi, type AdminUser } from '@/api';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';

export type Editor = { mode: 'add' } | { mode: 'edit' | 'password'; user: AdminUser };

export function UserEditor({ editor, onClose, onSaved }: {
  editor: Editor;
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
}) {
  const user = editor.mode === 'add' ? undefined : editor.user;
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<AdminUser['role']>(user?.role ?? 'user');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  const title = editor.mode === 'add' ? 'Add New User' : editor.mode === 'edit' ? 'Edit User' : 'Set Password';
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (editor.mode !== 'edit' && !password.trim()) {
      setError('Password is required');
      return;
    }
    setBusy(true);
    try {
      if (editor.mode === 'add') {
        onSaved(await adminApi.createUser({ email: email.trim(), role, password }));
        toast('User created successfully', 'success');
      } else if (editor.mode === 'edit') {
        onSaved({ ...editor.user, ...await adminApi.updateUser(editor.user.id, { email: email.trim() || undefined, role }) });
        toast('User updated successfully', 'success');
      } else {
        await adminApi.setPassword(editor.user.id, password);
        toast(`Password updated for ${editor.user.email}`, 'success');
      }
      onClose();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Failed to save user';
      setError(message);
      toast(message, 'destructive');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="mb-4 break-words text-lg font-semibold">{title}{user && ` · ${user.email}`}</DialogTitle>
        <form className="space-y-4" onSubmit={save}>
          {editor.mode !== 'password' && <div>
            <Label htmlFor="admin-email">Email</Label>
            <Input id="admin-email" type="email" value={email} required={editor.mode === 'add'}
              onChange={event => setEmail(event.target.value)} />
          </div>}
          {editor.mode !== 'edit' && <div>
            <Label htmlFor="admin-password">{user ? 'New Password' : 'Password'}</Label>
            <Input id="admin-password" type="password" autoComplete="new-password" required minLength={6}
              placeholder="Min 6 characters" value={password} onChange={event => setPassword(event.target.value)} />
          </div>}
          {editor.mode !== 'password' && <div>
            <Label htmlFor="admin-role">Role</Label>
            <Select id="admin-role" value={role} onChange={event => setRole(event.target.value as AdminUser['role'])}>
              <option value="user">User</option><option value="aiuser">AI User</option><option value="admin">Admin</option>
            </Select>
          </div>}
          {error && <p role="alert" className="text-sm text-foreground">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} className="min-h-10" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy} className="min-h-10">
              {editor.mode === 'add' ? 'Create User' : editor.mode === 'edit' ? 'Save Changes' : 'Set Password'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
