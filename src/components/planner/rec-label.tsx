import { useI18n } from "@/i18n";
import type { Recommendation } from "@/lib/analysis";
import { REC_COLORS } from "@/lib/config";
import type { Status } from "@/lib/datasets/schemas";

export function RecLabel({ rec }: { rec: Recommendation }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="size-2.5 rounded-full ring-1 ring-bg" style={{ backgroundColor: REC_COLORS[rec] }} />
      {t.rec[rec]}
    </span>
  );
}

const STATUS_MARK: Record<Status, string> = { online: "●", offline: "○", fault: "▲" };

export function StatusLabel({ status }: { status: Status }) {
  const { t } = useI18n();
  return (
    <span className={status === "online" ? "text-fg" : "text-warn"}>
      <span aria-hidden="true">{STATUS_MARK[status]} </span>
      {t.status[status]}
    </span>
  );
}
