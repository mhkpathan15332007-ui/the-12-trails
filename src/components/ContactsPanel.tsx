import React, { useEffect, useState, useCallback } from 'react';
import { User } from 'firebase/auth';
import { Search, Users, Check, Send, RefreshCw, LogOut, AlertCircle } from 'lucide-react';
import {
  fetchGoogleContacts,
  getCachedAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from '../services/googleAuth';
import { GoogleContactItem, Language, PlayerProfile } from '../types/game';
import { t } from '../i18n/translations';
import { soundEngine } from '../services/audio';

interface ContactsPanelProps {
  lang: Language;
  profile: PlayerProfile | null;
  completedCount: number;
  goldCoins: number;
  challengedContacts: string[];
  onMarkChallenged: (resourceName: string) => void;
}

export const ContactsPanel: React.FC<ContactsPanelProps> = ({
  lang,
  profile,
  completedCount,
  goldCoins,
  challengedContacts,
  onMarkChallenged,
}) => {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [contacts, setContacts] = useState<GoogleContactItem[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const loadContacts = useCallback(async (accessToken: string) => {
    setLoadingContacts(true);
    setContactsError(null);
    try {
      const list = await fetchGoogleContacts(accessToken);
      setContacts(list);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'UNAUTHORIZED') {
        setNeedsAuth(true);
        setToken(null);
      } else {
        setContactsError(t(lang, 'contactsError'));
      }
    } finally {
      setLoadingContacts(false);
    }
  }, [lang]);

  useEffect(() => {
    const existingToken = getCachedAccessToken();
    const unsub = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        loadContacts(accessToken);
      },
      () => {
        if (!existingToken) {
          setUser(null);
          setToken(null);
          setNeedsAuth(true);
          setIsCheckingAuth(false);
        }
      }
    );
    return unsub;
  }, [loadContacts]);

  const handleLogin = async () => {
    soundEngine.playClick();
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsAuth(false);
      await loadContacts(res.accessToken);
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    soundEngine.playClick();
    await googleSignOut();
    setUser(null);
    setToken(null);
    setContacts([]);
    setNeedsAuth(true);
  };

  const handleChallengeContact = async (contact: GoogleContactItem) => {
    soundEngine.playClick();
    const playerLabel = profile ? `${profile.name} (${profile.id})` : 'Explorer';
    const inviteText = `I challenge you in The 12 Trials! My Player ID: ${playerLabel} · Trials Cleared: ${completedCount}/12 · Gold Coins: ${goldCoins}. Can you beat The Final Trial?`;

    try {
      await navigator.clipboard.writeText(inviteText);
    } catch {
      // Clipboard may be unavailable in restricted contexts; still record invite state
    }

    onMarkChallenged(contact.resourceName);
    setCopiedMsg(`${t(lang, 'contactsCopiedToast')} ${contact.name}`);
    window.setTimeout(() => setCopiedMsg(null), 2600);
  };

  const filteredContacts = contacts.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.email && c.email.toLowerCase().includes(q))
    );
  });

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-amber-500 shrink-0" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {t(lang, 'contactsSectionTitle')}
          </h3>
        </div>

        {!needsAuth && user && (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
              {user.displayName || user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t(lang, 'contactsSignOutBtn')}
            </button>
          </div>
        )}
      </div>

      {isCheckingAuth ? (
        <div className="py-6 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          {t(lang, 'contactsLoading')}
        </div>
      ) : needsAuth ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t(lang, 'contactsSignedOutDesc')}
          </p>

          {authNotice && (
            <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authNotice}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isLoggingIn}
            onClick={handleLogin}
            className="gsi-material-button"
          >
            <div className="gsi-material-button-state" />
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span className="gsi-material-button-contents">Sign in with Google</span>
            </div>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(lang, 'contactsSearchPlaceholder')}
                className="w-full ps-9 pe-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <button
              type="button"
              onClick={() => token && loadContacts(token)}
              disabled={loadingContacts}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingContacts ? 'animate-spin' : ''}`} />
              {t(lang, 'contactsRetryBtn')}
            </button>
          </div>

          {copiedMsg && (
            <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              {copiedMsg}
            </div>
          )}

          {loadingContacts ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : contactsError ? (
            <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-3 text-sm text-rose-700 dark:text-rose-300">
              <span>{contactsError}</span>
              <button
                type="button"
                onClick={() => token && loadContacts(token)}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t(lang, 'contactsRetryBtn')}
              </button>
            </div>
          ) : filteredContacts.length === 0 ? (
            <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
              {t(lang, 'contactsEmpty')}
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {filteredContacts.map((contact) => {
                const isChallenged = challengedContacts.includes(contact.resourceName);
                return (
                  <div
                    key={contact.resourceName}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white dark:bg-slate-900"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {contact.photoUrl ? (
                        <img
                          src={contact.photoUrl}
                          alt={contact.name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center text-xs font-bold shrink-0">
                          {contact.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {contact.name}
                        </div>
                        {contact.email && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {contact.email}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleChallengeContact(contact)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isChallenged
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      }`}
                    >
                      {isChallenged ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {t(lang, 'contactsChallengedLabel')}
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          {t(lang, 'contactsChallengeBtn')}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
