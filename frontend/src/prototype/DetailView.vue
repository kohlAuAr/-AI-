<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { activityState, refreshActivities } from '../community/activities';
import { useRoute } from 'vue-router';
import { clubCatalog as clubs, businessMode, business, submitApplication } from './business';
import { state, apply, register, cancelRegistration, dateLabel, statusLabels } from './store';
import { favoriteClubIds, toggleClubFavorite, favoriteState } from '../community/favorites';
import Icon from './Icon.vue';
import Modal from './Modal.vue';
import CommunityIcon from '../community/CommunityIcon.vue';
const route = useRoute();
const activityMode = computed(() => route.path.startsWith('/activities/'));
const activity = computed(() => state.activities.find(a => a.id === route.params.id && a.status === 'published'));
const club = computed(() => clubs.value.find(c => c.id === (activityMode.value ? activity.value?.clubId : route.params.id)));
const application = computed(() => (businessMode ? business.applications : state.applications).find(a => a.mine && a.clubId === club.value?.id && ['pending', 'approved'].includes(a.status)));
const joined = computed(() => businessMode && business.memberships.some(m => m.clubId === club.value?.id));
const related = computed(() => businessMode ? activityState.activities.filter(a => a.clubId === club.value?.backendId).map(a => ({ ...a, date: a.startTime.slice(0, 10) })) : state.activities.filter(a => a.clubId === club.value?.id && a.status === 'published'));
onMounted(refreshActivities); watch(() => business.user?.id, refreshActivities);
const registered = computed(() => !!activity.value && state.registrations.includes(activity.value.id));
const started = computed(() => !!activity.value && new Date(`${activity.value.date}T${activity.value.time}`).getTime() <= Date.now());
const modal = ref(''); const reason = ref(''); const consent = ref(false);
async function sendApplication() {
  if (!club.value || !reason.value.trim() || !consent.value) return;
  const saved = businessMode ? await submitApplication(club.value, reason.value) : apply(club.value.id, reason.value);
  if (saved) modal.value = '';
}
function confirmRegistration() { if (activity.value && register(activity.value.id)) modal.value = ''; }
function confirmCancellation() { if (activity.value) cancelRegistration(activity.value.id); modal.value = ''; }
</script>
<template>
  <RouterLink :to="activityMode ? '/activities' : '/clubs'" class="p-back">← 返回{{ activityMode ? '活动' : '社团' }}列表</RouterLink>
  <template v-if="club && (!activityMode || activity)">
    <img v-if="!activityMode && club.hasCover" class="club-cover-band" :src="`/api/clubs/${club.backendId}/cover`" alt="" /><section class="community-detail-heading"><span class="community-club-cover" :class="`cover-${club.id}`" :style="!activityMode && club.accent ? { background: club.accent } : undefined"><CommunityIcon :name="club.id" /></span><div><h1 :style="!activityMode && club.accent ? { color: club.accent } : undefined">{{ activityMode ? activity?.title : club.name }}</h1><p v-if="!activityMode && club.tagline" class="club-tagline">{{ club.tagline }}</p><p>{{ club.category }} · {{ activityMode ? club.name : club.recruiting ? '正在招新' : '招新已结束' }}</p></div></section>
    <div v-if="!activityMode && club.notice" class="club-notice"><strong>社团公告</strong><p>{{ club.notice }}</p></div>
    <div class="p-detail-grid"><div>
      <section class="p-panel"><h2>{{ activityMode ? '活动介绍' : '社团介绍' }}</h2><p>{{ activityMode ? activity?.description : club.description }}</p><div class="p-tags"><span v-for="tag in club.tags" :key="tag">{{ tag }}</span></div></section>
      <section v-if="activityMode && activity" class="p-panel"><h2>活动安排</h2><ol class="p-agenda"><li v-for="(step, i) in activity.agenda" :key="step"><span>{{ String(i + 1).padStart(2, '0') }}</span>{{ step }}</li></ol><p class="p-small">请提前 10 分钟到场。</p></section>
      <template v-else><section class="p-panel"><h2>招新说明</h2><div class="p-info-line"><span>当前状态</span><span class="p-chip" :class="club.recruiting ? 'green' : 'gray'">{{ club.recruiting ? '开放申请' : '本轮已结束' }}</span></div><div v-if="businessMode && club.campus" class="p-info-line"><span>所属校区</span><strong>{{ club.campus }}</strong></div><div class="p-info-line"><span>面向同学</span><strong>{{ businessMode ? '学生账号，具体条件见下方说明' : '全校学生 · 不限专业' }}</strong></div><div class="p-info-line"><span>加入条件</span><p>{{ club.requirements }}</p></div><div class="p-info-line"><span>申请方式</span><p>填写兴趣与加入理由，由社团负责人审核。</p></div></section><section class="p-panel"><div class="p-section-head"><h2>社团近期活动</h2><RouterLink to="/activities" class="p-text-button">查看全部</RouterLink></div><RouterLink v-for="item in related" :key="item.id" :to="`/activities/${item.id}`" class="p-list-item"><div><h3>{{ item.title }}</h3><p>{{ dateLabel(item.date) }} · {{ item.location }}</p></div><Icon name="arrow" /></RouterLink><p v-if="!related.length" class="p-empty-text">暂未安排活动，可以先关注社团。</p></section></template>
    </div><aside class="p-detail-side"><section class="p-panel"><h2>{{ activityMode ? '活动报名' : '加入社团' }}</h2><template v-if="activityMode && activity"><p class="p-meta"><Icon name="calendar" />{{ dateLabel(activity.date) }} {{ activity.time }}</p><p class="p-meta"><Icon name="pin" />{{ activity.location }}</p><p class="p-meta"><Icon name="clubs" />{{ activity.enrolled }} / {{ activity.capacity }} 人</p><div class="p-progress"><span :style="{ width: Math.min(100, activity.enrolled / activity.capacity * 100) + '%' }"></span></div><button v-if="registered" class="p-button secondary full" @click="modal = 'cancel'">已报名 · 取消报名</button><button v-else class="p-button full" :disabled="started || activity.enrolled >= activity.capacity" @click="modal = 'signup'">{{ started ? '活动已开始' : activity.enrolled >= activity.capacity ? '名额已满' : '报名参加' }}<Icon name="arrow" /></button></template><template v-else><p class="p-meta"><Icon name="clubs" />{{ club.members }} 位伙伴 · {{ businessMode ? '数据库成员数' : '示例人数' }}</p><p class="p-meta"><Icon name="clock" />{{ club.schedule }}</p><p class="p-meta"><Icon name="pin" />{{ club.place }}</p><RouterLink v-if="businessMode && !business.user" to="/login" class="p-button full">登录后申请加入</RouterLink><button v-else class="p-button full" :disabled="!club.recruiting || !!application || joined || (businessMode && (business.saving || business.loading || business.user?.role !== 'STUDENT'))" @click="modal = 'apply'; consent = false">{{ joined ? '已加入社团' : application ? statusLabels[application.status] : businessMode && business.user?.role !== 'STUDENT' ? '请用学生账号申请' : club.recruiting ? '申请加入社团' : '招新已结束' }}<Icon name="arrow" /></button><button class="p-button secondary full" :disabled="businessMode && (favoriteState.saving || business.loading)" @click="toggleClubFavorite(club.id)"><Icon name="heart" />{{ favoriteClubIds.includes(club.id) ? '已收藏 · 取消收藏' : '收藏社团' }}</button></template></section><section class="p-side-note"><Icon name="book" /><h3>还有一点疑问？</h3><p>先查看招新条件与活动说明，资料助手也可以作为辅助入口。</p><RouterLink to="/assistant" class="p-text-button">查看助手</RouterLink></section></aside></div>
  </template>
  <div v-else class="p-empty"><h2>没有找到这条内容</h2><p>活动可能尚未发布，或链接有误。</p></div>
  <Modal v-if="modal === 'apply' && club" :title="`申请加入${club.name}`" :persistent="businessMode" @close="modal = ''"><form class="p-form" @submit.prevent="sendApplication"><div class="p-form-summary"><strong>{{ businessMode ? business.user?.name : state.profile.name }}</strong><span>{{ businessMode ? business.user?.major : state.profile.major }}</span></div><label>为什么想加入？<textarea v-model="reason" required maxlength="500" rows="4" placeholder="说说你的兴趣、想学习的内容，或你愿意参与的事情。"></textarea></label><label class="p-checkbox"><input v-model="consent" type="checkbox" required />{{ businessMode ? '我已了解招新条件，确认提交申请到本地数据库。' : '我已了解招新条件，并知晓这是模拟申请。' }}</label><button class="p-button full" :disabled="!reason.trim() || !consent || (businessMode && business.saving)">{{ businessMode ? business.saving ? '正在提交…' : '提交申请' : '提交模拟申请' }}<Icon name="arrow" /></button></form></Modal>
  <Modal v-if="modal === 'signup' && activity" title="确认活动报名" @close="modal = ''"><p>{{ activity.title }}</p><p>{{ dateLabel(activity.date) }} {{ activity.time }} · {{ activity.location }}</p><p class="p-small">以{{ state.profile.name }}的模拟身份报名。不会向真实学校发送数据。</p><button class="p-button full" @click="confirmRegistration">确认模拟报名<Icon name="check" /></button></Modal>
  <Modal v-if="modal === 'cancel'" title="取消这次模拟报名？" @close="modal = ''"><p>取消后将释放原型中的一个名额，你仍可在名额充足时重新报名。</p><div class="p-actions"><button class="p-button secondary" @click="modal = ''">保留报名</button><button class="p-button" @click="confirmCancellation">确认取消</button></div></Modal>
</template>
