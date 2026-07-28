import { GroupDisplaySettings } from './group-display-settings.vo';

describe('GroupDisplaySettings.create()', () => {
  it('applies defaults matching the schema when no props given', () => {
    const settings = GroupDisplaySettings.create();
    expect(settings.isDisplayAbout).toBe(true);
    expect(settings.isDisplayEmail).toBe(true);
    expect(settings.isDisplayPhone).toBe(true);
    expect(settings.isNoAddCart).toBe(false);
    expect(settings.skipValidationEmail).toBe(false);
    expect(settings.themeId).toBeUndefined();
  });

  it('sets provided fields', () => {
    const settings = GroupDisplaySettings.create({
      themeId: 'theme-1',
      displayName: 'Acme',
      isDisplayAbout: false,
      isNoAddCart: true,
    });
    expect(settings.themeId).toBe('theme-1');
    expect(settings.displayName).toBe('Acme');
    expect(settings.isDisplayAbout).toBe(false);
    expect(settings.isNoAddCart).toBe(true);
  });
});

describe('GroupDisplaySettings.withThemeId()', () => {
  it('returns a new instance with themeId replaced, preserving other fields', () => {
    const settings = GroupDisplaySettings.create({ displayName: 'Acme', isNoAddCart: true });
    const updated = settings.withThemeId('new-theme');
    expect(updated.themeId).toBe('new-theme');
    expect(updated.displayName).toBe('Acme');
    expect(updated.isNoAddCart).toBe(true);
  });
});
