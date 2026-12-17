import React from "react";
import { useApp } from "./store";
import Visual from "./visual";
import Lexical from "./lexical";
import Reports from "./reports";
export default function Workspace() {
  const { page } = useApp();
  if (page === "lexical") return <Lexical />;
  if (["benchmark", "method", "overview", "languages"].includes(page))
    return <Reports key={page} />;
  return <Visual />;
}
