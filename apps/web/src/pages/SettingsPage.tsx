import { useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { authApi, mcpTokensApi, type McpToken } from '../api';
import { Button } from '../components/ui/button';

import { useToast } from '@/components/ui/use-toast';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';

const COMMON_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Phoenix', label: 'Arizona (no DST)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Anchorage', label: 'Alaska Time (AKT)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time (HST)' },
  { value: 'America/Toronto', label: 'Toronto' },
  { value: 'America/Vancouver', label: 'Vancouver' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET)' },
  { value: 'Europe/Madrid', label: 'Madrid (CET)' },
  { value: 'Europe/Rome', label: 'Rome (CET)' },
  { value: 'Europe/Amsterdam', label: 'Amsterdam (CET)' },
  { value: 'Europe/Brussels', label: 'Brussels (CET)' },
  { value: 'Europe/Vienna', label: 'Vienna (CET)' },
  { value: 'Europe/Zurich', label: 'Zurich (CET)' },
  { value: 'Europe/Stockholm', label: 'Stockholm (CET)' },
  { value: 'Europe/Oslo', label: 'Oslo (CET)' },
  { value: 'Europe/Copenhagen', label: 'Copenhagen (CET)' },
  { value: 'Europe/Helsinki', label: 'Helsinki (EET)' },
  { value: 'Europe/Athens', label: 'Athens (EET)' },
  { value: 'Europe/Istanbul', label: 'Istanbul (TRT)' },
  { value: 'Europe/Moscow', label: 'Moscow (MSK)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Asia/Bangkok', label: 'Bangkok (ICT)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Asia/Hong_Kong', label: 'Hong Kong (HKT)' },
  { value: 'Asia/Shanghai', label: 'Shanghai (CST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Seoul', label: 'Seoul (KST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
  { value: 'Australia/Melbourne', label: 'Melbourne (AEST)' },
  { value: 'Australia/Brisbane', label: 'Brisbane (AEST)' },
  { value: 'Australia/Perth', label: 'Perth (AWST)' },
  { value: 'Pacific/Auckland', label: 'Auckland (NZST)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
];

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const [timezone, setTimezone] = useState(user?.timezone || 'America/New_York');
  const [saving, setSaving] = useState(false);
  const [tokens, setTokens] = useState<McpToken[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [permission, setPermission] = useState<'read' | 'write'>('read');
  const [newToken, setNewToken] = useState<string | null>(null);
  const [tokenBusy, setTokenBusy] = useState(false);
  const toast = useToast();

  const refreshTokens = async () => setTokens(await mcpTokensApi.list());
  useEffect(() => {
    refreshTokens().catch((err) => toast(err instanceof Error ? err.message : 'Failed to load MCP tokens', 'destructive'));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updatedUser = await authApi.updateProfile({ timezone });
      setUser(updatedUser);
      toast('Settings saved successfully', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save settings', 'destructive');
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = timezone !== user?.timezone;

  const createToken = async () => {
    setTokenBusy(true);
    try {
      const created = await mcpTokensApi.create({ name: tokenName.trim(), permission });
      setNewToken(created.token);
      setTokenName('');
      await refreshTokens();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create MCP token', 'destructive');
    } finally {
      setTokenBusy(false);
    }
  };

  const revokeToken = async (id: string) => {
    setTokenBusy(true);
    try {
      await mcpTokensApi.revoke(id);
      await refreshTokens();
      toast('MCP token revoked', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to revoke MCP token', 'destructive');
    } finally {
      setTokenBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Settings" className="mb-4" />
      <Card>
        <h2 className="text-lg font-semibold text-foreground mb-4 text-left">Timezone</h2>
        <div className="space-y-4">
          <div>
            <Label htmlFor="timezone" className="mb-2">
              Select your timezone
            </Label>
            <Select id="timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </Select>
            <p className="mt-2 text-sm text-muted-foreground text-left">
              Current time in {timezone}:{' '}
              <span className="text-foreground">
                {new Date().toLocaleString('en-US', { timeZone: timezone })}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-3 pt-4">
            <Button
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className="min-h-10"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
            {hasChanges && (
              <span className="text-sm text-warning">You have unsaved changes</span>
            )}
          </div>
        </div>
      </Card>
      <Card className="mt-4">
        <h2 className="text-lg font-semibold text-foreground mb-2 text-left">MCP Tokens</h2>
        <p className="text-sm text-muted-foreground mb-4 text-left">
          Create a bearer token for a trusted MCP client connecting to your private WorkSearch server. Tokens expire after 30 days.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <Label htmlFor="mcp-token-name" className="mb-2">Token name</Label>
            <input id="mcp-token-name" value={tokenName} onChange={(e) => setTokenName(e.target.value)} maxLength={80}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-foreground" placeholder="Laptop Codex" />
          </div>
          <div>
            <Label htmlFor="mcp-token-permission" className="mb-2">Access</Label>
            <Select id="mcp-token-permission" value={permission} onChange={(e) => setPermission(e.target.value as 'read' | 'write')}>
              <option value="read">Read only</option>
              <option value="write">Read and write</option>
            </Select>
          </div>
          <Button onClick={createToken} disabled={tokenBusy || !tokenName.trim()}>Generate token</Button>
        </div>
        {newToken && (
          <div className="mt-4 rounded-md border border-warning/40 bg-warning/5 p-3 text-left">
            <p className="mb-2 text-sm font-medium">Copy this token now. It will not be shown again.</p>
            <code className="block break-all text-sm">{newToken}</code>
            <div className="mt-3 flex gap-2">
              <Button onClick={() => navigator.clipboard.writeText(newToken).then(() => toast('Token copied', 'success')).catch(() => toast('Could not copy token', 'destructive'))}>Copy token</Button>
              <Button onClick={() => setNewToken(null)}>Done</Button>
            </div>
          </div>
        )}
        <div className="mt-5 space-y-3">
          {tokens.length === 0 ? <p className="text-sm text-muted-foreground">No MCP tokens yet.</p> : tokens.map((token) => (
            <div key={token.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-left">
              <div>
                <div className="font-medium">{token.name} <span className="text-xs text-muted-foreground">({token.permission})</span></div>
                <div className="text-xs text-muted-foreground">
                  Created {new Date(token.createdAt).toLocaleDateString()} · Expires {new Date(token.expiresAt).toLocaleDateString()} · {token.revokedAt ? 'Revoked' : new Date(token.expiresAt) <= new Date() ? 'Expired' : 'Active'}
                </div>
              </div>
              {!token.revokedAt && new Date(token.expiresAt) > new Date() &&
                <Button disabled={tokenBusy} onClick={() => revokeToken(token.id)}>Revoke</Button>}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
