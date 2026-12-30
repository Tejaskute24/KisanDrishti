import Link from "next/link";
import React from "react";
import { SproutIcon } from "./Icons";

export function Brand({
  href = "/",
  className = "",
}: {
  href?: string | null;
  className?: string;
}) {
  const inner = (
    <>
      <SproutIcon />
      <span>Kisan Drishti</span>
    </>
  );
  if (!href) {
    return <span className={`kd-brand ${className}`.trim()}>{inner}</span>;
  }
  return (
    <Link href={href} className={`kd-brand ${className}`.trim()}>
      {inner}
    </Link>
  );
}

