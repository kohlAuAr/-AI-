<!-- 平台管理员：创建社团并指定首任负责人。
     负责人只能从已有 MANAGER 账号里选——社团管理端用账号角色鉴权，
     学生账号即使被写成负责人也进不了管理界面。 -->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { request, errorMessage } from '../api';
import { business, businessMode } from '../prototype/business';
import { toast } from '../prototype/store';
import CommunityIcon from './CommunityIcon.vue';

interface Candidate { id: number; username: string; name: string }
interface CreatedClub { id: number; name: string; members: number }

const allowed = computed(() => businessMode && business.user?.role === 'PLATFORM_ADMIN');
const candidates = ref<Candidate[]>([]);
const loading = ref(false), saving = ref(false), error = ref('');
const created = ref<CreatedClub | null>(null);

const managerForm = ref({ username: '', name: '', password: '' });
const managerBusy = ref(false);
async function createManager() {
  if (managerBusy.value) return;
  error.value = '';
  managerBusy.value = true;
  try {
    await request('/platform/clubs/managers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(managerForm.value) });
    toast(`已创建负责人账号 ${managerForm.value.username}`);
    managerForm.value = { username: '', name: '', password: '' };
    await loadCandidates();
  } catch (e) { error.value = errorMessage(e); }
  finally { managerBusy.value = false; }
}

const form = ref({
  name: '', category: '文化艺术', campus: '主校区', tags: '', description: '',
  requirements: '', schedule: '', place: '', managerAccountId: null as number | null,
});

function reset() {
  form.value = { name: '', category: '文化艺术', campus: '主校区', tags: '', description: '',
    requirements: '', schedule: '', place: '', managerAccountId: null };
}

async function loadCandidates() {
  loading.value = true; error.value = '';
  try { candidates.value = await request<Candidate[]>('/platform/clubs/manager-candidates'); }
  catch (e) { error.value = errorMessage(e); }
  finally { loading.value = false; }
}

async function submit() {
  if (saving.value) return;
  error.value = ''; created.value = null;
  if (!form.value.name.trim()) { error.value = '请填写社团名称。'; return; }
  if (form.value.managerAccountId == null) { error.value = '请选择一个负责人账号。'; return; }
  saving.value = true;
  try {
    created.value = await request<CreatedClub>('/platform/clubs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.value.name.trim(), category: form.value.category, campus: form.value.campus.trim(),
        tags: form.value.tags.trim(), description: form.value.description.trim(),
        requirements: form.value.requirements.trim() || '暂无特殊要求',
        schedule: form.value.schedule.trim() || '待安排', place: form.value.place.trim() || '待安排',
        recruiting: true, accent: '', tagline: '', notice: '',
        managerAccountId: form.value.managerAccountId,
      }),
    });
    toast(`已创建「${created.value.name}」，负责人是 ${
      candidates.value.find(c => c.id === form.value.managerAccountId)?.name ?? ''}`);
    reset();
    await loadCandidates();
  } catch (e) {
    error.value = errorMessage(e);
  } finally {
    saving.value = false;
  }
}

onMounted(loadCandidates);
</script>

<template>
  <div class="community-directory ws-page">
    <div class="community-page-title"><h1>新建社团</h1><RouterLink to="/platform/banners">首页内容管理<CommunityIcon name="chevron" /></RouterLink></div>
    <p class="community-page-intro">平台管理员先开通社团负责人账号，再新建社团并指定首任负责人；学生账号不能直接提升为负责人。</p>
    <p v-if="!allowed" class="community-list-message">请使用平台管理员账号登录。</p>
    <template v-else>
      <p v-if="error" class="community-error ws-section-pad" role="alert">{{ error }}</p>
      <div v-if="created" class="ws-ai-status ws-section-pad" role="status">已创建「{{ created.name }}」，负责人已就位，成员 1 人。</div>

      <section class="ws-card">
        <div class="ws-card-head" style="margin-bottom: 14px">
          <div class="ws-card-title-group">
            <span class="ws-badge is-info no-dot">步骤 1</span>
            <h2>新建负责人账号</h2>
          </div>
          <span class="ws-badge is-sky no-dot">当前可选负责人 {{ candidates.length }} 人</span>
        </div>
        <form class="platform-manager-form" style="max-width: 640px" @submit.prevent="createManager">
          <label>账号名<input v-model="managerForm.username" required pattern="[a-z0-9_]{3,32}" maxlength="32" placeholder="小写字母或数字" /></label>
          <label>姓名<input v-model="managerForm.name" required maxlength="40" /></label>
          <label>初始密码<input v-model="managerForm.password" required minlength="3" maxlength="72" /></label>
          <button type="submit" class="community-button secondary" :disabled="managerBusy">{{ managerBusy ? '正在创建…' : '创建账号' }}</button>
        </form>
      </section>

      <section class="ws-card">
        <div class="ws-card-head" style="margin-bottom: 14px">
          <div class="ws-card-title-group">
            <span class="ws-badge is-info no-dot">步骤 2</span>
            <h2>填写社团档案并指定首任负责人</h2>
          </div>
        </div>
        <form class="club-settings-form" style="max-width: 640px" @submit.prevent="submit">
          <div class="ws-settings-grid-fields">
            <label>社团名称<input v-model="form.name" required maxlength="100" placeholder="例如：电影社" /></label>
            <label>社团类别<input v-model="form.category" required maxlength="40" placeholder="文化艺术 / 科技实践 / 运动户外 / 公益服务" /></label>
            <label>所属校区<input v-model="form.campus" required maxlength="100" /></label>
            <label>兴趣标签<input v-model="form.tags" maxlength="255" placeholder="逗号分隔，例如：电影,观影" /></label>
            <label class="wide">社团介绍<textarea v-model="form.description" required maxlength="2000" rows="4" placeholder="一两句话说明社团做什么" /></label>
            <label class="wide">招新条件<textarea v-model="form.requirements" maxlength="500" rows="2" /></label>
            <label>活动时间<input v-model="form.schedule" maxlength="200" /></label>
            <label>活动地点<input v-model="form.place" maxlength="200" /></label>
            <label class="wide">负责人
              <select v-model.number="form.managerAccountId" :disabled="loading || !candidates.length" required>
                <option :value="null">{{ loading ? '正在读取…' : candidates.length ? '请选择负责人账号' : '没有可用的负责人账号' }}</option>
                <option v-for="item in candidates" :key="item.id" :value="item.id">{{ item.name }}（{{ item.username }}）</option>
              </select>
            </label>
          </div>
          <div class="ws-actions" style="margin-top: 16px">
            <button type="submit" class="community-button" :disabled="saving || !candidates.length">{{ saving ? '正在创建…' : '创建社团' }}</button>
          </div>
        </form>
      </section>
    </template>
  </div>
</template>
