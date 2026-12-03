import { X } from "lucide-react";
import type { WorkspaceConfig } from "../domain/types.ts";

interface BattlePlanModalProps {
  config: WorkspaceConfig;
  open: boolean;
  onClose: () => void;
}

export function BattlePlanModal({ config, open, onClose }: BattlePlanModalProps) {
  if (!open) return null;

  const sections = config.battlePlan ?? [];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="求职作战手册"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card battle-modal-card">
        <header className="modal-header">
          <div>
            <h2 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700 }}>
              求职作战手册
            </h2>
            <p className="battle-tagline" style={{ marginTop: "3px", fontWeight: 500, color: "var(--text-secondary)" }}>
              {config.profileTagline}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭作战手册"
          >
            <X size={14} />
          </button>
        </header>

        <div className="modal-body">
          {sections.length > 0 ? (
            <div className="battle-grid">
              {sections.map((section, idx) => (
                <section key={`${section.title}-${idx}`} className="battle-card">
                  <h3 className="battle-card-title">{section.title}</h3>
                  <ul className="battle-list">
                    {section.items.map((item, itemIdx) => (
                      <li key={itemIdx}>{item}</li>
                    ))}
                  </ul>
                </section>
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
        </div>
      </div>
    </div>
  );
}
