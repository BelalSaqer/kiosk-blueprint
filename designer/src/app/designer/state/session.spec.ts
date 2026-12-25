import { describe, expect, it } from 'vitest';
import { KfCatalog, KfIssue, KfObject, KfProperty } from '../core/models';
import { issueIndex, leavesAfter, needsLeaveDialog, saveErrorText, saveState, saveStateText, startsInEnglish } from './session';

const catalog = { properties: [{ path: 'a.title' }, { path: 'b.seller.name' }] as KfProperty[] } as KfCatalog;
const issue = (path: string) => ({ path, severity: 'error', code: 'x', en: '', ar: '' }) as KfIssue;

describe('issueIndex', () => {
  it('collects the issues of one setting, in order', () => {
    const first = issue('a.title.ar');
    const second = issue('a.title.en');
    expect(issueIndex(catalog, [first, second]).get('a.title')).toEqual([first, second]);
  });

  it('keeps two settings apart', () => {
    const list = [issue('a.title.ar'), issue('b.seller.name')];
    expect([...issueIndex(catalog, list).keys()]).toEqual(['a.title', 'b.seller.name']);
  });

  it('files an issue on a group under its first setting', () => {
    expect(issueIndex(catalog, [issue('b.seller')]).has('b.seller.name')).toBe(true);
  });

  it('leaves out an issue no setting owns', () => {
    expect(issueIndex(catalog, [issue('no.such.setting')]).size).toBe(0);
  });

  it('gives nothing without a catalog', () => {
    expect(issueIndex(null, [issue('a.title')]).size).toBe(0);
  });
});

describe('saveState', () => {
  it('gives each state', () => {
    expect(saveState(false, false, false)).toBe('saved');
    expect(saveState(true, false, false)).toBe('dirty');
    expect(saveState(true, true, false)).toBe('saving');
    expect(saveState(true, false, true)).toBe('failed');
  });

  it('puts a save in flight first, then a failed one', () => {
    expect(saveState(true, true, true)).toBe('saving');
    expect(saveState(false, false, true)).toBe('failed');
  });
});

describe('saveStateText', () => {
  it('says each state in both languages', () => {
    expect(saveStateText('saved')).toEqual({ ar: 'محفوظ', en: 'Saved' });
    expect(saveStateText('dirty')).toEqual({ ar: 'غير محفوظ', en: 'Not saved' });
    expect(saveStateText('saving')).toEqual({ ar: 'جارٍ الحفظ…', en: 'Saving…' });
    expect(saveStateText('failed')).toEqual({ ar: 'تعذّر الحفظ', en: "Couldn't save" });
  });
});

describe('needsLeaveDialog', () => {
  const id = 'abc';
  it('asks only with unsaved changes', () => expect(needsLeaveDialog(false, '/designs', id)).toBe(false));
  it('lets the steps of the same design through', () => expect(needsLeaveDialog(true, '/designs/abc/guided/menu', id)).toBe(false));
  it('lets All settings of the same design through, both ways', () => {
    expect(needsLeaveDialog(true, '/designs/abc/all/colors', id)).toBe(false);
    expect(needsLeaveDialog(true, '/designs/abc/all/devices?x=1', id)).toBe(false);
  });
  it('asks before the designs list, an address that is no editor, or another design', () => {
    expect(needsLeaveDialog(true, '/designs', id)).toBe(true);
    expect(needsLeaveDialog(true, '/designs/abc/userScreens', id)).toBe(true);
    expect(needsLeaveDialog(true, '/designs/xyz/guided/brand', id)).toBe(true);
    expect(needsLeaveDialog(true, '/designs/xyz/all/brand', id)).toBe(true);
  });
});

describe('leavesAfter', () => {
  it('leaves after saving only if the save worked', () => {
    expect(leavesAfter('save', true)).toBe(true);
    expect(leavesAfter('save', false)).toBe(false);
  });
  it('leaves without saving, and stays for "back to editing"', () => {
    expect(leavesAfter('discard', false)).toBe(true);
    expect(leavesAfter('stay', false)).toBe(false);
  });
});

describe('startsInEnglish', () => {
  const opens = (localization: KfObject, browser = ['en-US']) => startsInEnglish({ localization }, browser);

  it('follows the default language, whatever the browser speaks', () => {
    expect(opens({ defaultLanguage: 'en' }, ['ar-SA'])).toBe(true);
    expect(opens({ defaultLanguage: 'ar' })).toBe(false);
  });

  it('follows the browser for "device"', () => {
    expect(opens({ languages: ['ar', 'en'], defaultLanguage: 'device' }, ['ar-SA', 'en'])).toBe(false);
    expect(opens({ languages: ['ar', 'en'], defaultLanguage: 'device' }, ['fr-FR', 'ar'])).toBe(true);
  });

  it('is the only language of a kiosk with one', () => {
    expect(opens({ languages: ['ar'], defaultLanguage: 'device' })).toBe(false);
    expect(opens({ languages: ['en'], defaultLanguage: 'device' }, ['ar'])).toBe(true);
  });

  it('is Arabic when no language is set', () => {
    expect(startsInEnglish({}, ['en'])).toBe(false);
    expect(opens({})).toBe(false);
  });
});

describe('saveErrorText', () => {
  it("words a server error in the editor's language", () => {
    expect(saveErrorText(500, null, true)).toBe('تعذّر الحفظ، أرجع الخادم خطأ. حاول مرة أخرى.');
    expect(saveErrorText(503, 'boom', false)).toBe("Couldn't save: the server returned an error. Please try again.");
  });
  it('keeps the words of a refusal the server explained', () => expect(saveErrorText(400, 'الاسم مطلوب', true)).toBe('الاسم مطلوب'));
  it('is friendly for a refusal without words', () =>
    expect(saveErrorText(404, null, true)).toBe('تعذّر الحفظ، أرجع الخادم خطأ. حاول مرة أخرى.'));
});
