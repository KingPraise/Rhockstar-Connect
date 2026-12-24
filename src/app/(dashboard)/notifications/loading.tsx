export default function NotificationsLoading() {
  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-3 animate-in fade-in duration-150">
      <div className="flex items-center justify-between pb-2">
        <div className="h-7 w-40 rounded-lg bg-slate-800 animate-pulse" />
        <div className="h-8 w-28 rounded-xl bg-slate-800/80 animate-pulse" />
      </div>
      {[1, 2, 3, 4, 5, 6].map((idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-slate-900/85 border border-white/5 p-4 flex items-center gap-3.5"
        >
          <div className="w-11 h-11 rounded-full bg-slate-800 animate-pulse shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="h-3.5 w-3/4 rounded bg-slate-800 animate-pulse" />
            <div className="h-2.5 w-1/3 rounded bg-slate-800/70 animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}
