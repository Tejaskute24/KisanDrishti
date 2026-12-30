"use client";

import { useRouter } from "next/navigation";
import React, { useCallback } from "react";
import MobileLanding from "@/components/MobileLanding";
import FieldLanding from "@/components/field/FieldLanding";
import { useAuth } from "@/lib/auth-context";
import type { Lang } from "@/lib/types";

export default function LandingPage() {
  const router = useRouter();
  const { user, role, lang, setLang } = useAuth();

  const onFarmer = useCallback(() => {
    if (user && role === "farmer") {
      router.push("/home");
    } else {
      router.push("/sign-in?tab=farmer");
    }
  }, [user, role, router]);

  const onOrganisation = useCallback(() => {
    if (user && (role === "fpo" || role === "buyer")) {
      router.push("/org");
    } else {
      router.push("/sign-in?tab=org");
    }
  }, [user, role, router]);

  const onLanguage = useCallback(
    (code: Lang) => {
      void setLang(code, false);
      router.push(`/sign-in?tab=farmer&lang=${code}`);
    },
    [setLang, router]
  );

  const onHelp = useCallback(() => {
    router.push("/help");
  }, [router]);

  return (
    <FieldLanding
      mobile={<MobileLanding />}
      onFarmer={onFarmer}
      onOrganisation={onOrganisation}
      onLanguage={onLanguage}
      onHelp={onHelp}
      lang={lang}
      assetBase="/kd-field"
    />
  );
}
