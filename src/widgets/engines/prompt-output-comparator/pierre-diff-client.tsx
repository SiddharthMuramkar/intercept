"use client";

import { MultiFileDiff } from "@pierre/diffs/react";
import type { DiffStyle } from "./schema";

export interface PierreDiffClientProps {
  readonly oldName: string;
  readonly oldContents: string;
  readonly newName: string;
  readonly newContents: string;
  readonly diffStyle: DiffStyle;
}

export default function PierreDiffClient({
  oldName,
  oldContents,
  newName,
  newContents,
  diffStyle,
}: PierreDiffClientProps) {
  return (
    <MultiFileDiff
      oldFile={{ name: oldName, contents: oldContents }}
      newFile={{ name: newName, contents: newContents }}
      options={{ diffStyle, themeType: "dark" }}
      disableWorkerPool
    />
  );
}
