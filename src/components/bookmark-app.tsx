"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type Bookmark = {
  id: string;
  title: string;
  url: string;
  user_id: string;
  created_at: string;
};

export function BookmarkApp() {
  const supabase = useMemo<SupabaseClient | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }
    return createClient();
  }, []);
  const [session, setSession] = useState<Session | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBookmarks = useCallback(
    async (userId: string) => {
      if (!supabase) {
        return;
      }

      const { data, error: queryError } = await supabase
        .from("bookmarks")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (queryError) {
        setError(queryError.message);
        return;
      }

      setError(null);
      setBookmarks((data ?? []) as Bookmark[]);
    },
    [supabase],
  );

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;

    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) {
        return;
      }

      setSession(data.session);
      if (data.session) {
        await loadBookmarks(data.session.user.id);
      } else {
        setBookmarks([]);
      }
      setLoading(false);
    };

    void init();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        if (nextSession) {
          void loadBookmarks(nextSession.user.id);
        } else {
          setBookmarks([]);
        }
      },
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadBookmarks, supabase]);

  useEffect(() => {
    if (!session || !supabase) {
      return;
    }

    const channel = supabase
      .channel(`bookmarks-${session.user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookmarks",
          filter: `user_id=eq.${session.user.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const inserted = payload.new as Bookmark;
            setBookmarks((current) =>
              current.some((item) => item.id === inserted.id)
                ? current
                : [inserted, ...current],
            );
          }

          if (payload.eventType === "UPDATE") {
            const updated = payload.new as Bookmark;
            setBookmarks((current) =>
              current.map((item) => (item.id === updated.id ? updated : item)),
            );
          }

          if (payload.eventType === "DELETE") {
            const removed = payload.old as Bookmark;
            setBookmarks((current) =>
              current.filter((item) => item.id !== removed.id),
            );
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [session, supabase]);

  const handleLogin = async () => {
    if (!supabase) {
      return;
    }

    setError(null);

    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (authError) {
      setError(authError.message);
    }
  };

  const handleLogout = async () => {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
  };

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!session || !supabase) {
      setError("You must be logged in to add bookmarks.");
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();

    if (!trimmedTitle || !trimmedUrl) {
      setError("Title and URL are required.");
      return;
    }

    const withProtocol = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    let normalizedUrl = withProtocol;
    try {
      normalizedUrl = new URL(withProtocol).toString();
    } catch {
      setError("Please enter a valid URL.");
      return;
    }

    setSaving(true);
    setError(null);

    const { data, error: insertError } = await supabase
      .from("bookmarks")
      .insert({
        title: trimmedTitle,
        url: normalizedUrl,
        user_id: session.user.id,
      })
      .select("*")
      .single();

    setSaving(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setTitle("");
    setUrl("");

    if (data) {
      const bookmark = data as Bookmark;
      setBookmarks((current) =>
        current.some((item) => item.id === bookmark.id)
          ? current
          : [bookmark, ...current],
      );
    }
  };

  const handleDelete = async (id: string) => {
    if (!session || !supabase) {
      return;
    }

    const { error: deleteError } = await supabase
      .from("bookmarks")
      .delete()
      .eq("id", id)
      .eq("user_id", session.user.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setBookmarks((current) => current.filter((item) => item.id !== id));
  };

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-4xl items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600">Loading...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-4xl p-6 md:p-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Smart Bookmark App
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Private bookmarks with Google login and realtime sync
            </p>
          </div>

          {session ? (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Log out
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogin}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              Continue with Google
            </button>
          )}
        </div>

        {session ? (
          <>
            <p className="mb-4 text-xs text-slate-500">{session.user.email}</p>

            <form onSubmit={handleAdd} className="mb-6 grid gap-3 md:grid-cols-3">
              <input
                type="text"
                placeholder="Bookmark title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-300 transition focus:ring-2"
              />
              <input
                type="text"
                placeholder="https://example.com"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-300 transition focus:ring-2"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-sky-300"
              >
                {saving ? "Saving..." : "Add Bookmark"}
              </button>
            </form>

            <ul className="space-y-3">
              {bookmarks.map((bookmark) => (
                <li
                  key={bookmark.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {bookmark.title}
                    </p>
                    <a
                      href={bookmark.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate text-sm text-sky-700 underline decoration-sky-300 underline-offset-2"
                    >
                      {bookmark.url}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(bookmark.id)}
                    className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>

            {bookmarks.length === 0 && (
              <p className="text-sm text-slate-500">
                No bookmarks yet. Add your first one above.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-600">
            Sign in with Google to create and manage private bookmarks.
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
