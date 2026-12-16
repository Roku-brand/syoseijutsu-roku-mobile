import { createContext, type Dispatch, type RefObject, type SetStateAction } from 'react';

type HeaderAction = (() => void) | null;

export const HeaderActionsContext = createContext<{
  back: RefObject<HeaderAction>;
  manageFolders: HeaderAction;
  setManageFolders: Dispatch<SetStateAction<HeaderAction>>;
} | null>(null);
