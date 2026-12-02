import { X } from "lucide-react";
import type { WorkspaceConfig } from "../domain/types.ts";

interface BattlePlanStripProps {
  config: WorkspaceConfig;
  open: boolean;
  onClose: () => void;
}

export function BattlePlanStrip({ config, open, onClose }: BattlePlanStripProps) {
  if (!open) return null;

  const sections = config.battlePlan ?? [];

  return (
    <section className="battle-strip" aria-label="求职作战手册">
      <div className="battle-header">
        <p className="battle-tagline">{config.profileTagline}</p>
        <button
          type="button"
          className="btn btn-sm"
          onClick={onClose}
          aria-label="收起作战手册"
        >
          <X size={13} />
          <span>收起</span>
        </button>
      </div>

      {sections.length > 0 ? (
        <div className="battle-grid">
          {sections.map((section, idx) => (
            <div key={`${section.title}-${idx}`} className="battle-card">
              <h3 className="battle-card-title">{section.title}</h3>
              <ul className="battle-list">
                {section.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="battle-card">
          <p style={{ margin: 0, fontSize: "12.5px", color: "var(--text-secondary)" }}>
            当前尚未配置个人作战手册条目，可在本地数据文件的 <code>config.battlePlan</code>{" "}
            中添加投递策略、核心卖点与薪资底线。
          </p>
        </div>
      )}
    </section>
  );
}
