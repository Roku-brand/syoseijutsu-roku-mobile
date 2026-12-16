import { createContext, type RefObject } from 'react';

export type HeaderActions = {
  back?: () => void;
  manageFolders?: () => void;
};

export const HeaderActionsContext = createContext<RefObject<HeaderActions> | null>(null);
