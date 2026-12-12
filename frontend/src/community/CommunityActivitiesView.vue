<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { business, clubCatalog } from '../prototype/business';
import { activityState, refreshActivities, registrationClosed, type Activity } from './activities';
import CommunityIcon from './CommunityIcon.vue';
const keyword = ref('');
const matches = computed(() => activityState.activities.filter(a => `${a.title} ${a.location} ${clubCatalog.value.find(c => c.backendId === a.clubId)?.name}`.includes(keyword.value.trim())));
function fillRatio(a: Activity) { return a.capacity > 0 ? Math.min(100, Math.round((a.enrolled / a.capacity) * 100)) : 0; }
onMounted(refreshActivities); watch(() => business.user?.id, refreshActivities);
</script>
<template>
  <div class="community-directory ws-page">
    <div class="community-page-title"><h1>活动</h1><RouterLink :to="business.user?.role === 'MANAGER' ? '/manage/activities' : '/me?tab=registrations'">{{ business.user?.role === 'MANAGER' ? '管理活动' : '我的报名' }}<CommunityIcon name="chevron" /></RouterLink></div>
    <div class="community-search-wrap"><label class="community-search" for="activity-search"><CommunityIcon name="search" /><input id="activity-search" v-model="keyword" type="search" aria-label="搜索活动" placeholder="搜索活动、社团或地点" /></label></div>
    <div class="community-list-heading"><h2>已发布活动</h2><span v-if="!activityState.loading && !activityState.error" role="status">共 {{ matches.length }} 场</span></div>
    <div v-if="activityState.error" class="community-list-message" role="alert"><h3>活动加载失败</h3><p>{{ activityState.error }}</p><button type="button" class="community-button secondary" @click="refreshActivities">重新加载</button></div>
    <p v-else-if="activityState.loading" class="community-list-loading" role="status">正在读取活动…</p>
    <template v-else>
      <div v-if="matches.length" class="ws-activity-grid">
        <RouterLink v-for="activity in matches" :key="activity.id" :to="`/activities/${activity.id}`" class="ws-activity-card">
          <div class="ws-activity-card-top">
            <span class="ws-date-tile"><span>{{ Number(activity.startTime.slice(5, 7)) }}月</span><strong>{{ Number(activity.startTime.slice(8, 10)) }}</strong></span>
            <div class="ws-activity-card-title">
              <div class="ws-activity-card-title-row">
                <h3>{{ activity.title }}</h3>
                <span class="ws-badge" :class="registrationClosed(activity) || activity.enrolled >= activity.capacity ? 'is-muted' : 'is-success'">{{ registrationClosed(activity) ? '已截止' : activity.enrolled >= activity.capacity ? '名额已满' : '报名中' }}</span>
              </div>
              <p class="ws-activity-card-club">{{ clubCatalog.find(c => c.backendId === activity.clubId)?.name || '校园社团' }}</p>
            </div>
          </div>
          <p class="ws-activity-card-desc">{{ activity.description }}</p>
          <div class="ws-progress-block" style="margin: 0 0 12px">
            <div class="ws-progress-head"><span>报名名额</span><strong>{{ activity.enrolled }} / {{ activity.capacity }} 人</strong></div>
            <div class="ws-progress-track"><span class="ws-progress-fill" :class="fillRatio(activity) >= 100 ? 'is-danger' : fillRatio(activity) >= 80 ? 'is-warn' : ''" :style="{ width: fillRatio(activity) + '%' }"></span></div>
          </div>
          <div class="ws-activity-card-foot">
            <span>{{ activity.startTime.slice(11, 16) }} · {{ activity.location }}</span>
            <CommunityIcon name="chevron" />
          </div>
        </RouterLink>
      </div>
      <div v-else class="community-list-message"><h3>{{ keyword ? '没有找到匹配活动' : '暂时没有已发布活动' }}</h3><p>{{ keyword ? '换一个关键词试试。' : '负责人确认发布后，活动会出现在这里。' }}</p></div>
    </template>
  </div>
</template>
