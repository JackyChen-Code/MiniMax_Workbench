import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Settings,
  MessageSquare,
  Volume2,
  AudioWaveform,
  Image,
  Video,
  Bot,
  Music,
  LayoutDashboard,
  FlaskConical,
  ListMusic,
  Copy,
  Wand2,
  FolderUp,
  Mic2,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import type { LucideIcon } from "lucide-react";
import SidebarHistoryPanel from "@/components/SidebarHistoryPanel";
import MinimaxSessionControls from "@/components/MinimaxSessionControls";

type NavItem = { to: string; icon: LucideIcon; label: string; end?: boolean };

const DEBUG_NAV_TOP: NavItem[] = [
  { to: "/chat", icon: MessageSquare, label: "文本生成" },
  { to: "/tts", icon: Volume2, label: "同步语音生成" },
  { to: "/tts-async", icon: AudioWaveform, label: "异步语音生成" },
  { to: "/music", icon: Music, label: "音乐生成" },
  { to: "/image", icon: Image, label: "图片生成" },
  { to: "/video", icon: Video, label: "视频生成" },
  { to: "/video-agent", icon: Bot, label: "视频 Agent" },
];

const VOICE_SUBNAV: { to: string; icon: LucideIcon; label: string }[] = [
  { to: "/voices/list", icon: ListMusic, label: "音色列表" },
  { to: "/voices/clone", icon: Copy, label: "音色复刻" },
  { to: "/voices/design", icon: Wand2, label: "音色设计" },
];

const DEBUG_NAV_FILES: NavItem[] = [{ to: "/files", icon: FolderUp, label: "文件管理" }];

const OTHER_NAV: NavItem[] = [
  { to: "/", icon: LayoutDashboard, label: "概览", end: true },
  { to: "/settings", icon: Settings, label: "设置" },
];

function NavSection({ title, items }: { title: string; items: NavItem[] }) {
  return (
    <div className="mb-5">
      <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)]">
        {title}
      </div>
      <nav className="flex flex-col gap-0.5">
        {items.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end ?? false}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                isActive
                  ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                  : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
              )
            }
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function VoiceManagementNav() {
  const { pathname } = useLocation();
  const groupActive = pathname.startsWith("/voices");
  const [open, setOpen] = useState(() => pathname.startsWith("/voices"));
  const prevPath = useRef(pathname);

  useEffect(() => {
    const prev = prevPath.current;
    prevPath.current = pathname;
    const wasIn = prev.startsWith("/voices");
    const nowIn = pathname.startsWith("/voices");
    if (!wasIn && nowIn) setOpen(true);
    if (wasIn && !nowIn) setOpen(false);
  }, [pathname]);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
          groupActive
            ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
            : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
        )}
      >
        <Mic2 size={16} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">音色管理</span>
        <ChevronDown
          size={16}
          className={cn("shrink-0 opacity-70 transition-transform duration-200", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open && (
        <nav
          className="mt-0.5 flex flex-col gap-0.5 border-l border-[var(--color-border)] py-0.5 pl-2.5 ml-[13px]"
          aria-label="音色管理子菜单"
        >
          {VOICE_SUBNAV.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-md py-1.5 pl-2 pr-2 text-[13px] leading-snug transition-colors",
                  isActive
                    ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                    : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
                )
              }
            >
              <Icon size={14} className="shrink-0 opacity-90" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}

function DebugNavSection() {
  return (
    <div className="mb-5">
      <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-fg-muted)]">
        调试
      </div>
      <div className="flex flex-col gap-0.5">
        <nav className="flex flex-col gap-0.5">
          {DEBUG_NAV_TOP.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end ?? false}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                    : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
                )
              }
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <VoiceManagementNav />
        <nav className="flex flex-col gap-0.5">
          {DEBUG_NAV_FILES.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end ?? false}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-[var(--color-accent-dim)] text-[var(--color-accent)]"
                    : "text-[var(--color-fg-muted)] hover:bg-[var(--color-panel-2)] hover:text-[var(--color-fg)]"
                )
              }
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

export default function Layout() {
  const { data: cfg } = useQuery({ queryKey: ["config"], queryFn: api.configStatus });
  const { pathname } = useLocation();
  const mainMax = pathname.startsWith("/voices") ? "max-w-6xl" : "max-w-5xl";

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-header)] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-accent-dim)] text-[var(--color-accent)]">
            <FlaskConical size={18} />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight text-[var(--color-fg)]">
              MiniMax 调试台
            </div>
            <div className="text-[10px] text-[var(--color-fg-muted)]">
              本地 · minimax-mcp
            </div>
          </div>
        </div>
        <MinimaxSessionControls cfg={cfg} />
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-56 shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-panel)] py-4 pl-2 pr-1 min-h-0">
          <div className="shrink-0">
            <DebugNavSection />
            <NavSection title="其它" items={OTHER_NAV} />
          </div>
          <SidebarHistoryPanel />
          <div className="mt-auto shrink-0 px-3 pb-2 pt-2 text-[10px] leading-relaxed text-[var(--color-fg-muted)]">
            能力对齐{" "}
            <a
              className="text-[var(--color-accent)] underline-offset-2 hover:underline"
              href="https://solutions.minimaxi.com/"
              target="_blank"
              rel="noreferrer"
            >
              MiniMax 解决方案平台
            </a>
          </div>
        </aside>
        <main className="min-w-0 flex-1 overflow-y-auto scrollbar-thin">
          <div className={`mx-auto ${mainMax} px-5 py-6 lg:px-8`}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
