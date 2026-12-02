import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  FileText,
  Sparkles,
} from "lucide-react";
import { classifyDistrict, isUnreadHot } from "../domain/filters.ts";
import { STAGE_MAP } from "../domain/stages.ts";
import type { JobRecord, Priority } from "../domain/types.ts";

export function getSafeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getPriorityBadgeClass(priority: Priority): string {
  switch (priority) {
    case "P0":
      return "badge-p0";
    case "P1":
      return "badge-p1";
    case "P2":
      return "badge-p2";
  }
}

export function getStatusStripParts(
  lastStatus: string,
  isHot: boolean
): { prefix: string | null; text: string } {
  const text = lastStatus.trim() || "暂无最新动态";
  if (isHot && !text.startsWith("【未读")) {
    return { prefix: "未读消息：", text };
  }
  return { prefix: null, text };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to legacy execCommand copy below.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface JobCardProps {
  record: JobRecord;
  isHot?: boolean;
  onOpenDetail: (id: string) => void;
  onAdvanceStage: (id: string) => void;
  onCopySuccess?: (company: string) => void;
}

export function JobCard({
  record,
  isHot,
  onOpenDetail,
  onAdvanceStage,
  onCopySuccess,
}: JobCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const hot = isHot ?? isUnreadHot(record);
  const stageMeta = STAGE_MAP[record.stage];
  const districtLabel = classifyDistrict(record.district, record.address);
  const safeUrl = getSafeExternalUrl(record.url);
  const statusParts = getStatusStripParts(record.lastStatus, hot);
  const interviewDetails = record.interviewDetails ?? [];

  const handleCopyScript = async () => {
    const ok = await copyTextToClipboard(record.script);
    if (ok) {
      setCopied(true);
      onCopySuccess?.(record.company);
    }
  };

  return (
    <article className={`job-card ${hot ? "is-hot" : ""}`}>
      <div className="card-head">
        <div className="card-identity">
          <div className="card-company-row">
            {hot ? <span className="pulse-dot" title="对方有未读新消息" /> : null}
            <h3 className="card-company">{record.company}</h3>
          </div>
          <p className="card-role">{record.role}</p>
        </div>

        <div className="card-badges">
          <span
            className={`badge badge-salary tabular-nums ${
              record.salaryMin >= 30 ? "high" : ""
            }`}
          >
            {record.salary}
          </span>
          <span className={`badge ${getPriorityBadgeClass(record.priority)}`}>
            {record.priority}
          </span>
        </div>
      </div>

      <div className="card-badges">
        <span
          className="badge"
          style={{
            color: stageMeta.color,
            backgroundColor: stageMeta.bg,
            borderColor: stageMeta.border,
          }}
        >
          {stageMeta.label}
        </span>
        {districtLabel ? <span className="badge badge-neutral">{districtLabel}</span> : null}
        {record.sourceType ? (
          <span className="badge-micro">{record.sourceType}</span>
        ) : null}
        {record.batchTag ? <span className="badge-micro">{record.batchTag}</span> : null}
      </div>

      <div className={`status-strip ${hot ? "hot" : ""}`}>
        <div className="status-strip-text">
          {statusParts.prefix ? (
            <span className="status-hot-prefix">{statusParts.prefix}</span>
          ) : null}
          <span>{statusParts.text}</span>
        </div>
        <span className="status-time tabular-nums">{record.lastTime}</span>
      </div>

      {record.jdSummary?.trim() ? (
        <div className="card-block">
          <span className="card-block-label">JD 简介</span>
          <p className="card-block-text">{record.jdSummary}</p>
        </div>
      ) : null}

      {record.pitchAngle?.trim() ? (
        <div className="card-pitch">
          <strong style={{ fontSize: "11.5px", color: "var(--accent-hover)" }}>
            重点切入：
          </strong>
          <span>{record.pitchAngle}</span>
        </div>
      ) : null}

      {record.strategy.trim() ? (
        <div className="card-block">
          <span className="card-block-label">下一步策略</span>
          <p className="card-block-text">{record.strategy}</p>
        </div>
      ) : null}

      {interviewDetails.length > 0 ? (
        <div className="card-block">
          <button
            type="button"
            className="details-collapse-btn"
            onClick={() => setDetailsOpen((prev) => !prev)}
            aria-expanded={detailsOpen}
          >
            {detailsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            <Sparkles size={12} />
            <span className="tabular-nums">
              面试详细聊的细节 ({interviewDetails.length} 条)
            </span>
          </button>
          {detailsOpen ? (
            <ul className="details-list">
              {interviewDetails.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {record.script.trim() ? (
        <div className="script-box">
          <div className="script-box-head">
            <span className="script-box-label">{record.scriptLabel || "沟通话术"}</span>
            <button
              type="button"
              className={`copy-btn ${copied ? "copied" : ""}`}
              onClick={handleCopyScript}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? "✓ 已复制" : "一键复制"}</span>
            </button>
          </div>
          <p className="script-text">{record.script}</p>
        </div>
      ) : null}

      <footer className="card-footer">
        <div className="card-footer-left">
          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <span>打开 JD</span>
              <ExternalLink size={12} />
            </a>
          ) : null}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpenDetail(record.id)}
          >
            <FileText size={12} />
            <span>详情 &amp; 面试备战</span>
          </button>
        </div>

        {stageMeta.nextStage && stageMeta.nextLabel ? (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => onAdvanceStage(record.id)}
          >
            <span>{stageMeta.nextLabel}</span>
          </button>
        ) : null}
      </footer>
    </article>
  );
}
