<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { business, businessMode, clubCatalog, refreshBusiness } from '../prototype/business';
import { state, dateLabel } from '../prototype/store';
import { activityState, refreshActivities, activityTime, registrationClosed } from './activities';
import CommunityIcon from './CommunityIcon.vue';
import CommunityBannerCarousel from './CommunityBannerCarousel.vue';
const recruiting = computed(() => clubCatalog.value.filter(c => c.recruiting).slice(0, 4));
const totalRecruiting = computed(() => clubCatalog.value.filter(c => c.recruiting).length);
const upcoming = computed(() => businessMode ? activityState.activities.filter(a => new Date(a.startTime).getTime() > Date.now()).slice(0, 4).map(a => ({ id: String(a.id), title: a.title, time: activityTime(a.startTime), date: a.startTime.slice(5, 10), location: a.location, enrolled: a.enrolled, capacity: a.capacity, full: a.enrolled >= a.capacity, closed: registrationClosed(a), club: clubCatalog.value.find(c => c.backendId === a.clubId)?.name }))
  : state.activities.filter(a => a.status === 'published' && new Date(a.date + 'T' + a.time).getTime() > Date.now()).slice(0, 4).map(a => ({ id: a.id, title: a.title, time: dateLabel(a.date) + ' ' + a.time, date: a.date.slice(5, 10), location: a.location, enrolled: a.enrolled, capacity: a.capacity, full: a.enrolled >= a.capacity, closed: false, club: clubCatalog.value.find(c => c.id === a.clubId)?.name })));
onMounted(refreshActivities); watch(() => business.user?.id, refreshActivities);
</script>
<template>
  <div class="community-directory community-discover paismart-home-discover ws-page">
    <header class="paismart-home-header">
      <div><h1>发现</h1><p>{{ business.user ? business.user.name + '，欢迎回来。' : '欢迎来到社遇。' }}在这里了解社团，参与校园活动。</p></div>
      <div class="ws-actions is-right">
        <RouterLink to="/assistant" class="community-button secondary">社团助手</RouterLink>
        <RouterLink to="/clubs?recruiting=true" class="community-button">查看招新社团</RouterLink>
      </div>
    </header>
    <CommunityBannerCarousel />
    <div class="ws-kpi-grid cols-3 is-flush" style="margin-top: 16px" aria-label="平台概览">
      <RouterLink to="/clubs" class="ws-kpi-card is-clickable" style="text-decoration: none"><span class="ws-kpi-label">校园社团总数</span><strong class="ws-kpi-value is-brand">{{ clubCatalog.length }}</strong><span class="ws-kpi-sub">覆盖文化、科技、运动与公益</span></RouterLink>
      <RouterLink to="/clubs?recruiting=true" class="ws-kpi-card is-clickable" style="text-decoration: none"><span class="ws-kpi-label">当前开放招新</span><strong class="ws-kpi-value is-success">{{ totalRecruiting }}</strong><span class="ws-kpi-sub">在线提交申请、实时看审核</span></RouterLink>
      <RouterLink to="/activities" class="ws-kpi-card is-clickable" style="text-decoration: none"><span class="ws-kpi-label">即将开始活动</span><strong class="ws-kpi-value is-sky">{{ upcoming.length }}</strong><span class="ws-kpi-sub">全校学生均可直接报名参加</span></RouterLink>
    </div>
    <div class="paismart-home-columns">
      <section class="paismart-home-panel" aria-labelledby="discover-clubs-title">
        <div class="community-section-heading"><h2 id="discover-clubs-title">正在招新的社团</h2><RouterLink to="/clubs?recruiting=true">查看全部<CommunityIcon name="chevron" /></RouterLink></div>
        <div v-if="businessMode && business.error" class="community-list-message" role="alert"><h3>社团暂时加载失败</h3><p>{{ business.error }}</p><button type="button" class="community-button secondary" @click="refreshBusiness">重新加载</button></div>
        <p v-else-if="businessMode && business.loading" class="community-list-loading" role="status">正在加载社团…</p>
        <div v-else class="paismart-home-clubs">
          <RouterLink v-for="club in recruiting" :key="club.id" :to="'/clubs/' + club.id" class="paismart-home-club">
            <div class="paismart-home-club-header">
              <span class="community-club-cover" :class="'cover-' + club.id"><CommunityIcon :name="club.id" /></span>
              <div><h3>{{ club.name }}</h3><small>{{ club.category }}</small></div>
            </div>
            <p>{{ club.description }}</p>
            <span><span>{{ club.members }} 位成员</span><span>了解社团 ›</span></span>
          </RouterLink>
          <div v-if="!recruiting.length" class="community-list-message"><h3>暂无正在招新的社团</h3><RouterLink to="/clubs">浏览全部社团</RouterLink></div>
        </div>
      </section>
      <section class="paismart-home-panel" aria-labelledby="discover-events-title">
        <div class="community-section-heading"><h2 id="discover-events-title">近期活动</h2><RouterLink to="/activities">查看全部<CommunityIcon name="chevron" /></RouterLink></div>
        <div v-if="businessMode && activityState.error" class="community-list-message" role="alert"><p>{{ activityState.error }}</p><button type="button" class="community-button secondary" @click="refreshActivities">重新加载活动</button></div>
        <p v-else-if="businessMode && activityState.loading" class="community-list-loading" role="status">正在加载活动…</p>
        <template v-else>
          <RouterLink v-for="activity in upcoming" :key="activity.id" :to="'/activities/' + activity.id" class="paismart-home-event">
            <span class="ws-date-tile"><span>{{ Number(activity.date.slice(0, 2)) }}月</span><strong>{{ Number(activity.date.slice(3)) }}</strong></span>
            <div>
              <h3>{{ activity.title }}</h3>
              <p>{{ activity.time }} · {{ activity.location }}</p>
              <p>{{ activity.club || '社团活动' }} · {{ activity.enrolled }} / {{ activity.capacity }} 人</p>
              <span class="ws-badge" :class="activity.closed || activity.full ? 'is-muted' : 'is-success'">{{ activity.closed ? '报名截止' : activity.full ? '名额已满' : '开放报名' }}</span>
            </div>
          </RouterLink>
          <div v-if="!upcoming.length" class="community-list-message"><CommunityIcon name="calendar" /><h3>暂无即将开始的活动</h3><p>社团发布新活动后会显示在这里。</p></div>
        </template>
      </section>
    </div>
  </div>
</template>
