<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { request, errorMessage } from '../api';
import type { Activity } from './activities';
import { business, clubCatalog } from '../prototype/business';
import { activityState, myRegistrations, refreshActivities, activityTime, registrationClosed, registerActivity, cancelActivityRegistration, checkInActivity } from './activities';
import CommunityIcon from './CommunityIcon.vue';
import CommunityDialog from './CommunityDialog.vue';
const route = useRoute(), confirmation = ref('');
const code = ref('');
const detail = ref<Activity>(), detailError = ref(''); let detailVersion = 0;
const activity = computed(() => activityState.activities.find(a => a.id === Number(route.params.id)) || (detail.value?.id === Number(route.params.id) ? detail.value : undefined));
const fillRatio = computed(() => activity.value && activity.value.capacity > 0 ? Math.min(100, Math.round((activity.value.enrolled / activity.value.capacity) * 100)) : 0);
async function refreshPage() {
  const id = Number(route.params.id), ticket = ++detailVersion; detail.value = undefined; detailError.value = '';
  await refreshActivities();
  try { const result = await request<Activity>(`/activities/${id}`); if (ticket === detailVersion) detail.value = result; }
  catch (error) { if (ticket === detailVersion) detailError.value = errorMessage(error); }
}
const registration = computed(() => myRegistrations.value.find(r => r.activityId === activity.value?.id && r.status === 'REGISTERED'));
const registered = computed(() => !!registration.value);
const started = computed(() => !!activity.value && Date.now() >= new Date(activity.value.startTime).getTime());
function confirm(action: string) { activityState.writeError = ''; confirmation.value = action; }
async function save() { if (activity.value && await (confirmation.value === 'signup' ? registerActivity(activity.value.id) : cancelActivityRegistration(activity.value.id))) confirmation.value = ''; }
async function signIn() {
  const id = activity.value?.id, userId = business.user?.id;
  if (id && await checkInActivity(id, code.value) && id === activity.value?.id && userId === business.user?.id) code.value = '';
}
watch([() => route.params.id, () => business.user?.id, () => business.user?.role], () => { code.value = ''; confirmation.value = ''; activityState.writeError = ''; }, { flush: 'sync' });
onMounted(refreshPage); watch([() => business.user?.id, () => route.params.id], refreshPage);
</script>
<template>
  <div class="community-directory community-event-detail ws-page">
    <div style="padding: 18px 24px 12px"><RouterLink to="/activities" class="community-back" style="margin: 0"><CommunityIcon name="chevron" />返回活动列表</RouterLink></div>
    <div v-if="activityState.error" class="community-list-message" role="alert"><p>{{ activityState.error }}</p><button type="button" class="community-button secondary" @click="refreshPage">重新加载</button></div>
    <p v-else-if="activityState.loading" class="community-list-loading">正在读取活动…</p>
    <template v-else-if="activity">
      <div class="ws-detail-hero">
        <div>
          <p class="ws-detail-club-tag">{{ clubCatalog.find(c => c.backendId === activity?.clubId)?.name || '社团活动' }}</p>
          <h1>{{ activity.title }}</h1>
        </div>
        <span class="ws-badge" :class="activity.status === 'CANCELLED' ? 'is-danger' : registration?.checkedInAt ? 'is-success' : registered ? 'is-info' : registrationClosed(activity) || activity.enrolled >= activity.capacity ? 'is-muted' : 'is-success'">
          {{ activity.status === 'CANCELLED' ? '活动已取消' : registration?.checkedInAt ? '已签到' : registered ? '已报名' : registrationClosed(activity) ? '报名已截止' : activity.enrolled >= activity.capacity ? '名额已满' : '报名中' }}
        </span>
      </div>

      <p v-if="activity.status === 'CANCELLED'" class="community-error ws-section-pad" role="status">活动已取消：{{ activity.cancelReason }}。已有报名记录保留，可到“我的报名”核对。</p>

      <div class="ws-detail-grid">
        <div style="display: grid; gap: 16px">
          <section class="ws-detail-card">
            <h2>活动介绍</h2>
            <p>{{ activity.description }}</p>
          </section>

          <section v-if="business.user?.role === 'STUDENT' && registered" class="ws-detail-card" aria-labelledby="student-check-in-title">
            <div class="ws-card-head" style="margin-bottom: 12px">
              <div class="ws-card-title-group">
                <h2 id="student-check-in-title" style="margin: 0">现场签到</h2>
                <span class="ws-badge" :class="registration?.checkedInAt ? 'is-success' : activity.checkInOpen ? 'is-info' : 'is-muted'">{{ registration?.checkedInAt ? '已完成签到' : activity.checkInOpen ? '签到开放中' : '未开放' }}</span>
              </div>
              <button type="button" class="community-text-button" :disabled="activityState.loading || activityState.saving" @click="refreshPage">刷新签到状态</button>
            </div>
            <p v-if="registration?.checkedInAt" class="ws-ai-status" role="status">已签到 · {{ activityTime(registration.checkedInAt) }}</p>
            <form v-else-if="activity.checkInOpen" class="community-event-form" style="margin: 0" @submit.prevent="signIn">
              <p id="check-in-help" class="ws-card-subtitle">向现场负责人获取签到码，可直接粘贴。签到后不可取消报名。</p>
              <label for="student-check-in-code">现场签到码<input id="student-check-in-code" v-model="code" required maxlength="64" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="check-in-help check-in-error" :disabled="activityState.saving" placeholder="粘贴现场负责人提供的签到码" /></label>
              <div class="ws-actions"><button type="submit" class="community-button" :disabled="activityState.saving">{{ activityState.saving ? '正在签到…' : '确认签到' }}</button></div>
            </form>
            <p v-else class="ws-card-subtitle">签到尚未开启或已关闭。请联系现场负责人，开启后点击“刷新签到状态”。</p>
            <p v-if="activityState.writeError && !confirmation" id="check-in-error" class="community-error" style="margin-top: 10px" role="alert">{{ activityState.writeError }} 可刷新记录核对后重试。</p>
          </section>
        </div>

        <aside class="ws-detail-side">
          <section class="ws-detail-card">
            <h2>报名信息</h2>
            <dl class="ws-detail-facts">
              <div><dt>活动时间</dt><dd>{{ activityTime(activity.startTime) }}</dd></div>
              <div><dt>活动地点</dt><dd>{{ activity.location }}</dd></div>
              <div><dt>报名截止</dt><dd>{{ activityTime(activity.registrationDeadline) }}</dd></div>
              <div><dt>参与范围</dt><dd>全校学生，无需先加入社团</dd></div>
            </dl>
            <div class="ws-progress-block">
              <div class="ws-progress-head"><span>报名名额</span><strong>{{ activity.enrolled }} / {{ activity.capacity }} 人</strong></div>
              <div class="ws-progress-track"><span class="ws-progress-fill" :class="fillRatio >= 100 ? 'is-danger' : fillRatio >= 80 ? 'is-warn' : ''" :style="{ width: fillRatio + '%' }"></span></div>
            </div>
            <div style="display: grid; gap: 10px; margin-top: 16px">
              <p v-if="activity.status === 'CANCELLED'" class="ws-card-subtitle">活动已取消，不能继续报名。</p>
              <RouterLink v-else-if="!business.user" to="/login" class="community-button">登录后报名</RouterLink>
              <p v-else-if="business.user.role !== 'STUDENT'" class="ws-card-subtitle">请使用学生账号报名。<RouterLink to="/manage/activities" class="community-text-link">管理社团活动</RouterLink></p>
              <button v-else-if="registered" class="community-button secondary" :disabled="started || !!registration?.checkedInAt || activityState.saving" @click="confirm('cancel')">{{ registration?.checkedInAt ? '已签到 · 不可取消报名' : started ? '已报名 · 活动已开始' : '取消报名' }}</button>
              <button v-else class="community-button" :disabled="registrationClosed(activity) || activity.enrolled >= activity.capacity || activityState.saving" @click="confirm('signup')">{{ registrationClosed(activity) ? '报名已截止' : activity.enrolled >= activity.capacity ? '名额已满' : '报名参加' }}</button>
              <RouterLink to="/me?tab=registrations" class="community-text-link" style="justify-self: center">查看我的报名</RouterLink>
            </div>
          </section>
        </aside>
      </div>
    </template>
    <div v-else class="community-list-message"><h1>没有找到已发布活动</h1><p>{{ detailError || '活动可能尚未发布，或链接有误。' }}</p></div>

    <CommunityDialog v-if="confirmation && activity" :title="confirmation === 'signup' ? '确认报名' : '确认取消报名'" :busy="activityState.saving" @close="confirmation = ''">
      <h3>{{ activity.title }}</h3>
      <p>{{ activityTime(activity.startTime) }} · {{ activity.location }}</p>
      <p>{{ business.user?.name }} · {{ confirmation === 'signup' ? '确认后保存报名记录。' : '确认后释放名额，保留取消记录。' }}</p>
      <p v-if="activityState.writeError" class="community-error" role="alert">{{ activityState.writeError }}</p>
      <div class="community-dialog-actions">
        <button class="community-button secondary" :disabled="activityState.saving" @click="confirmation = ''">返回</button>
        <button class="community-button" :disabled="activityState.saving" @click="save">{{ activityState.saving ? '正在保存…' : confirmation === 'signup' ? '确认报名' : '确认取消' }}</button>
      </div>
    </CommunityDialog>
  </div>
</template>
