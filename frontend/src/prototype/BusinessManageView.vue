<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { business, managedClubs, refreshBusiness, reviewApplication } from './business';
import { statusLabels, type Application } from './store';
import Modal from './Modal.vue';
const route = useRoute();
const section = computed(() => route.path.split('/')[2] || 'overview');
const club = computed(() => managedClubs.value.find(c => c.backendId === business.managedClubId));
const filter = ref('pending'); const selected = ref<Application>(); const feedback = ref('');
const requests = computed(() => business.managedApplications.filter(a => filter.value === 'all' || a.status === filter.value));
const pending = computed(() => business.managedApplications.filter(a => a.status === 'pending'));
const statusCounts = computed(() => ({
  pending: business.managedApplications.filter(a => a.status === 'pending').length,
  approved: business.managedApplications.filter(a => a.status === 'approved').length,
  rejected: business.managedApplications.filter(a => a.status === 'rejected').length,
  withdrawn: business.managedApplications.filter(a => a.status === 'withdrawn').length,
  all: business.managedApplications.length,
}));
function openReview(item: Application) { selected.value = item; feedback.value = ''; }
async function decide(approved: boolean) {
  if (selected.value && await reviewApplication(selected.value.id, approved, feedback.value)) selected.value = undefined;
}
</script>
<template>
  <section v-if="business.user?.role !== 'MANAGER'" class="p-panel"><h2>负责人工作台需要对应账号权限</h2><p>普通学生不能通过切换页面获得审核权限，请使用社团负责人账号登录。</p><RouterLink to="/login" class="p-button">前往登录</RouterLink></section>
  <template v-else>
    <div class="p-manager-heading">
      <div class="p-page-heading">
        <h1>{{ section === 'recruitment' ? '招新审核' : section === 'members' ? '成员管理' : '负责人工作台' }}</h1>
        <p>招新审核与成员名单来自数据库，只显示你有权管理的社团。</p>
      </div>
      <label class="p-club-selector">当前管理社团<select v-model="business.managedClubId" aria-label="选择管理社团" :disabled="business.saving" @change="refreshBusiness"><option v-for="item in managedClubs" :key="item.id" :value="item.backendId">{{ item.name }}</option></select></label>
    </div>
    <section v-if="!club && !business.loading" class="p-panel"><h2>当前账号尚未分配管理社团</h2><p>需要由后端建立负责人关系，不能在页面上自行选择任意社团。</p></section>
    <template v-if="club">
      <template v-if="section === 'overview'">
        <div class="ws-kpi-grid cols-3 is-flush">
          <div class="ws-kpi-card"><span class="ws-kpi-label">待审核申请</span><strong class="ws-kpi-value" :class="pending.length ? 'is-warn' : ''">{{ pending.length }}</strong><span class="ws-kpi-sub">需要负责人及时处理</span></div>
          <div class="ws-kpi-card"><span class="ws-kpi-label">社团正式成员</span><strong class="ws-kpi-value is-brand">{{ business.managedMembers.length }}</strong><span class="ws-kpi-sub">数据库成员数 · 含负责人</span></div>
          <div class="ws-kpi-card"><span class="ws-kpi-label">当前招新状态</span><div><span class="ws-badge" :class="club.recruiting ? 'is-success' : 'is-muted'">{{ club.recruiting ? '开放招新中' : '招新已关闭' }}</span></div><span class="ws-kpi-sub">{{ club.category }} · {{ club.campus || '校园社团' }}</span></div>
        </div>
        <section class="ws-card is-flush">
          <div class="ws-card-head">
            <div class="ws-card-title-group"><h2>{{ club.name }}</h2><span class="ws-badge is-info no-dot">{{ club.category }}</span></div>
            <RouterLink :to="`/clubs/${club.id}`" class="community-text-link">查看学生端社团页</RouterLink>
          </div>
          <p class="ws-card-subtitle" style="margin-top: 10px">{{ club.description }}</p>
          <div class="ws-meta-grid">
            <div class="ws-meta-item"><span>常规时间</span><strong>{{ club.schedule || '待安排' }}</strong></div>
            <div class="ws-meta-item"><span>活动地点</span><strong>{{ club.place || '待安排' }}</strong></div>
            <div class="ws-meta-item"><span>累计申请记录</span><strong>{{ statusCounts.all }} 条（已通过 {{ statusCounts.approved }}）</strong></div>
          </div>
          <div class="ws-actions">
            <RouterLink to="/manage/recruitment" class="p-button">查看并审核申请</RouterLink>
            <RouterLink to="/manage/activities" class="p-button secondary">活动管理与 AI 策划</RouterLink>
            <RouterLink to="/manage/finance" class="p-button secondary">经费台账</RouterLink>
            <RouterLink to="/manage/club" class="p-button secondary">社团资料与招新设置</RouterLink>
            <RouterLink to="/manage/members" class="community-text-link">查看成员名单</RouterLink>
          </div>
        </section>
      </template>

      <template v-if="section === 'recruitment'">
        <div class="p-filter-chips">
          <button v-for="item in [{ id: 'pending', label: '待审核' }, { id: 'approved', label: '已通过' }, { id: 'rejected', label: '未通过' }, { id: 'withdrawn', label: '已撤回' }, { id: 'all', label: '全部记录' }]" :key="item.id" :class="{ selected: filter === item.id }" :aria-pressed="filter === item.id" type="button" @click="filter = item.id">{{ item.label }}（{{ statusCounts[item.id as keyof typeof statusCounts] }}）</button>
          <button type="button" :disabled="business.loading" @click="refreshBusiness">刷新</button>
        </div>
        <div v-if="requests.length">
          <article v-for="item in requests" :key="item.id" class="ws-applicant-row">
            <div class="ws-applicant-main">
              <div class="ws-applicant-head">
                <span class="p-avatar">{{ item.name.slice(0, 1) }}</span>
                <h3>{{ item.name }}</h3>
                <span class="ws-badge" :class="item.status === 'pending' ? 'is-warn' : item.status === 'approved' ? 'is-success' : 'is-muted'">{{ statusLabels[item.status] }}</span>
                <span class="ws-applicant-meta">{{ item.major }} · {{ item.date }}</span>
              </div>
              <p class="ws-applicant-reason">{{ item.reason }}</p>
              <p v-if="item.feedback" class="ws-applicant-feedback">审核意见：{{ item.feedback }}</p>
            </div>
            <div class="ws-actions is-right">
              <button v-if="item.status === 'pending'" class="p-button" :disabled="business.saving || business.loading" @click="openReview(item)">查看并审核</button>
            </div>
          </article>
        </div>
        <div v-else-if="!business.loading" class="p-empty"><h3>当前列表暂无申请</h3><p>学生提交申请后，刷新列表即可查看。负责人不能替学生提交申请。</p></div>
      </template>

      <template v-if="section === 'members'">
        <section class="ws-card is-flush">
          <div class="ws-card-head" style="margin-bottom: 14px">
            <div class="ws-card-title-group"><h2>社团成员名单</h2><span class="ws-badge is-info no-dot">{{ business.managedMembers.length }} 人 · 数据库记录</span></div>
            <button type="button" class="community-text-button" :disabled="business.loading" @click="refreshBusiness">刷新名单</button>
          </div>
          <div v-if="business.managedMembers.length" class="ws-table-wrap">
            <table class="ws-table">
              <thead><tr><th>成员姓名</th><th>专业 / 院系</th><th>加入日期</th><th>社团角色</th></tr></thead>
              <tbody>
                <tr v-for="item in business.managedMembers" :key="item.id">
                  <td><div style="display: flex; align-items: center; gap: 10px"><span class="p-avatar" style="width: 30px; height: 30px; font-size: 12.5px">{{ item.name.slice(0, 1) }}</span><strong>{{ item.name }}</strong></div></td>
                  <td class="is-muted">{{ item.major }}</td>
                  <td class="is-num is-muted">{{ item.date }}</td>
                  <td><span class="ws-badge" :class="item.role === 'MANAGER' ? 'is-info' : 'is-success'">{{ item.role === 'MANAGER' ? '负责人' : '成员' }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else-if="!business.loading" class="ws-empty-inline">暂无成员。</p>
        </section>
      </template>
    </template>
  </template>
  <Modal v-if="selected" title="审核入社申请" persistent @close="selected = undefined">
    <h3>{{ selected.name }} · {{ selected.major }}</h3>
    <p>{{ selected.reason }}</p>
    <form class="p-form" @submit.prevent="decide(true)">
      <label>审核意见（可选）<textarea v-model="feedback" maxlength="300" rows="3"></textarea></label>
      <p class="p-small">通过后，申请状态和成员关系在同一数据库事务中保存。学生刷新个人中心即可看到结果。</p>
      <div class="p-actions">
        <button type="button" class="ws-danger-link" :disabled="business.saving" @click="decide(false)">暂不通过</button>
        <button class="p-button" :disabled="business.saving">{{ business.saving ? '正在保存…' : '通过申请' }}</button>
      </div>
    </form>
  </Modal>
</template>
