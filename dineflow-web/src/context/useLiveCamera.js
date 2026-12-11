import { createContext, useContext } from 'react';

export const LiveCameraContext = createContext(null);

export function useLiveCamera() {
  return useContext(LiveCameraContext);
}