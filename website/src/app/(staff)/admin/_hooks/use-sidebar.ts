"use client";
import { useEffect, useState } from "react";
export function useSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(
        localStorage.getItem("travide.admin.sidebar") === "collapsed",
      );
    } catch {}
  }, []);
  function toggle() {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(
          "travide.admin.sidebar",
          next ? "collapsed" : "expanded",
        );
      } catch {}
      return next;
    });
  }
  return { collapsed, toggle };
}
