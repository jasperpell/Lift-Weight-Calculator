import { Platform } from 'react-native';
// @ts-ignore
import * as AlternateIcon from 'react-native-alternate-app-icon';

export type AppIconName = 'icon-dark' | 'icon-clear-light' | 'icon-clear-dark' | null;

/**
 * Sets the app icon for iOS (only works on iOS 10.3+)
 * Pass null to reset to the default app icon
 * Android does not support changing app icons at runtime via this method
 */
export async function setAppIcon(iconName: AppIconName): Promise<void> {
  if (Platform.OS !== 'ios') {
    console.warn('App icon switching is only supported on iOS');
    return;
  }

  try {
    if (iconName === null) {
      // Reset to default icon
      await AlternateIcon.setAppIcon('');
    } else {
      await AlternateIcon.setAppIcon(iconName);
    }
  } catch (error) {
    console.error('Failed to change app icon:', error);
  }
}

/**
 * Gets the current app icon name (null for default, or the alternate icon name)
 */
export async function getCurrentAppIcon(): Promise<AppIconName> {
  if (Platform.OS !== 'ios') {
    return null;
  }

  try {
    const iconName = await AlternateIcon.getAppIcon();
    return iconName || null;
  } catch (error) {
    console.error('Failed to get current app icon:', error);
    return null;
  }
}
