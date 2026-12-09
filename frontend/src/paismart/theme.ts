// Adapted from PaiSmart/frontend/src/theme/settings.ts (Apache-2.0; see THIRD-PARTY-NOTICES.md).
import type { GlobalThemeOverrides } from 'naive-ui';
export const theme = { primary: '#4F46E5', background: '#F4F6FA', surface: '#FFFFFF', text: '#0F172A', headerHeight: 56, siderWidth: 180, collapsedWidth: 64 };
export const themeOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: theme.primary,
    primaryColorHover: '#4338CA',
    primaryColorPressed: '#3730A3',
    primaryColorSuppl: '#4F46E5',
    bodyColor: theme.background,
    cardColor: theme.surface,
    textColorBase: theme.text,
    borderRadius: '10px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'
  },
  Menu: {
    itemHeight: '42px',
    borderRadius: '10px',
    itemColorActive: '#EEF2FF',
    itemColorActiveHover: '#E0E7FF',
    itemTextColorActive: '#4338CA',
    itemIconColorActive: '#4F46E5'
  }
};
