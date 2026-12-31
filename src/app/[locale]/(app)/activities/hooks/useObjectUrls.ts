"use client";

import { useCallback, useEffect, useRef } from "react";

/** Links to picked files, to show them before they are uploaded. Closing the form frees their memory. */
export function useObjectUrls() {
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const current = urls.current;
    return () => {
      current.forEach((url) => URL.revokeObjectURL(url));
      current.clear();
    };
  }, []);

  const create = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    urls.current.add(url);
    return url;
  }, []);

  /** Ignores links it didn't create, such as saved images'. */
  const release = useCallback((url: string | null) => {
    if (url && urls.current.delete(url)) URL.revokeObjectURL(url);
  }, []);

  return { create, release };
}
