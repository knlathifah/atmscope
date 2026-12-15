export function MapNotice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-6 lg:pl-[456px]">
      <div className="max-w-sm rounded-lg border border-line bg-surface p-6 shadow-lg" role="status">
        <p className="font-display text-lg font-semibold">{title}</p>
        <p className="mt-2 text-sm leading-relaxed text-fg-2">{children}</p>
      </div>
    </div>
  );
}
