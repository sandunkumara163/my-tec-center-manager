export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  print: (options?: { landscape?: boolean; pageSize?: string; [key: string]: any }) => void;
  savePDF: (options?: {
    filename?: string;
    landscape?: boolean;
    pageSize?: string;
    [key: string]: any;
  }) => Promise<{
    success?: boolean;
    filePath?: string;
    canceled?: boolean;
    error?: string;
  }>;
  openExternal: (url: string) => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export function isElectron(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.electronAPI?.isElectron);
}

export function getElectronAPI(): ElectronAPI | null {
  if (typeof window === "undefined") return null;
  return window.electronAPI || null;
}
