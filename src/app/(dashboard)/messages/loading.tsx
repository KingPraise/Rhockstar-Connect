export default function MessagesLoading() {
  return (
    <div className="w-full h-[calc(100dvh-8.5rem)] max-w-6xl mx-auto px-2 sm:px-4 py-3 flex gap-4 animate-in fade-in duration-150">
      <div className="w-full md:w-80 lg:w-96 rounded-2xl bg-slate-900/85 border border-white/5 p-4 space-y-4 shrink-0">
        <div className="h-10 w-full rounded-xl bg-slate-800 animate-pulse" />
        <div className="flex gap-2">
          <div className="h-8 flex-1 rounded-xl bg-slate-800 animate-pulse" />
          <div className="h-8 flex-1 rounded-xl bg-slate-800/70 animate-pulse" />
        </div>
        <div className="space-y-3 pt-1">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="flex items-center gap-3 p-2 rounded-xl bg-slate-800/30">
              <div className="w-11 h-11 rounded-full bg-slate-800 animate-pulse shrink-0" />
              <div className="space-y-2 flex-1 min-w-0">
                <div className="h-3.5 w-28 rounded bg-slate-800 animate-pulse" />
                <div className="h-2.5 w-40 rounded bg-slate-800/70 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="hidden md:flex flex-1 rounded-2xl bg-slate-900/85 border border-white/5 p-5 flex-col justify-between">
        <div className="flex items-center gap-3 pb-4 border-b border-white/5">
          <div className="w-10 h-10 rounded-full bg-slate-800 animate-pulse" />
          <div className="space-y-1.5">
            <div className="h-4 w-32 rounded bg-slate-800 animate-pulse" />
            <div className="h-2.5 w-20 rounded bg-slate-800/70 animate-pulse" />
          </div>
        </div>
        <div className="space-y-4 py-6">
          <div className="h-12 w-64 rounded-2xl bg-slate-800/80 animate-pulse" />
          <div className="h-12 w-56 rounded-2xl bg-slate-800/80 animate-pulse ml-auto" />
          <div className="h-14 w-72 rounded-2xl bg-slate-800/80 animate-pulse" />
        </div>
        <div className="h-12 w-full rounded-xl bg-slate-800 animate-pulse" />
      </div>
    </div>
  );
}
