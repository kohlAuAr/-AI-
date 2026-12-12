<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { business, managedClubs, refreshBusiness } from '../prototype/business';
import { clubFields, clubInput, validateClub, currentClubSettings, clubSettingsState, loadClubSettings, saveClubSettings, CLUB_PALETTE, uploadClubCover, removeClubCover, type ClubInput } from './clubSettings';
import CommunityDialog from './CommunityDialog.vue';
const form = ref<ClubInput>(), pending = ref<ClubInput>(), reloadConfirm = ref(false);
const coverUrl = computed(() => business.managedClubId ? `/api/clubs/${business.managedClubId}/cover?v=${currentClubSettings.value?.hasCover ? '1' : '0'}-${Date.now()}` : '');
async function pickCover(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (file) await uploadClubCover(file);
}
async function dropCover() { await removeClubCover(); }
const errors = ref<ReturnType<typeof validateClub>>({}), errorElement = ref<HTMLElement>();
const selectedClub = computed(() => managedClubs.value.find(club => club.backendId === business.managedClubId));
const dirty = computed(() => !!form.value && !!currentClubSettings.value && JSON.stringify(clubInput(form.value)) !== JSON.stringify(clubInput(currentClubSettings.value)));
watch(currentClubSettings, club => { form.value = club ? clubInput(club) : undefined; errors.value = {}; pending.value = undefined; reloadConfirm.value = false; }, { flush: 'sync', immediate: true });
watch([() => business.user?.id, () => business.user?.role, () => business.managedClubId], () => { form.value = undefined; errors.value = {}; pending.value = undefined; reloadConfirm.value = false; }, { flush: 'sync' });
watch([() => business.user?.id, () => business.user?.role, () => business.managedClubId], loadClubSettings);
onMounted(loadClubSettings);
async function focusError() { await nextTick(); errorElement.value?.focus(); }
async function save() {
  if (!form.value || clubSettingsState.saving) return;
  errors.value = validateClub(form.value); clubSettingsState.writeError = '';
  if (Object.keys(errors.value).length) { await focusError(); return; }
  const input = clubInput(form.value);
  if (currentClubSettings.value?.recruiting && !input.recruiting) pending.value = input;
  else if (!await saveClubSettings(input)) await focusError();
}
async function confirmSave() {
  if (!pending.value) return;
  if (await saveClubSettings(pending.value)) pending.value = undefined;
  else { pending.value = undefined; await focusError(); }
}
function reload() { if (dirty.value) reloadConfirm.value = true; else loadClubSettings(); }
</script>
<template>
  <div class="community-directory community-club-settings ws-page">
    <div class="community-page-title"><h1>社团设置</h1><RouterLink to="/manage">返回工作台</RouterLink></div>
    <div v-if="business.user?.role !== 'MANAGER'" class="community-list-message"><h2>请使用社团负责人账号</h2><p>只能修改你负责社团的资料与招新设置。</p><RouterLink to="/login" class="community-button">前往登录</RouterLink></div>
    <template v-else>
      <div class="community-manager-toolbar">
        <label>管理社团<select v-model="business.managedClubId" :disabled="clubSettingsState.saving || !!pending || business.loading" @change="refreshBusiness"><option v-for="club in managedClubs" :key="club.id" :value="club.backendId">{{ club.name }}</option></select></label>
        <div class="ws-actions is-right">
          <span v-if="currentClubSettings" class="ws-badge" :class="currentClubSettings.recruiting ? 'is-success' : 'is-muted'">{{ currentClubSettings.recruiting ? '招新中' : '招新已关闭' }}</span>
          <button type="button" class="community-text-button" :disabled="clubSettingsState.loading || clubSettingsState.saving || !selectedClub" @click="reload">重新读取资料</button>
        </div>
      </div>
      <p v-if="!selectedClub && !business.loading" class="community-list-message">当前账号尚未分配管理社团。</p>
      <p v-if="clubSettingsState.loading" role="status" class="community-list-loading">正在读取社团资料…</p>
      <p v-if="clubSettingsState.error" class="community-error ws-section-pad" role="alert">{{ clubSettingsState.error }} 请点击“重新读取资料”重试。</p>
      <p v-if="clubSettingsState.notice" role="status" class="ws-ai-status ws-section-pad">{{ clubSettingsState.notice }}</p>

      <div class="settings-grid" style="padding: 0 24px">
        <form v-if="form && currentClubSettings" class="club-settings-form" style="max-width: 640px" @submit.prevent="save">
          <div v-if="Object.keys(errors).length || clubSettingsState.writeError" ref="errorElement" class="community-error" style="margin-bottom: 14px" tabindex="-1" role="alert"><p v-if="clubSettingsState.writeError">{{ clubSettingsState.writeError }}</p><p v-else>请检查以下内容：</p><ul v-if="Object.keys(errors).length"><li v-for="(message, key) in errors" :key="key"><a :href="`#club-setting-${key}`">{{ message }}</a></li></ul></div>

          <div class="ws-settings-group">
            <p class="club-theme-heading" style="margin-top: 0">页面外观</p>
            <div class="club-theme-row"><span class="club-theme-label">主题色</span><div class="club-swatches"><button type="button" :class="{ selected: !form.accent }" :disabled="clubSettingsState.saving" @click="form.accent = ''">默认</button><button v-for="color in CLUB_PALETTE" :key="color" type="button" class="club-swatch" :class="{ selected: form.accent === color }" :style="{ background: color }" :aria-label="`主题色 ${color}`" :aria-pressed="form.accent === color" :disabled="clubSettingsState.saving" @click="form.accent = color" /></div></div>
            <div class="club-theme-row"><span class="club-theme-label">封面图</span><div class="club-cover-control"><img v-if="currentClubSettings?.hasCover" :src="coverUrl" alt="当前封面" class="club-cover-preview" /><input id="club-cover-file" type="file" accept="image/png,image/jpeg" :disabled="clubSettingsState.saving" @change="pickCover" /><button v-if="currentClubSettings?.hasCover" type="button" class="ws-danger-link" :disabled="clubSettingsState.saving" @click="dropCover">移除封面</button><span class="club-cover-hint">PNG/JPG，不超过 2MB，建议 1536×864</span></div></div>
          </div>

          <fieldset v-for="group in [{ id: 'profile', title: '社团资料' }, { id: 'recruitment', title: '招新设置' }]" :key="group.id" class="ws-settings-group" :disabled="clubSettingsState.saving || !!pending">
            <legend>{{ group.title }}</legend>
            <label v-if="group.id === 'recruitment'" class="club-settings-checkbox"><input v-model="form.recruiting" type="checkbox" aria-describedby="club-recruiting-help" />开放招新</label>
            <p v-if="group.id === 'recruitment'" id="club-recruiting-help" class="ws-card-subtitle" style="margin-bottom: 14px">关闭后停止接收新申请，已有申请与成员保留，负责人仍可审核已有申请；开启后恢复接收新申请。社团活动报名不受此开关影响。</p>
            <div class="ws-settings-grid-fields">
              <label v-for="field in clubFields.filter(item => item.group === group.id)" :key="field.key" :class="{ wide: field.multiline }" :for="`club-setting-${field.key}`">{{ field.label }}
                <textarea v-if="field.multiline" :id="`club-setting-${field.key}`" v-model="form[field.key]" :rows="field.key === 'description' ? 5 : 3" :maxlength="field.max" :required="!field.optional" :aria-invalid="!!errors[field.key]" :aria-describedby="errors[field.key] ? `club-error-${field.key}` : undefined" />
                <input v-else :id="`club-setting-${field.key}`" v-model="form[field.key]" :maxlength="field.max" :required="!field.optional" :aria-invalid="!!errors[field.key]" :aria-describedby="errors[field.key] ? `club-error-${field.key}` : undefined" />
                <small v-if="errors[field.key]" :id="`club-error-${field.key}`" class="community-error">{{ errors[field.key] }}</small>
              </label>
            </div>
          </fieldset>

          <p class="ws-card-subtitle">当前已保存状态：{{ currentClubSettings.recruiting ? '招新中' : '招新已关闭' }}。社团名称、类别、介绍与兴趣标签用于现有兴趣匹配；保存资料不调用 AI。</p>
          <div class="ws-actions">
            <button type="submit" class="community-button" :disabled="clubSettingsState.saving || !!pending">{{ clubSettingsState.saving ? '正在保存…' : '保存资料与招新设置' }}</button>
            <RouterLink :to="`/clubs/${currentClubSettings.slug || currentClubSettings.id}`" class="community-text-link">查看学生端社团页</RouterLink>
          </div>
        </form>

        <aside v-if="form && currentClubSettings" class="settings-preview" aria-label="社团页预览">
          <p class="settings-preview-hint">学生看到的社团页顶部</p>
          <div class="settings-preview-card">
            <img v-if="currentClubSettings.hasCover" class="settings-preview-cover" :src="coverUrl" alt="" />
            <div v-else class="settings-preview-cover placeholder" :style="{ background: form.accent || '#4F46E5' }" />
            <div class="settings-preview-body">
              <span class="settings-preview-mark" :style="{ background: form.accent || '#4F46E5' }">{{ (form.name || '社').slice(0, 1) }}</span>
              <h3 :style="{ color: form.accent || undefined }">{{ form.name || '社团名称' }}</h3>
              <p class="settings-preview-meta">{{ form.category || '类别' }} · {{ form.recruiting ? '正在招新' : '招新已结束' }}</p>
              <p v-if="form.tagline" class="settings-preview-tagline">{{ form.tagline }}</p>
              <p v-if="form.notice" class="settings-preview-notice">{{ form.notice }}</p>
            </div>
          </div>
          <p class="settings-preview-hint">改动会立即出现在这里，保存后才对学生生效。</p>
        </aside>
      </div>
    </template>

    <CommunityDialog v-if="pending" title="确认关闭招新并保存" :busy="clubSettingsState.saving" @close="pending = undefined"><p>本次填写的社团资料会一并保存。关闭招新后不再接收新申请，已有申请与成员记录保留。确定保存？</p><div class="community-dialog-actions"><button type="button" class="community-button secondary" :disabled="clubSettingsState.saving" @click="pending = undefined">返回修改</button><button type="button" class="community-button" :disabled="clubSettingsState.saving" @click="confirmSave">{{ clubSettingsState.saving ? '正在保存…' : '确认关闭并保存' }}</button></div></CommunityDialog>
    <CommunityDialog v-if="reloadConfirm" title="重新读取社团资料？" @close="reloadConfirm = false"><p>重新读取会放弃本页未保存的修改，不会修改数据库。</p><div class="community-dialog-actions"><button type="button" class="community-button secondary" @click="reloadConfirm = false">继续编辑</button><button type="button" class="community-button" @click="reloadConfirm = false; loadClubSettings()">放弃修改并重新读取</button></div></CommunityDialog>
  </div>
</template>
<style scoped>
.club-settings-checkbox { display: inline-flex; gap: 10px; align-items: center; min-height: 36px; font-size: 14px; font-weight: 600; color: var(--fg-1); cursor: pointer; margin-bottom: 6px; }
.club-settings-checkbox input { width: 18px; height: 18px; accent-color: var(--brand); }
</style>
