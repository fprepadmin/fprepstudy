import React from "react";
import { FprepLoader } from "@/components/FprepLoader";

export default function GlobalLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f7fb]">
      <FprepLoader fullscreen />
    </div>
  );
}
