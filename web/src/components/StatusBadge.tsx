import React from "react";
import { t } from "@/lib/i18n";
import type { Lang, LotBadge } from "@/lib/types";
import {
  BookOpenIcon,
  CheckIcon,
  CircleHelpIcon,
  ClockIcon,
  TriangleAlertIcon,
  Undo2Icon,
} from "./Icons";

export function LotStatusBadge({ badge, lang }: { badge: LotBadge; lang: Lang }) {
  const d = t(lang);
  switch (badge) {
    case "waiting":
      return (
        <em className="kd-badge gold">
          <ClockIcon size={18} />
          {d.waiting}
        </em>
      );
    case "flagged":
      return (
        <em className="kd-badge red">
          <TriangleAlertIcon size={18} />
          {d.flagged}
        </em>
      );
    case "clear":
      return (
        <em className="kd-badge mint">
          <CheckIcon size={18} />
          {d.waitingPeriodOver}
        </em>
      );
    case "no_sprays":
      return (
        <em className="kd-badge gray">
          <BookOpenIcon size={18} />
          {d.noSpraysRecorded}
        </em>
      );
    case "cannot_verify":
    default:
      return (
        <em className="kd-badge gray">
          <CircleHelpIcon size={18} />
          {d.cannotVerify}
        </em>
      );
  }
}

export function MistakeBadge({ lang }: { lang: Lang }) {
  const d = t(lang);
  return (
    <em className="kd-badge gray">
      <Undo2Icon size={18} />
      {d.markedMistake}
    </em>
  );
}

export function ComingSoonBadge({ lang }: { lang: Lang }) {
  const d = t(lang);
  return (
    <em className="kd-badge gray">
      <ClockIcon size={18} />
      {d.comingSoon}
    </em>
  );
}

