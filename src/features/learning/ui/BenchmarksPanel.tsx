import Link from "next/link";
import { Badge, Panel, Table } from "@/components/app/ui";
import { schoolBenchmarks } from "../benchmark-queries";
import { METRICS, MIN_OTHER_SCHOOLS, type BenchmarkRow, type MetricDef } from "../benchmarks";

function fmt(def: MetricDef, v: number | null) {
  if (v == null) return "—";
  if (def.unit === "%") return `${Math.round(v)}%`;
  if (v < 1) return "меньше часа";
  if (v < 48) return `${Math.round(v)} ч`;
  return `${String(Math.round((v / 24) * 10) / 10).replace(".", ",")} дн`;
}

const VERDICT = {
  better: { text: "лучше медианы", tone: "blue" as const },
  worse: { text: "хуже медианы", tone: "alert" as const },
  same: { text: "на уровне", tone: "line" as const },
};

/**
 * Анонимное сравнение школы с медианой платформы (дашборд владельца/админа).
 * Только агрегаты школ-участников; своя школа в медиану не входит;
 * меньше 3 других школ — честно говорим, что сравнивать не с чем.
 */
export async function BenchmarksPanel({ schoolId, shares }: { schoolId: string; shares: boolean }) {
  const rows = await schoolBenchmarks(schoolId);
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const any = shares && rows.some((r) => r.median != null);

  return (
    <Panel title="Сравнение с другими школами">
      <p className="mb-4 text-small text-muted">
        Как школа выглядит на фоне платформы? Медиана по школам, которые участвуют в анонимном сравнении; ваша школа в неё не входит, имена других школ не видны.
      </p>
      {!shares ? (
        <p className="mb-4 text-small">
          Школа не участвует в сравнении — медиана платформы скрыта.{" "}
          <Link href="/settings" className="link-rule">
            Включить в настройках
          </Link>
        </p>
      ) : !any ? (
        <p className="mb-4 text-small" data-testid="benchmarks-empty">
          Сравнение появится, когда на платформе будет больше школ (нужно хотя бы {MIN_OTHER_SCHOOLS} другие школы с данными). Пока — ваши показатели:
        </p>
      ) : null}
      <Table head={["Показатель", "Ваша школа", "Медиана платформы", ""]}>
        {METRICS.map((def) => {
          const r = byKey.get(def.key) as BenchmarkRow;
          return (
            <tr key={def.key}>
              <td>
                <span className="text-small font-medium">{def.label}</span>
                <span className="block text-micro text-muted">{def.hint}</span>
              </td>
              <td className="tnum">
                {r.ownEnough ? fmt(def, r.own) : <span className="text-muted">мало данных</span>}
                <span className="block text-micro text-muted">
                  {def.nLabel}: {r.ownN}
                </span>
              </td>
              <td className="tnum">
                {shares && r.median != null ? (
                  <>
                    {fmt(def, r.median)}
                    <span className="block text-micro text-muted">школ: {r.schools}</span>
                  </>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
              <td>{shares && r.verdict ? <Badge tone={VERDICT[r.verdict].tone}>{VERDICT[r.verdict].text}</Badge> : null}</td>
            </tr>
          );
        })}
      </Table>
    </Panel>
  );
}
