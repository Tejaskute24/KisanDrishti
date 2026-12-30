import React from "react";

export function TimelineBar({
  percent,
  leftLabel,
  rightLabel,
  centerLabel,
  ariaLabel,
}: {
  percent: number;
  leftLabel?: string;
  rightLabel?: string;
  centerLabel?: string;
  ariaLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div>
      {centerLabel && (
        <div className="kd-row" style={{ marginBottom: 4 }}>
          <b>{leftLabel}</b>
          <span className="kd-eyebrow">{centerLabel}</span>
          <b>{rightLabel}</b>
        </div>
      )}
      <div
        className="kd-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped)}
        aria-label={ariaLabel ?? "Harvest waiting progress"}
      >
        <div className="kd-line-fill" style={{ width: `${clamped}%` }} />
      </div>
      {!centerLabel && (leftLabel || rightLabel) && (
        <div className="kd-row">
          <b>{leftLabel}</b>
          <b>{rightLabel}</b>
        </div>
      )}
    </div>
  );
}

