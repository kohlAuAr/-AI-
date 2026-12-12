<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { business, managedClubs, refreshBusiness } from '../prototype/business';
import { displayTime } from '../api';
import { financeState, financeReport, refreshFinance, saveBudget, addExpense, voidExpense, money, validAmount, localDate, type Expense, type ExpenseInput } from './finance';
import CommunityDialog from './CommunityDialog.vue';

const club = computed(() => managedClubs.value.find(item => item.backendId === business.managedClubId));
const selectedId = ref<number>();
const selected = computed(() => financeReport.value?.activities.find(item => item.activityId === selectedId.value));
const modal = ref<'budget' | 'expense' | 'void' | ''>('');
const amount = ref(''), description = ref(''), occurredOn = ref(localDate()), reason = ref('');
const voiding = ref<Expense>(), pendingExpense = ref<ExpenseInput>();
const formError = ref(''), errorElement = ref<HTMLElement>(), ledger = ref<HTMLElement>();
watch([() => business.user?.id, () => business.user?.role, () => business.managedClubId], () => {
  modal.value = ''; selectedId.value = undefined; pendingExpense.value = undefined;
  voiding.value = undefined; amount.value = ''; description.value = ''; reason.value = ''; formError.value = '';
  refreshFinance();
}, { flush: 'sync' });
onMounted(refreshFinance);
function spendRatio(budget: string | number | null, spent: string | number) {
  const b = Number(budget), s = Number(spent);
  if (budget === null || !Number.isFinite(b) || b <= 0) return null;
  return Math.round((s / b) * 100);
}
async function viewLedger(id: number) { selectedId.value = id; await nextTick(); ledger.value?.focus(); }
function open(kind: 'budget' | 'expense', id: number) {
  selectedId.value = id; formError.value = ''; financeState.writeError = ''; financeState.notice = '';
  amount.value = kind === 'budget' && selected.value?.budget !== null ? String(selected.value?.budget ?? '') : '';
  description.value = ''; occurredOn.value = localDate(); pendingExpense.value = undefined; modal.value = kind;
}
function askVoid(expense: Expense) { voiding.value = expense; reason.value = ''; formError.value = ''; financeState.writeError = ''; modal.value = 'void'; }
async function checkPendingExpense() {
  if (!pendingExpense.value) return;
  await refreshFinance();
  const recorded = selected.value?.expenses.find(expense => expense.requestId === pendingExpense.value?.requestId);
  if (recorded) { financeState.notice = '已在台账中找到这笔记录，无需再次录入。'; modal.value = ''; }
  else if (financeState.error) formError.value = financeState.error;
}
async function fail(message: string) { formError.value = message; await nextTick(); errorElement.value?.focus(); }
async function save() {
  if (financeState.saving || !selected.value) return;
  formError.value = '';
  if (modal.value === 'void') {
    if (!reason.value.trim()) { await fail('请填写作废原因，原始记录将保留。'); return; }
    if (voiding.value && await voidExpense(voiding.value.id, reason.value.trim())) modal.value = '';
  } else {
    if (!validAmount(amount.value, modal.value === 'expense')) { await fail(modal.value === 'budget' ? '预算须为非负金额，最多 8 位整数、2 位小数，例如 500.00。' : '支出须大于 0，最多 8 位整数、2 位小数，例如 120.50。'); return; }
    if (modal.value === 'budget') {
      if (await saveBudget(selected.value.activityId, amount.value.trim())) modal.value = '';
    } else {
      if (!description.value.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(occurredOn.value) || occurredOn.value > localDate()) { await fail('请填写支出说明和发生日期，日期不能晚于今天。'); return; }
      pendingExpense.value ??= { requestId: crypto.randomUUID(), amount: amount.value.trim(), description: description.value.trim(), occurredOn: occurredOn.value };
      if (await addExpense(selected.value.activityId, pendingExpense.value)) modal.value = '';
    }
  }
  if (financeState.writeError) { await nextTick(); errorElement.value?.focus(); }
}
</script>

