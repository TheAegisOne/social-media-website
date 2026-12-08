import React, { useEffect, useState } from 'react';
import { Instagram, Link2, ShieldCheck, Unlink } from 'lucide-react';
import { getAuthHeader, saveInstagramConnection } from '../../lib/firestoreService';
import type { InstagramConnection, UserProfile } from '../../types/domain';

interface InstagramConnectPanelProps {
  user: UserProfile;
}

interface MetaStatus {
  configured: boolean;
  redirectUri: string;
  requiredPermissions: string[];
}

export const InstagramConnectPanel: React.FC<InstagramConnectPanelProps> = ({ user }) => {
  const [metaStatus, setMetaStatus] = useState<MetaStatus | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const conn = user.instagramConnection;

  useEffect(() => {
    fetch('/api/instagram/status')
      .then((r) => r.json())
      .then((d: MetaStatus) => setMetaStatus(d))
      .catch(() => setMetaStatus(null));
  }, []);

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (!event.origin.endsWith('.run.app') && !event.origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'META_OAUTH_SUCCESS' && event.data?.payload) {
        try {
          const payload = event.data.payload as InstagramConnection;
          await saveInstagramConnection(user.uid, payload);
          setMessage(`Connected official Instagram Professional account @${payload.igUsername}.`);
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to save Instagram connection.');
        } finally {
          setConnecting(false);
        }
      } else if (event.data?.type === 'META_OAUTH_ERROR') {
        setError(event.data?.payload?.error || 'Meta OAuth connection failed.');
        setConnecting(false);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [user.uid]);

  const handleConnectMeta = async () => {
    setConnecting(true);
    setError(null);
    setMessage(null);
    try {
      const headers = await getAuthHeader();
      const resp = await fetch('/api/instagram/auth-url', { headers });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        throw new Error(data.error || 'Meta OAuth is not configured on the server.');
      }
      const popup = window.open(data.url, 'meta_oauth_popup', 'width=620,height=720');
      if (!popup) {
        throw new Error('Popup blocked by browser. Allow popups for this site to sign in with Meta.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch Meta OAuth.');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await saveInstagramConnection(user.uid, { connected: false });
      setMessage('Disconnected Instagram account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <p className="text-xs font-medium text-cyan-400">
          Instagram Analytics Department · Official Meta OAuth Only
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">
          Instagram Professional Account &amp; Insights
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          SocialPilot AI uses official Meta OAuth and never collects Instagram passwords. Real
          analytics appear only when officially authorized by Meta.
        </p>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-white/10 bg-[#0D1426] p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Instagram className="h-5 w-5 text-cyan-400" />
              <div>
                <h2 className="text-base font-semibold text-white">
                  {conn?.connected ? `@${conn.igUsername}` : 'Not Connected'}
                </h2>
                <p className="text-xs text-slate-400">
                  {conn?.connected
                    ? `Facebook Page: ${conn.pageName} · Last synced ${conn.lastSyncedAt ? new Date(conn.lastSyncedAt).toLocaleString() : 'recently'}`
                    : 'Connect an Instagram Professional account linked to a Facebook Page.'}
                </p>
              </div>
            </div>

            {conn?.connected ? (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-950/30"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Disconnect</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={connecting}
                onClick={handleConnectMeta}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>{connecting ? 'Opening Meta OAuth...' : 'Connect via Meta OAuth'}</span>
              </button>
            )}
          </div>

          {conn?.connected ? (
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
              {[
                ['Followers', conn.followersCount],
                ['Total Media', conn.mediaCount],
                ['28-Day Reach', conn.reach28d],
                ['28-Day Impressions', conn.impressions28d],
                ['28-Day Profile Views', conn.profileViews28d],
              ].map(([label, val]) => (
                <div
                  key={label as string}
                  className="rounded-lg border border-white/10 bg-[#080C17] p-3"
                >
                  <div className="text-[11px] text-slate-400">{label as string}</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                    {typeof val === 'number' ? val.toLocaleString() : 'Unavailable'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-white/[0.06] bg-[#080C17] p-4 text-xs leading-relaxed text-slate-400">
              No analytics data is shown until your Instagram Professional account is officially
              connected. SocialPilot AI strictly refuses to display fabricated follower counts or
              invented reach numbers.
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0D1426] p-5 text-xs lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-purple-400" />
            <span>Official Meta OAuth Configuration</span>
          </div>
          <div className="text-slate-400">
            Server OAuth Credentials:{' '}
            <strong className={metaStatus?.configured ? 'text-emerald-400' : 'text-amber-300'}>
              {metaStatus?.configured ? 'Configured' : 'Awaiting META_APP_ID & META_APP_SECRET'}
            </strong>
          </div>
          {metaStatus?.redirectUri && (
            <div>
              <div className="text-slate-400">OAuth Callback URI (Register in Meta App):</div>
              <div className="mt-1 break-all rounded-lg border border-white/10 bg-[#080C17] p-2 font-mono text-[11px] text-cyan-300">
                {metaStatus.redirectUri}
              </div>
            </div>
          )}
          <div>
            <div className="text-slate-400">Requested Meta Permissions:</div>
            <ul className="mt-1 space-y-1 font-mono text-[11px] text-slate-300">
              {(metaStatus?.requiredPermissions || [
                'instagram_basic',
                'instagram_content_publish',
                'instagram_manage_insights',
                'pages_show_list',
                'pages_read_engagement',
              ]).map((perm) => (
                <li key={perm}>• {perm}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
