<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import { business } from '../prototype/business';
import { checkInState, loadCheckIn, clearCheckIn, changeCheckIn } from './checkIn';
import { activityTime } from './activities';
const props = defineProps<{ activityId: number }>();
const confirmClose = ref(false), copied = ref(false);
onMounted(() => loadCheckIn(props.activityId));
onUnmounted(() => { if (checkInState.activityId === props.activityId) clearCheckIn(); });
watch([() => props.activityId, () => business.user?.id, () => business.user?.role, () => business.managedClubId], () => { confirmClose.value = false; copied.value = false; clearCheckIn(); }, { flush: 'sync' });
watch(() => props.activityId, id => loadCheckIn(id));
async function close() { if (await changeCheckIn('close')) confirmClose.value = false; }
async function copyCode() {
  if (!checkInState.report?.code) return;
  try { await navigator.clipboard.writeText(checkInState.report.code); copied.value = true; setTimeout(() => { copied.value = false; }, 1800); } catch { /* Readonly textarea stays selectable. */ }
}
</script>
<template>
  <section class="community-participants community-check-in ws-checkin-panel" aria-label="活动签到与报名名单">
    <div class="ws-checkin-head">
      <h4>签到与报名名单</h4>
      <button type="button" class="community-text-button" :disabled="checkInState.loading || checkInState.saving" @click="loadCheckIn(activityId)">刷新签到与名单</button>
    </div>
    <p v-if="checkInState.loading" role="status" class="ws-card-subtitle">正在读取签到与名单…</p>
    <p v-if="checkInState.error" class="community-error" role="alert">{{ checkInState.error }}</p>
    <template v-if="checkInState.report && !checkInState.loading">
      <div class="ws-kpi-grid cols-3 is-flush">
        <div class="ws-kpi-card"><span class="ws-kpi-label">已报名人数</span><strong class="ws-kpi-value">{{ checkInState.report.registered }}</strong></div>
        <div class="ws-kpi-card"><span class="ws-kpi-label">已签到人数</span><strong class="ws-kpi-value is-success">{{ checkInState.report.checkedIn }}</strong></div>
        <div class="ws-kpi-card"><span class="ws-kpi-label">当前签到状态</span><div><span class="ws-badge" :class="checkInState.report.open ? 'is-success' : 'is-muted'">{{ checkInState.report.open ? '签到开放中' : '签到未开放或已关闭' }}</span></div></div>
      </div>

      <div v-if="checkInState.report.open" class="ws-code-card">
        <label>现场签到码（可选中复制）<textarea :value="checkInState.report.code" readonly rows="1" spellcheck="false" /></label>
        <p>只向现场学生提供；关闭后此码失效，重新开启会生成新码。</p>
        <div class="ws-actions" style="margin-top: 2px">
          <button type="button" class="community-button secondary" @click="copyCode">{{ copied ? '已复制签到码' : '复制签到码' }}</button>
          <button type="button" class="ws-danger-link" :disabled="checkInState.saving" @click="confirmClose = true">关闭签到</button>
        </div>
      </div>
      <div v-else class="ws-checkin-control">
        <p>活动开始前 30 分钟起可开启，由负责人手动关闭。</p>
        <button type="button" class="community-button" :disabled="checkInState.saving" @click="changeCheckIn('open')">{{ checkInState.saving ? '正在开启…' : '开启签到' }}</button>
      </div>

      <div v-if="confirmClose && checkInState.report.open" class="ws-checkin-confirm">
        <p>关闭后学生不能继续签到，已签到记录会保留。确定关闭？</p>
        <div class="ws-actions" style="margin-top: 0">
          <button type="button" class="community-button secondary" :disabled="checkInState.saving" @click="confirmClose = false">暂不关闭</button>
          <button type="button" class="community-button" :disabled="checkInState.saving" @click="close">{{ checkInState.saving ? '正在关闭…' : '确认关闭签到' }}</button>
        </div>
      </div>

      <div v-if="checkInState.participants.length" class="ws-table-wrap">
        <table class="ws-table">
          <thead><tr><th>学生姓名</th><th>专业 / 院系</th><th>报名时间</th><th>签到状态</th></tr></thead>
          <tbody>
            <tr v-for="person in checkInState.participants" :key="person.id">
              <td><strong>{{ person.name }}</strong></td>
              <td class="is-muted">{{ person.major }}</td>
              <td class="is-num is-muted">{{ activityTime(person.registeredAt) }}</td>
              <td>
                <span class="ws-badge" :class="person.checkedInAt ? 'is-success' : 'is-muted'">{{ person.checkedInAt ? `已签到 · ${activityTime(person.checkedInAt)}` : '未签到' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="ws-empty-inline">暂时没有学生报名。</p>
    </template>
    <p v-if="checkInState.writeError" class="community-error" style="margin-top: 12px" role="alert">{{ checkInState.writeError }}</p>
    <p v-if="checkInState.notice" class="ws-ai-status" role="status">{{ checkInState.notice }}</p>
  </section>
</template>
