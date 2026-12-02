"use client";

import { createContext, useContext } from "react";
import { ME_ID, memberById, type Member } from "@/lib/portal/data";

const MeContext = createContext<Member>(memberById(ME_ID));

export function MeProvider({ me, children }: { me: Member; children: React.ReactNode }) {
  return <MeContext.Provider value={me}>{children}</MeContext.Provider>;
}

export const useMe = () => useContext(MeContext);
