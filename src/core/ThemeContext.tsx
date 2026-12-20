import React, { createContext, useContext } from 'react';
import { resolveTheme, themes } from './theme';
import type { Theme, ThemeName } from './types';

export const ThemeContext = createContext<Theme>(themes.broadsheet);

export interface ThemeProviderProps {
  theme: ThemeName | Theme;
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ theme, children }) => (
  <ThemeContext.Provider value={resolveTheme(theme)}>{children}</ThemeContext.Provider>
);

export const useTheme = (override?: ThemeName | Theme): Theme => {
  const inherited = useContext(ThemeContext);
  return override ? resolveTheme(override) : inherited;
};
