import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";
import { isPriority, isStageId, PRIORITIES, STAGES } from "../domain/stages.ts";
import type { Priority, StageId } from "../domain/types.ts";
import type { NewJobInput } from "../state/useCareerStore.ts";

interface NewJobModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: NewJobInput) => void;
}

export function NewJobModal({ open, onClose, onCreate }: NewJobModalProps) {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [salary, setSalary] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [district, setDistrict] = useState("");
  const [address, setAddress] = useState("");
  const [stage, setStage] = useState<StageId>("todo_apply");
  const [priority, setPriority] = useState<Priority>("P1");
  const [fundingScale, setFundingScale] = useState("");
  const [recruiter, setRecruiter] = useState("");
  const [resumeVer, setResumeVer] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [batchTag, setBatchTag] = useState("");
  const [url, setUrl] = useState("");
  const [lastStatus, setLastStatus] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextDueDate, setNextDueDate] = useState("");
  const [jdSummary, setJdSummary] = useState("");
  const [pitchAngle, setPitchAngle] = useState("");
  const [strategy, setStrategy] = useState("");
  const [scriptLabel, setScriptLabel] = useState("首轮破冰话术");
  const [script, setScript] = useState("");
  const [interviewDetails, setInterviewDetails] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");

  const companyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      companyInputRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  const resetForm = () => {
    setCompany("");
    setRole("");
    setSalary("");
    setSalaryMin("");
    setDistrict("");
    setAddress("");
    setStage("todo_apply");
    setPriority("P1");
    setFundingScale("");
    setRecruiter("");
    setResumeVer("");
    setSourceType("");
    setBatchTag("");
    setUrl("");
    setLastStatus("");
    setNextAction("");
    setNextDueDate("");
    setJdSummary("");
    setPitchAngle("");
    setStrategy("");
    setScriptLabel("首轮破冰话术");
    setScript("");
    setInterviewDetails("");
    setTags("");
    setNotes("");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!company.trim() || !role.trim()) return;

    const parsedMin = Number(salaryMin);
    onCreate({
      company: company.trim(),
      role: role.trim(),
      salary: salary.trim() || "面议",
      salaryMin: Number.isFinite(parsedMin) ? Math.max(0, parsedMin) : 0,
      district: district.trim() || "未填写",
      address: address.trim(),
      stage,
      priority,
      fundingScale: fundingScale.trim(),
      recruiter: recruiter.trim(),
      resumeVer: resumeVer.trim(),
      lastStatus: lastStatus.trim(),
      nextAction: nextAction.trim(),
      nextDueDate: nextDueDate.trim(),
      strategy: strategy.trim(),
      scriptLabel: scriptLabel.trim() || "首轮破冰话术",
      script: script.trim(),
      url: url.trim(),
      tags: tags
        .split(/[,，、\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      jdSummary: jdSummary.trim(),
      pitchAngle: pitchAngle.trim(),
      interviewDetails: interviewDetails
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      sourceType: sourceType.trim(),
      batchTag: batchTag.trim(),
      notes: notes.trim(),
    });
    resetForm();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="新增求职机会"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <header className="modal-header">
          <h2 style={{ margin: 0, fontSize: "15.5px", fontWeight: 700 }}>
            新增求职机会
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭弹窗"
          >
            <X size={14} />
          </button>
        </header>

        <form onSubmit={handleSubmit} style={{ display: "contents" }}>
          <div className="modal-body">
            <div className="form-grid">
              <label className="form-field">
                <span className="form-label">公司名称 *</span>
                <input
                  ref={companyInputRef}
                  className="form-control"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="例如：星图创新科技"
                  required
                />
              </label>

              <label className="form-field">
                <span className="form-label">岗位名称 *</span>
                <input
                  className="form-control"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="例如：增长负责人 / 高级产品经理"
                  required
                />
              </label>

              <label className="form-field">
                <span className="form-label">当前阶段</span>
                <select
                  className="form-control"
                  value={stage}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isStageId(val)) setStage(val);
                  }}
                >
                  {STAGES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span className="form-label">优先级</span>
                <select
                  className="form-control"
                  value={priority}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isPriority(val)) setPriority(val);
                  }}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span className="form-label">下一步动作</span>
                <input
                  className="form-control"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder="例如：发定制简历与作品集"
                />
              </label>

              <label className="form-field">
                <span className="form-label">跟进截止日</span>
                <input
                  type="date"
                  className="form-control tabular-nums"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span className="form-label">薪资范围</span>
                <input
                  className="form-control"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  placeholder="例如：30-45K·14薪"
                />
              </label>

              <label className="form-field">
                <span className="form-label">起薪下限 (K)</span>
                <input
                  type="number"
                  min={0}
                  className="form-control"
                  value={salaryMin}
                  onChange={(e) => setSalaryMin(e.target.value)}
                  placeholder="例如：30"
                />
              </label>

              <label className="form-field">
                <span className="form-label">城市 / 区域</span>
                <input
                  className="form-control"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="例如：南山区"
                />
              </label>

              <label className="form-field">
                <span className="form-label">详细地点 / 地铁</span>
                <input
                  className="form-control"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="例如：科技园 · 地铁1号线"
                />
              </label>

              <label className="form-field">
                <span className="form-label">融资 / 规模</span>
                <input
                  className="form-control"
                  value={fundingScale}
                  onChange={(e) => setFundingScale(e.target.value)}
                  placeholder="例如：B轮 · 100-499人"
                />
              </label>

              <label className="form-field">
                <span className="form-label">对接人 / 角色</span>
                <input
                  className="form-control"
                  value={recruiter}
                  onChange={(e) => setRecruiter(e.target.value)}
                  placeholder="例如：业务总监 / HRBP"
                />
              </label>

              <label className="form-field">
                <span className="form-label">投递简历版本</span>
                <input
                  className="form-control"
                  value={resumeVer}
                  onChange={(e) => setResumeVer(e.target.value)}
                  placeholder="例如：V2-通用主干版"
                />
              </label>

              <label className="form-field">
                <span className="form-label">渠道来源</span>
                <input
                  className="form-control"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  placeholder="例如：直聘 / 内推"
                />
              </label>

              <label className="form-field">
                <span className="form-label">批次标签</span>
                <input
                  className="form-control"
                  value={batchTag}
                  onChange={(e) => setBatchTag(e.target.value)}
                  placeholder="例如：本周重点"
                />
              </label>

              <label className="form-field">
                <span className="form-label">初始进展说明</span>
                <input
                  className="form-control"
                  value={lastStatus}
                  onChange={(e) => setLastStatus(e.target.value)}
                  placeholder="例如：已收藏 JD，待整理切入点"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">原岗位 JD 链接</span>
                <input
                  className="form-control"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                />
              </label>

              <label className="form-field full">
                <span className="form-label">标签（逗号或顿号分隔）</span>
                <input
                  className="form-control"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="例如：出海、增长、AI应用"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">JD 简介</span>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={jdSummary}
                  onChange={(e) => setJdSummary(e.target.value)}
                  placeholder="提炼岗位核心职责、汇报线与硬性要求…"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">重点切入方向</span>
                <input
                  className="form-control"
                  value={pitchAngle}
                  onChange={(e) => setPitchAngle(e.target.value)}
                  placeholder="最匹配该岗位的 1-2 个过往战果或能力抓手"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">推进策略</span>
                <input
                  className="form-control"
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value)}
                  placeholder="例如：附 3 条量化成果破冰并发送定制版简历"
                />
              </label>

              <label className="form-field">
                <span className="form-label">话术类型标签</span>
                <input
                  className="form-control"
                  value={scriptLabel}
                  onChange={(e) => setScriptLabel(e.target.value)}
                  placeholder="例如：首轮破冰话术"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">沟通话术</span>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  placeholder="可一键复制发送的开场白或跟进话术…"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">面试深聊细节（每行一条）</span>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={interviewDetails}
                  onChange={(e) => setInterviewDetails(e.target.value)}
                  placeholder="每行一条预备提问或项目细节"
                />
              </label>

              <label className="form-field full">
                <span className="form-label">备忘笔记</span>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="补充背景调研、薪资期望或待核实事项…"
                />
              </label>
            </div>
          </div>

          <footer className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-ink">
              创建并打开详情
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
