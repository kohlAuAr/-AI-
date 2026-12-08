import { computed, reactive, watch } from 'vue';
import { request, errorMessage } from '../api';
import { business, businessMode, refreshBusiness } from '../prototype/business';
import { clearRecommendations } from './recommendations';

export interface ClubInput { name: string; category: string; description: string; tags: string; campus: string; recruiting: boolean; requirements: string; schedule: string; place: string; accent: string; tagline: string; notice: string }
export interface ManagedClub extends ClubInput { id: number; slug: string | null; members: number; hasCover?: boolean }
type TextField = Exclude<keyof ClubInput, 'recruiting' | 'accent'>;
export const clubFields: { key: TextField; label: string; max: number; optional?: boolean; multiline?: boolean; group: 'profile' | 'recruitment' }[] = [
  { key: 'name', label: '社团名称', max: 100, group: 'profile' },
  { key: 'category', label: '社团类别', max: 40, group: 'profile' },
  { key: 'campus', label: '所属校区', max: 100, group: 'profile' },
  { key: 'tags', label: '兴趣标签（可选，英文逗号分隔）', max: 255, optional: true, group: 'profile' },
  { key: 'description', label: '社团介绍', max: 2000, multiline: true, group: 'profile' },
  { key: 'requirements', label: '招新条件', max: 500, multiline: true, group: 'recruitment' },
  { key: 'schedule', label: '日常活动时间说明', max: 200, group: 'recruitment' },
  { key: 'place', label: '日常活动地点说明', max: 200, group: 'recruitment' },
  { key: 'tagline', label: '一句话简介（可选，显示在社团页顶部）', max: 40, optional: true, group: 'profile' },
  { key: 'notice', label: '社团公告（可选，显示在社团页）', max: 200, optional: true, multiline: true, group: 'profile' },
];
export function clubInput(club: ClubInput): ClubInput {
  const input = { recruiting: club.recruiting, accent: (club.accent ?? "").trim() } as ClubInput;
  for (const field of clubFields) input[field.key] = (club[field.key] ?? "").trim();
  return input;
}
export function validateClub(input: ClubInput) {
  const errors: Partial<Record<TextField, string>> = {};
  for (const field of clubFields) {
    const text = (input[field.key] ?? "").trim();
    if (!field.optional && !text) errors[field.key] = `请填写${field.label}，不能只输入空格。`;
    else if (text.length > field.max) errors[field.key] = `${field.label}最多 ${field.max} 个字符。`;
  }
  return errors;
}
export const clubSettingsState = reactive({ loading: false, saving: false, error: '', writeError: '', notice: '', context: '', club: null as ManagedClub | null });
let loadVersion = 0, writeVersion = 0;
function owner() {
  const user = business.user, clubId = business.managedClubId;
  return businessMode && user?.role === 'MANAGER' && clubId !== null && user.managedClubIds.includes(clubId) ? `${user.id}:${clubId}` : '';
}
export const currentClubSettings = computed(() => owner() && owner() === clubSettingsState.context ? clubSettingsState.club : null);
watch(owner, () => {
  ++loadVersion; ++writeVersion;
  Object.assign(clubSettingsState, { loading: false, saving: false, error: '', writeError: '', notice: '', context: '', club: null });
}, { flush: 'sync' });
export async function loadClubSettings() {
  const context = owner(), clubId = business.managedClubId, ticket = ++loadVersion;
  clubSettingsState.club = null; clubSettingsState.context = ''; clubSettingsState.error = ''; clubSettingsState.writeError = ''; clubSettingsState.notice = '';
  if (!context) { clubSettingsState.loading = false; return; }
  clubSettingsState.loading = true;
  try {
    const clubs = await request<ManagedClub[]>('/manage/clubs');
    if (ticket !== loadVersion || context !== owner()) return;
    const club = clubs.find(item => item.id === clubId);
    if (!club) throw new Error('未找到你负责的社团，请重新登录核对权限。');
    clubSettingsState.club = club; clubSettingsState.context = context;
  } catch (error) { if (ticket === loadVersion && context === owner()) clubSettingsState.error = errorMessage(error); }
  finally { if (ticket === loadVersion) clubSettingsState.loading = false; }
}
export async function saveClubSettings(input: ClubInput) {
  const context = owner(), id = currentClubSettings.value?.id;
  if (!context || id === undefined || clubSettingsState.saving || clubSettingsState.loading) return false;
  const errors = validateClub(input);
  if (Object.keys(errors).length) { clubSettingsState.writeError = Object.values(errors)[0]!; return false; }
  const ticket = ++writeVersion;
  const current = () => ticket === writeVersion && context === owner();
  ++loadVersion; clubSettingsState.saving = true; clubSettingsState.writeError = ''; clubSettingsState.notice = '';
  try {
    const saved = await request<ManagedClub>(`/manage/clubs/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(clubInput(input)) });
    if (!current()) return false;
    clubSettingsState.club = saved; clubSettingsState.context = context;
    clearRecommendations();
    await refreshBusiness();
    if (!current()) return false;
    clubSettingsState.notice = business.error ? '资料已保存，但学生端资料刷新失败，请重新加载页面核对，不要重复提交。' : '社团资料与招新设置已保存，学生重新读取页面即可看到。';
    return true;
  } catch (error) {
    if (current()) clubSettingsState.writeError = `${errorMessage(error)}。如响应丢失，保存可能已生效，请重新读取核对后再保存。`;
    return false;
  } finally { if (current()) clubSettingsState.saving = false; }
}

/** 六个预设主题色，与后端 ClubTheme.PALETTE 保持一致。 */
export const CLUB_PALETTE = ['#1F5C99', '#2A7F7A', '#9A6B1E', '#6A627B', '#75825B', '#A58A68'];

export async function uploadClubCover(file: File): Promise<boolean> {
  const id = business.managedClubId;
  if (!id) return false;
  const body = new FormData();
  body.append('image', file);
  clubSettingsState.saving = true; clubSettingsState.writeError = '';
  try {
    const saved = await request<ManagedClub>(`/manage/clubs/${id}/cover`, { method: 'POST', body });
    clubSettingsState.club = saved;
    await refreshBusiness();
    clubSettingsState.notice = '封面已更新，学生重新读取页面即可看到。';
    return true;
  } catch (error) {
    clubSettingsState.writeError = errorMessage(error);
    return false;
  } finally {
    clubSettingsState.saving = false;
  }
}

export async function removeClubCover(): Promise<boolean> {
  const id = business.managedClubId;
  if (!id) return false;
  clubSettingsState.saving = true; clubSettingsState.writeError = '';
  try {
    const saved = await request<ManagedClub>(`/manage/clubs/${id}/cover`, { method: 'DELETE' });
    clubSettingsState.club = saved;
    await refreshBusiness();
    clubSettingsState.notice = '封面已移除，社团页回到默认外观。';
    return true;
  } catch (error) {
    clubSettingsState.writeError = errorMessage(error);
    return false;
  } finally {
    clubSettingsState.saving = false;
  }
}