<template>
  <div class="community-directory community-finance ws-finance-page">
    <div class="community-page-title"><h1>经费台账</h1><RouterLink to="/manage">返回工作台</RouterLink></div>
    <div v-if="business.user?.role !== 'MANAGER'" class="community-list-message"><h2>请使用社团负责人账号</h2><p>只有所属社团负责人可以查看和维护经费。</p><RouterLink to="/login" class="community-button">前往登录</RouterLink></div>
    <template v-else>
      <div class="community-manager-toolbar">
        <label>管理社团<select v-model="business.managedClubId" :disabled="financeState.saving || business.loading" @change="refreshBusiness"><option v-for="item in managedClubs" :key="item.id" :value="item.backendId">{{ item.name }}</option></select></label>
        <button class="community-text-button" :disabled="financeState.loading || financeState.saving || !club" @click="refreshFinance">{{ financeState.loading ? '读取中…' : '刷新台账' }}</button>
      </div>
      <p v-if="business.error" class="community-error ws-section-pad" role="alert">{{ business.error }}</p>
      <p v-if="!club && !business.loading" class="community-list-message">当前账号尚未分配管理社团。</p>
      <p v-if="financeState.notice" class="ws-ai-status ws-section-pad" role="status">{{ financeState.notice }}</p>
      <p v-if="financeState.error" class="community-error ws-section-pad" role="alert">{{ financeState.error }}。请重试刷新台账。</p>
      <p v-if="financeState.loading" class="community-list-loading" role="status">正在读取经费记录…</p>
      <template v-else-if="financeReport">
        <div class="ws-kpi-grid cols-3" aria-label="社团经费汇总">
          <div class="ws-kpi-card"><span class="ws-kpi-label">已设置预算合计</span><strong class="ws-kpi-value">{{ money(financeReport.budgetTotal) }}</strong><span class="ws-kpi-sub">由后端精确十进制汇总</span></div>
          <div class="ws-kpi-card"><span class="ws-kpi-label">有效支出合计</span><strong class="ws-kpi-value is-brand">{{ money(financeReport.spentTotal) }}</strong><span class="ws-kpi-sub">已自动剔除作废记录</span></div>
          <div class="ws-kpi-card"><span class="ws-kpi-label">未设预算活动</span><strong class="ws-kpi-value" :class="financeReport.unbudgetedActivities > 0 ? 'is-warn' : ''">{{ financeReport.unbudgetedActivities }} 项</strong><span class="ws-kpi-sub">活动记账汇总，不是社团账户余额</span></div>
        </div>

        <section class="finance-activities" aria-labelledby="finance-activities-title">
          <div class="community-list-heading"><h2 id="finance-activities-title">{{ club?.name }}的活动台账</h2><span>共 {{ financeReport.activities.length }} 项活动</span></div>
          <article v-for="activity in financeReport.activities" :key="activity.activityId" class="ws-finance-card" :class="{ 'is-selected': selectedId === activity.activityId }">
            <div class="ws-card-head">
              <div class="ws-card-title-group">
                <h3>{{ activity.title }}</h3>
                <span v-if="activity.overBudget" class="ws-badge is-danger">已超预算</span>
                <span v-else-if="activity.budget === null" class="ws-badge is-muted">未设预算</span>
                <span v-else class="ws-badge is-success">预算内</span>
              </div>
              <div class="ws-actions is-right">
                <button class="community-text-button" :aria-expanded="selectedId === activity.activityId" aria-controls="finance-ledger" :disabled="financeState.saving" @click="viewLedger(activity.activityId)">查看支出明细（{{ activity.expenses.length }}）</button>
                <button class="community-text-button" :disabled="financeState.saving" @click="open('budget', activity.activityId)">设置预算</button>
                <button class="community-button secondary" :disabled="financeState.saving" @click="open('expense', activity.activityId)">录入支出</button>
              </div>
            </div>
            <dl class="ws-finance-amounts">
              <div><dt>预算</dt><dd>{{ money(activity.budget) }}</dd></div>
              <div><dt>已支出</dt><dd>{{ money(activity.spent) }}</dd></div>
              <div><dt>剩余预算</dt><dd :class="{ 'is-danger': activity.overBudget }">{{ money(activity.remaining) }}</dd></div>
            </dl>
            <div v-if="spendRatio(activity.budget, activity.spent) !== null" class="ws-progress-block" style="margin-bottom: 4px">
              <div class="ws-progress-head"><span>预算执行率</span><strong>{{ spendRatio(activity.budget, activity.spent) }}%</strong></div>
              <div class="ws-progress-track"><span class="ws-progress-fill" :class="activity.overBudget ? 'is-danger' : (spendRatio(activity.budget, activity.spent) ?? 0) >= 80 ? 'is-warn' : 'is-ok'" :style="{ width: Math.min(100, spendRatio(activity.budget, activity.spent) ?? 0) + '%' }"></span></div>
            </div>
            <p v-if="activity.overBudget" class="community-error" style="margin-top: 10px">已超预算，请核对支出或调整预算。</p>
          </article>
          <div v-if="!financeReport.activities.length" class="community-list-message"><h3>还没有可记账的活动</h3><p>先保存活动草稿，再设置预算或录入支出。</p><RouterLink to="/manage/activities" class="community-text-link">前往活动管理</RouterLink></div>
        </section>

        <section v-if="selected" id="finance-ledger" ref="ledger" class="ws-ledger-section" tabindex="-1" aria-labelledby="finance-ledger-title">
          <div class="ws-ledger-head">
            <div>
              <h2 id="finance-ledger-title">{{ selected.title }}的支出明细</h2>
              <p class="ws-card-subtitle">只统计有效支出；作废记录仍保留，不能删除。</p>
            </div>
            <button class="community-button secondary" :disabled="financeState.saving" @click="open('expense', selected.activityId)">录入支出</button>
          </div>
          <div v-if="selected.expenses.length" class="ws-table-wrap">
            <table class="ws-table">
              <thead><tr><th>支出说明</th><th>发生日期</th><th>金额</th><th>状态与审计留痕</th><th>操作</th></tr></thead>
              <tbody>
                <tr v-for="expense in selected.expenses" :key="expense.id">
                  <td>
                    <strong>{{ expense.description }}</strong>
                    <div class="is-muted">记录人 #{{ expense.createdBy }} · {{ displayTime(expense.createdAt) }}</div>
                  </td>
                  <td class="is-num is-muted">{{ expense.occurredOn }}</td>
                  <td class="is-num"><strong>{{ money(expense.amount) }}</strong></td>
                  <td>
                    <span class="ws-badge" :class="expense.status === 'VOID' ? 'is-muted' : 'is-success'">{{ expense.status === 'VOID' ? '已作废，不计入支出' : '有效支出' }}</span>
                    <div v-if="expense.status === 'VOID'" class="ws-void-detail">作废原因：{{ expense.voidReason }}（作废人 #{{ expense.voidedBy }} · {{ expense.voidedAt ? displayTime(expense.voidedAt) : '' }}）</div>
                  </td>
                  <td>
                    <button v-if="expense.status !== 'VOID'" class="ws-danger-link" :disabled="financeState.saving" @click="askVoid(expense)">作废这笔记录</button>
                    <span v-else class="is-muted">已保留轨迹</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="ws-empty-inline">暂无支出，可以从上方活动行录入。</p>
        </section>
      </template>
      <p class="ws-footnote">预算与支出保存到校园数据库，不依赖 AI。当前不包含付款、报销审批或学校级经费审批。</p>
    </template>

    <CommunityDialog v-if="modal" :title="modal === 'budget' ? '设置活动预算' : modal === 'expense' ? '录入活动支出' : '确认作废支出'" :busy="financeState.saving || financeState.loading" @close="modal = ''">
      <form class="community-event-form" style="margin: 0" @submit.prevent="save">
        <h3>{{ selected?.title }}</h3>
        <template v-if="modal === 'void'">
          <p>{{ voiding?.description }} · {{ money(voiding?.amount ?? null) }}</p>
          <p>作废后不再计入支出，金额、原始记录和操作信息仍会保留。</p>
          <label>作废原因<textarea v-model="reason" required maxlength="300" rows="3" :disabled="financeState.saving" :aria-invalid="!!formError || !!financeState.writeError" aria-describedby="finance-form-error"></textarea></label>
        </template>
        <template v-else>
          <label>{{ modal === 'budget' ? '预算金额（元）' : '支出金额（元）' }}<input v-model="amount" required inputmode="decimal" maxlength="11" placeholder="例如 500.00" :disabled="financeState.saving || !!pendingExpense" :aria-invalid="!!formError || !!financeState.writeError" aria-describedby="finance-form-error" /></label>
          <template v-if="modal === 'expense'">
            <label>支出说明<textarea v-model="description" required maxlength="200" rows="3" :disabled="financeState.saving || !!pendingExpense" aria-describedby="finance-form-error"></textarea></label>
            <label>发生日期<input v-model="occurredOn" type="date" required :max="localDate()" :disabled="financeState.saving || !!pendingExpense" aria-describedby="finance-form-error" /></label>
            <p v-if="pendingExpense" class="ws-ai-status">重试将使用相同编号和内容。失败不一定代表未入账，请先刷新核对，勿重复新建。</p>
          </template>
        </template>
        <p id="finance-form-error" ref="errorElement" tabindex="-1" class="community-error" role="alert">{{ formError || financeState.writeError }}</p>
        <div class="community-dialog-actions">
          <button type="button" class="community-button secondary" :disabled="financeState.saving || financeState.loading" @click="modal = ''">返回</button>
          <button v-if="pendingExpense && financeState.writeError" type="button" class="community-text-button" :disabled="financeState.saving || financeState.loading" @click="checkPendingExpense">刷新核对本笔支出</button>
          <button class="community-button" :disabled="financeState.saving || financeState.loading || !selected">{{ financeState.saving ? '正在保存…' : modal === 'void' ? '确认作废并保留记录' : pendingExpense ? '重试保存同一笔支出' : '保存到台账' }}</button>
        </div>
      </form>
    </CommunityDialog>
  </div>
</template>
