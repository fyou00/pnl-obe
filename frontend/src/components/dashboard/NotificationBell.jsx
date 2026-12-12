import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../lib/followupApi.js';

function BellIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="w-[17px] h-[17px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 13.5H5a1 1 0 0 1-.8-1.6l1-1.3V8a4.8 4.8 0 0 1 9.6 0v2.6l1 1.3a1 1 0 0 1-.8 1.6Z" />
      <path d="M8.3 15.8a1.9 1.9 0 0 0 3.4 0" />
    </svg>
  );
}

function formatNotifTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function NotificationBell() {
  const { user, status } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState({ unread_count: 0, items: [] });
  const [loading, setLoading] = useState(false);
  const [busyAll, setBusyAll] = useState(false);

  const enabled =
    status === 'authenticated' &&
    (user?.role === 'Mahasiswa' || user?.role === 'Dosen');

  const fetchFeed = useCallback(async () => {
    if (!enabled) return;
    try {
      const data = await listNotifications({ limit: 25 });
      setFeed({
        unread_count: data?.unread_count || 0,
        items: data?.items || [],
      });
    } catch {
      // Abaikan error jaringan sesaat agar tidak mengganggu topbar
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    fetchFeed();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchFeed();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [enabled, fetchFeed]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!enabled) return null;

  const handleToggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      await fetchFeed();
      setLoading(false);
    }
  };

  const handleItemClick = async (item) => {
    setOpen(false);
    if (!item.dibaca) {
      setFeed((prev) => ({
        unread_count: Math.max(0, prev.unread_count - 1),
        items: prev.items.map((n) =>
          n.id === item.id ? { ...n, dibaca: true } : n,
        ),
      }));
      try {
        await markNotificationRead(item.id);
      } catch {
        fetchFeed();
      }
    }
    if (item.tautan) {
      navigate(item.tautan);
    }
  };

  const handleMarkAll = async () => {
    if (feed.unread_count === 0 || busyAll) return;
    setBusyAll(true);
    try {
      await markAllNotificationsRead();
      setFeed((prev) => ({
        unread_count: 0,
        items: prev.items.map((n) => ({ ...n, dibaca: true })),
      }));
    } catch {
      await fetchFeed();
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          feed.unread_count > 0
            ? `Notifikasi (${feed.unread_count} belum dibaca)`
            : 'Notifikasi'
        }
        aria-expanded={open}
        className="group relative loka-neu-btn w-[38px] h-[38px] rounded-[10px] inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15333A] focus-visible:ring-offset-2"
      >
        <span
          className={[
            'inline-flex items-center transition-colors',
            open || feed.unread_count > 0
              ? 'text-[#15333A]'
              : 'text-[#7A8C90] group-hover:text-[#15333A]',
          ].join(' ')}
        >
          <BellIcon />
        </span>
        {feed.unread_count > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#CC6E38] text-white text-[10px] font-bold leading-none inline-flex items-center justify-center tabular-nums shadow-sm">
            {feed.unread_count > 9 ? '9+' : feed.unread_count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Daftar notifikasi"
          className="absolute right-0 mt-2 w-[360px] max-w-[90vw] bg-white border border-[#E4DFD4] rounded-[12px] shadow-[0_16px_40px_rgba(28,25,23,0.14)] z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#EFECE4] flex items-center justify-between gap-2 bg-[#FAF8F3]/70">
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-semibold text-[#15333A]">
                Notifikasi
              </span>
              {feed.unread_count > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#F7EAE1] text-[#9A4213] text-[11px] font-semibold tabular-nums">
                  {feed.unread_count} baru
                </span>
              )}
            </div>
            {feed.unread_count > 0 && (
              <button
                type="button"
                disabled={busyAll}
                onClick={handleMarkAll}
                className="text-[11.5px] font-semibold text-[#1A5C4D] hover:underline cursor-pointer disabled:opacity-50"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#EFECE4]">
            {loading && feed.items.length === 0 ? (
              <p className="p-4 text-[12.5px] text-[#566B70]">
                Memuat notifikasi...
              </p>
            ) : feed.items.length === 0 ? (
              <p className="p-6 text-center text-[12.5px] text-[#7A8C90]">
                Belum ada notifikasi.
              </p>
            ) : (
              feed.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={[
                    'w-full text-left px-4 py-3 flex items-start gap-2.5 cursor-pointer transition-colors',
                    item.dibaca
                      ? 'bg-white hover:bg-[#FAF8F3]'
                      : 'bg-[#FDF6EB]/55 hover:bg-[#FDF6EB]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'mt-1.5 w-2 h-2 rounded-full shrink-0',
                      item.dibaca ? 'bg-transparent' : 'bg-[#CC6E38]',
                    ].join(' ')}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[#15333A] truncate">
                        {item.judul}
                      </span>
                      <span className="text-[10.5px] text-[#7A8C90] whitespace-nowrap shrink-0">
                        {formatNotifTime(item.created_at)}
                      </span>
                    </div>
                    <p className="text-[12px] leading-[17px] text-[#486065] mt-0.5 line-clamp-2">
                      {item.pesan}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
